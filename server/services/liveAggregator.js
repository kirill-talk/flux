import { normalizeCloudLive } from './liveNormalizer.js';
import { buildParamRecord } from '../../shared/liveModel.js';
import { getTimeInfo } from '../../shared/timeInfo.js';
import { integrateEnergy } from '../../shared/energy/energyIntegrate.js';
import { analyzePowerSourceHistory } from '../../shared/energy/sourceHistory.js';
import { toPublicLiveSummary } from '../auth/serializers.js';

const MIN_SAMPLE_INTERVAL_MS = 50 * 1000;

export function createLiveAggregator({ role, dongleClient, cloudClient, samplesWriteRepo, samplesReadRepo, sourceStateService, homeRelayClient, permissions }) {
  const tzOffset = dongleClient.timezoneOffsetMinutes ?? 120;
  let lastPersistedAt = 0;
  let lastPersistedGridState = null;
  let dailyCache = { at: 0, kwh: 0, split: null };
  let dailySplitProvider = null;
  let lastSummaryMeta = { source: 'cloud', stale: true, updatedAt: 0 };

  async function getDaily(nowMs = Date.now()) {
    if (Date.now() - dailyCache.at < 60000) return dailyCache;
    if (dailySplitProvider) {
      try {
        const res = await dailySplitProvider(nowMs);
        if (res?.split) { dailyCache = { at: Date.now(), ...res }; return dailyCache; }
      } catch { /* fallback to local-only below */ }
    }
    return getDailyStats(nowMs);
  }

  function saveToDb({ live, tableRow, ts, dateStr, timeStr, force = false }) {
    const gridState = Boolean(live.isGridOnline);
    const now = ts || Date.now();
    const shouldWrite = force || now - lastPersistedAt >= MIN_SAMPLE_INTERVAL_MS || (lastPersistedGridState !== null && gridState !== lastPersistedGridState);
    const tInfo = timeStr ? { dateStr: dateStr || timeStr.slice(0, 10), timeStr } : getTimeInfo(tzOffset, now);
    if (shouldWrite) {
      samplesWriteRepo.saveSample({ ts: now, dateLocal: tInfo.dateStr, timeLocal: tInfo.timeStr, source: live.source || 'cloud', live, tableRow: tableRow || buildParamRecord(live, {}) });
      lastPersistedAt = now;
      lastPersistedGridState = gridState;
      dailyCache.at = 0;
    }
    sourceStateService.observe({ isGridOnline: gridState, soc: live.soc, ts: now });
    lastSummaryMeta = { source: live.source || 'cloud', stale: false, updatedAt: now };
  }

  function getDailyStats(nowMs = Date.now()) {
    if (Date.now() - dailyCache.at < 60000) return dailyCache;
    const tInfo = getTimeInfo(tzOffset, nowMs);
    const rows = samplesReadRepo.forDate(tInfo.dateStr, { withParams: false });
    const pts = rows.map((r) => ({ ts: r.ts, time: r.time, isGridOnline: r.isGridOnline, soc: r.soc, gridImport: r.gridImport, consumption: r.consumption, batteryCharge: r.batteryCharge, batteryDischarge: r.batteryDischarge, solarPv: r.solarPv }));
    const kwh = integrateEnergy(pts, undefined, tzOffset).consumptionKwh;
    const hist = analyzePowerSourceHistory(pts, tInfo.dateStr, { nowMs, tzOffsetMinutes: tzOffset });
    dailyCache = { at: Date.now(), kwh, split: { gridSec: hist.totalGridSec, batterySec: hist.totalBatterySec } };
    return dailyCache;
  }

  async function tryDongleLive() {
    if (role === 'prod') {
      if (!homeRelayClient.isConfigured()) return null;
      const data = await homeRelayClient.fetchLive();
      if (!data?.ok || !data.live) throw new Error('Home relay returned no live data');
      const ts = data.ts || data.live.fetchedAt || Date.now();
      const tInfo = getTimeInfo(tzOffset, ts);
      const live = { ...data.live, source: 'dongle', fetchedAt: data.live.fetchedAt || ts };
      saveToDb({ live, tableRow: data.tableRow, ts, dateStr: data.dateStr || tInfo.dateStr, timeStr: tInfo.timeStr });
      return { live, tableRow: data.tableRow };
    }

    if (!dongleClient.isConfigured()) return null;
    const snap = await dongleClient.pollSnapshot();
    // DongleClient.onSample hook handles persistence + state observe for fresh polls;
    // ensure state is observed even when serving cached snapshot
    sourceStateService.observe({ isGridOnline: snap.isGridOnline, soc: snap.live.soc, ts: snap.ts });
    lastSummaryMeta = { source: 'dongle', stale: false, updatedAt: snap.ts };
    return { live: snap.live, tableRow: snap.tableRow };
  }

  async function tryCloudLive({ session = null, querySerial = null } = {}) {
    const target = permissions.cloudTarget(session, session?.role === 'user' ? (querySerial || session.serial) : null);
    const serial = target?.serial || dongleClient.inverterSn || process.env.LUX_INVERTER_SN;
    if (!serial) throw new Error('No inverter serial configured');
    const customCookie = target?.customCookie || null;

    let cloudData;
    try {
      cloudData = await cloudClient.getInverterRuntime(serial, customCookie);
    } catch (err) {
      if (err.status === 401 && session?.luxCookie) {
        session.luxCookie = null; // drop expired user cookie, retry with server env session if available
        cloudData = await cloudClient.getInverterRuntime(serial, null);
      } else throw err;
    }
    if (!cloudData || cloudData.success === false || cloudData.soc === undefined) {
      throw new Error(cloudData?.msg || 'Cloud runtime unavailable');
    }
    const nowMs = Date.now();
    const { live, tableRow } = normalizeCloudLive(cloudData, { serialNum: serial, nowMs });
    saveToDb({ live, tableRow, ts: nowMs, force: role === 'prod' });
    return { live, tableRow };
  }

  async function getLive(options = {}) {
    try {
      const dongle = await tryDongleLive();
      if (dongle) return { ...dongle, meta: { source: 'dongle', stale: false, updatedAt: Date.now() } };
    } catch {
      // fall through to cloud
    }

    try {
      const cloud = await tryCloudLive(options);
      return { ...cloud, meta: { source: 'cloud', stale: false, updatedAt: Date.now() } };
    } catch (cloudErr) {
      const cachedDongle = dongleClient.cachedResult;
      if (cachedDongle?.live) {
        return { live: cachedDongle.live, tableRow: cachedDongle.tableRow, meta: { source: 'dongle', stale: true, updatedAt: dongleClient.lastSuccessAt } };
      }
      throw Object.assign(new Error('No live telemetry source reachable'), { status: 503, cause: cloudErr });
    }
  }

  return {
    saveToDb,
    getLive,
    async getPublicLive(options = {}) {
      const res = await getLive(options);
      const live = res.live;
      const powerSource = sourceStateService.getCurrent({ isGridOnline: live.isGridOnline, soc: live.soc, nowMs: Date.now() });
      const daily = await getDaily();
      return toPublicLiveSummary(live, { powerSource, dailyKwh: daily.kwh, dailySplit: daily.split, stale: Boolean(res.meta?.stale) });
    },
    setDailySplitProvider(fn) {
      dailySplitProvider = fn;
      dailyCache.at = 0;
    },
    getStatusMeta() {
      return lastSummaryMeta;
    },
  };
}
