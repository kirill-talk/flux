import { assembleLiveModel, buildParamRecord, tableRecordToSamplePoint } from '../../shared/liveModel.js';

const num = (v, d = 0) => {
  const n = parseFloat(String(v ?? '').replace('%', ''));
  return Number.isFinite(n) ? n : d;
};

/** Converts Luxpower getInverterRuntime response (mixed scales/strings) to canonical LiveTelemetry. */
export function normalizeCloudLive(cloudData, { serialNum = null, nowMs = Date.now(), deviceTime = null } = {}) {
  const c = cloudData?.inverter && typeof cloudData.inverter === 'object' ? cloudData.inverter : (cloudData || {});
  const rawVac = num(c.vacr);
  const vGrid = rawVac > 500 ? rawVac / 10 : rawVac;
  const rawFac = num(c.fac);
  const fGrid = rawFac > 1000 ? rawFac / 100 : rawFac;
  const rawVeps = num(c.vepsr);
  const vEps = rawVeps > 500 ? rawVeps / 10 : rawVeps;
  const rawFeps = num(c.feps);
  const fEps = rawFeps > 1000 ? rawFeps / 100 : rawFeps;
  const vBatRaw = num(c.vBat);
  const vBat = vBatRaw > 100 ? vBatRaw / 10 : vBatRaw;
  const isGridOnline = vGrid > 50;

  const pCharge = Math.max(0, num(c.pCharge));
  const pDisCharge = Math.max(0, num(c.pDisCharge));
  const pinv = num(c.pinv);
  const prec = num(c.prec);
  const peps = num(c.peps);
  const pToUser = num(c.pToUser);
  const pToGrid = num(c.pToGrid);
  const pLoadCalc = isGridOnline ? Math.max(0, pToUser + pinv - prec - pToGrid) : 0;
  const consumptionPower = peps > 0 ? peps : (num(c.pLoad) || pLoadCalc);

  const live = assembleLiveModel({
    source: 'cloud',
    serialNum: c.serialNum || serialNum,
    isGridOnline,
    soc: num(c.soc),
    vBat,
    iBat: num(c.bmsBatCurrent) / 100,
    pCharge, pDisCharge, pinv, prec, peps, pToUser, pToGrid, consumptionPower,
    ppv: num(c.ppv),
    ppv1: num(c.ppv1), ppv2: num(c.ppv2), ppv3: num(c.ppv3),
    vpv1: num(c.vpv1) > 200 ? num(c.vpv1) / 10 : num(c.vpv1),
    vpv2: num(c.vpv2) > 200 ? num(c.vpv2) / 10 : num(c.vpv2),
    vpv3: num(c.vpv3) > 200 ? num(c.vpv3) / 10 : num(c.vpv3),
    vGrid, fGrid, vEps, fEps,
    tinner: num(c.tinner), tradiator1: num(c.tradiator1), tradiator2: num(c.tradiator2), tBat: num(c.tBat),
    batCapacity: num(c.batCapacity, 150), batParallelNum: c.batParallelNum ?? '3',
    bmsCycleCnt: num(c.bmsCycleCnt), runningTime: num(c.runningTime),
    faultCode: num(c.faultCode), warningCode: num(c.warningCode), status: num(c.status),
    ePvDay: num(c.ePvDay), eChgDay: num(c.eChgDay), eDisChgDay: num(c.eDisChgDay), eEpsDay: num(c.eEpsDay),
    eChgAll: num(c.eChgAll), eDisChgAll: num(c.eDisChgAll), ePvAll: num(c.ePvAll),
    deviceTime: c.deviceTime || c.time || deviceTime || new Date(nowMs).toISOString().slice(0, 19).replace('T', ' '),
    fetchedAt: nowMs,
  });
  live.rawTableExtras = {
    vacs: c.vacs, vact: c.vact, vepss: c.vepss, vepst: c.vepst, qac: c.qac, pf: c.pf, seps: c.seps,
    ePv1Day: c.ePv1Day, eInvDay: c.eInvDay, eRecDay: c.eRecDay, eToGridDay: c.eToGridDay, eToUserDay: c.eToUserDay,
    vBus1: c.vBus1 > 100 ? num(c.vBus1) / 10 : num(c.vBus1), vBus2: c.vBus2 > 100 ? num(c.vBus2) / 10 : num(c.vBus2),
    maxChgCurr: c.maxChgCurr, maxDischgCurr: c.maxDischgCurr, chargeVoltRef: c.chargeVoltRef,
  };
  const extras = live.rawTableExtras;
  delete live.rawTableExtras;
  return { live, tableRow: { ...buildParamRecord(live, extras), ts: live.fetchedAt, source: 'cloud', isGridOnline }, chartPoint: tableRecordToSamplePoint(null, live) };
}
