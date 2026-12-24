import net from 'node:net';
import { buildReadInputPacket, extractInputBankResponses } from './packetCodec.js';

export function destroyTransportSocket(transport) {
  if (transport.socket) {
    try { transport.socket.destroy(); } catch { /* ignore */ }
  }
  transport.socket = null;
  transport.rxBuffer = Buffer.alloc(0);
  transport.activePollDataHandler = null;
}

/** Reads banks 0, 40, 80 sequentially over a persistent TCP connection. Strictly 0x04. */
export function readAllInputBanksViaTcp(opts, transport, allowReconnectOnStale = true) {
  const { host, port, timeoutMs = 8000 } = opts;
  return new Promise((resolve, reject) => {
    if (!host) return reject(new Error('Dongle host not configured'));

    const allRegs = Buffer.alloc(240);
    const gotBanks = new Set();
    let settled = false;
    let pollTimer = null;
    let retryTimer = null;
    let staleTimer = null;

    const isReusedSocket = Boolean(transport.socket && !transport.socket.destroyed && transport.socket.writable && !transport.socket.connecting);
    let isConnected = isReusedSocket;
    const sock = isReusedSocket ? transport.socket : new net.Socket();

    if (!isReusedSocket) {
      destroyTransportSocket(transport);
      transport.socket = sock;
      sock.setKeepAlive(true, 10000);
      sock.on('error', () => {
        if (transport.socket === sock) { transport.socket = null; transport.rxBuffer = Buffer.alloc(0); }
      });
      sock.on('close', () => {
        if (transport.socket === sock) { transport.socket = null; transport.rxBuffer = Buffer.alloc(0); }
      });
      sock.on('data', (chunk) => { if (transport.activePollDataHandler) transport.activePollDataHandler(chunk); });
    } else {
      transport.rxBuffer = Buffer.alloc(0);
    }

    const cleanupPoll = () => {
      for (const t of [pollTimer, retryTimer, staleTimer]) if (t) clearTimeout(t);
      pollTimer = retryTimer = staleTimer = null;
      transport.activePollDataHandler = null;
      sock.removeListener('connect', onConnect);
      sock.removeListener('error', onError);
      sock.removeListener('close', onClose);
    };
    const finish = (err, buf) => {
      if (settled) return;
      settled = true;
      cleanupPoll();
      if (err) {
        if (transport.socket === sock) destroyTransportSocket(transport);
        reject(err);
      } else resolve(buf);
    };
    const requestNext = () => {
      if (settled || !isConnected || sock.destroyed || !sock.writable) return;
      const nextBank = [0, 40, 80].find((b) => !gotBanks.has(b));
      if (nextBank !== undefined) sock.write(buildReadInputPacket(opts, nextBank, 40));
    };
    const scheduleRetry = () => {
      if (retryTimer) clearInterval(retryTimer);
      retryTimer = setInterval(requestNext, 1500);
    };
    const onConnect = () => { isConnected = true; requestNext(); scheduleRetry(); };
    const onError = (err) => handleStaleOrError(err);
    const onClose = () => { if (!settled) handleStaleOrError(new Error('Dongle TCP socket closed before all banks read')); };
    function handleStaleOrError(err) {
      if (settled) return;
      if (isReusedSocket && gotBanks.size === 0 && allowReconnectOnStale) {
        settled = true;
        cleanupPoll();
        if (transport.socket === sock) destroyTransportSocket(transport);
        readAllInputBanksViaTcp(opts, transport, false).then(resolve, reject);
        return;
      }
      finish(err);
    }

    transport.activePollDataHandler = (chunk) => {
      if (settled) return;
      transport.rxBuffer = Buffer.concat([transport.rxBuffer, chunk]);
      const { banks, remaining } = extractInputBankResponses(transport.rxBuffer);
      transport.rxBuffer = remaining;
      for (const [startReg, bankBuf] of banks) {
        if (!gotBanks.has(startReg)) {
          bankBuf.copy(allRegs, startReg * 2);
          gotBanks.add(startReg);
        }
      }
      if (banks.size > 0 && staleTimer) { clearTimeout(staleTimer); staleTimer = null; }
      if (gotBanks.size === 3) return finish(null, allRegs);
      if (banks.size > 0) { requestNext(); scheduleRetry(); }
    };

    pollTimer = setTimeout(() => {
      finish(new Error(`Dongle TCP timeout after ${timeoutMs}ms (banks: ${[...gotBanks].join(',') || 'none'})`));
    }, timeoutMs);

    sock.on('error', onError);
    sock.on('close', onClose);
    if (isReusedSocket) {
      requestNext();
      scheduleRetry();
      if (allowReconnectOnStale) {
        staleTimer = setTimeout(() => {
          if (!settled && gotBanks.size === 0) handleStaleOrError(new Error('Reused dongle TCP socket stale'));
        }, 1800);
      }
    } else {
      sock.on('connect', onConnect);
      sock.connect(port, host);
    }
  });
}
