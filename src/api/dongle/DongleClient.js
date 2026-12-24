import { getTimeInfo } from '../../../shared/timeInfo.js';
import { crc16Modbus } from './packetCodec.js';
import { readAllInputBanksViaTcp, destroyTransportSocket } from './tcpTransport.js';
import { buildDongleSnapshot } from './dongleMappers.js';

/** Strict read-only LAN dongle client (Modbus 0x04 only). */
export default class LuxpowerDongleClient {
  static crc16Modbus = crc16Modbus;

  constructor(options = {}) {
    this.host = options.host || process.env.LUX_DONGLE_HOST || '';
    this.port = parseInt(options.port || process.env.LUX_DONGLE_PORT || '8000', 10);
    this.datalogSn = options.datalogSn || process.env.LUX_DONGLE_SN || '';
    this.inverterSn = options.inverterSn || process.env.LUX_INVERTER_SN || '';
    this.timezoneOffsetMinutes = Number.isFinite(Number(options.timezoneOffsetMinutes))
      ? Number(options.timezoneOffsetMinutes)
      : (Number(process.env.LUX_TIMEZONE_OFFSET ?? 2) * 60);

    this.cacheTtlMs = options.cacheTtlMs || 15000;
    this.timeoutMs = options.timeoutMs || 8000;
    this.connectedTtlMs = options.connectedTtlMs || 120000;

    this.transport = { socket: null, rxBuffer: Buffer.alloc(0), activePollDataHandler: null };
    this.cachedResult = null;
    this.lastSuccessAt = 0;
    this.lastError = null;
    this.inFlightPromise = null;
    this.onSample = null; // optional async/sync callback(decodedSnapshot)
  }

  isConfigured() {
    return Boolean(this.host && this.datalogSn && this.inverterSn);
  }

  isConnected() {
    return this.isConfigured() && this.lastSuccessAt > 0 && (Date.now() - this.lastSuccessAt < this.connectedTtlMs);
  }

  setSerials({ datalogSn, inverterSn, timezoneOffsetMinutes } = {}) {
    if (datalogSn && !this.datalogSn) this.datalogSn = datalogSn;
    if (inverterSn && !this.inverterSn) this.inverterSn = inverterSn;
    if (Number.isFinite(timezoneOffsetMinutes)) this.timezoneOffsetMinutes = timezoneOffsetMinutes;
  }

  getInverterTimeInfo(nowMs = Date.now()) {
    return getTimeInfo(this.timezoneOffsetMinutes, nowMs);
  }

  getStatus() {
    return {
      dongleEnabled: Boolean(this.host),
      dongleConfigured: this.isConfigured(),
      dongleConnected: this.isConnected(),
      lastDongleSync: this.lastSuccessAt ? new Date(this.lastSuccessAt).toISOString() : null,
      lastDongleError: this.lastError,
    };
  }

  async pollSnapshot({ force = false } = {}) {
    if (!this.isConfigured()) throw new Error('Dongle not configured');
    const now = Date.now();
    if (!force && this.cachedResult && now - this.lastSuccessAt < this.cacheTtlMs) return this.cachedResult;
    if (this.inFlightPromise) return this.inFlightPromise;

    this.inFlightPromise = (async () => {
      try {
        const rawBuf = await readAllInputBanksViaTcp(
          { host: this.host, port: this.port, timeoutMs: this.timeoutMs, datalogSn: this.datalogSn, inverterSn: this.inverterSn },
          this.transport,
        );
        const decoded = buildDongleSnapshot(rawBuf, this.getInverterTimeInfo(), this.inverterSn);
        this.cachedResult = decoded;
        this.lastSuccessAt = Date.now();
        this.lastError = null;
        if (typeof this.onSample === 'function') {
          try { await this.onSample(decoded); } catch { /* persistence errors must not break live polling */ }
        }
        return decoded;
      } catch (err) {
        this.lastError = err.message;
        throw err;
      } finally {
        this.inFlightPromise = null;
      }
    })();
    return this.inFlightPromise;
  }

  async getLiveTelemetry() {
    if (this.cachedResult && this.isConnected()) {
      if (Date.now() - this.lastSuccessAt >= this.cacheTtlMs) this.pollSnapshot().catch(() => {});
      return this.cachedResult.live;
    }
    let timer = null;
    try {
      const snapshot = await Promise.race([
        this.pollSnapshot(),
        new Promise((_, reject) => {
          timer = setTimeout(() => reject(new Error('Dongle live read exceeded 3500ms fast-path timeout')), 3500);
        }),
      ]);
      return snapshot.live;
    } finally {
      if (timer) clearTimeout(timer);
    }
  }

  close() {
    destroyTransportSocket(this.transport);
  }
}
