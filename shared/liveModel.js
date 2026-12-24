import { computeLiveBalance, parseSoc } from './energy/seriesParse.js';
import { hexStatus } from './statusCodes.js';

const n = (v, d = 0) => {
  const x = parseFloat(String(v ?? '').replace('%', ''));
  return Number.isFinite(x) ? x : d;
};

/**
 * Canonical live telemetry contract (real SI units, explicit sign conventions):
 * - iBatA > 0 charging, < 0 discharging.
 * - batPowerW > 0 charging, < 0 discharging.
 */
export function assembleLiveModel(base) {
  const soc = parseSoc(base.soc);
  const live = {
    success: true,
    source: base.source || 'dongle',
    serialNum: base.serialNum || null,
    isGridOnline: Boolean(base.isGridOnline),
    soc,
    vBat: n(base.vBat),
    iBat: Math.round(n(base.iBat) * 10) / 10,
    pCharge: Math.round(n(base.pCharge)),
    pDisCharge: Math.round(n(base.pDisCharge)),
    batPowerW: Math.round(n(base.pCharge)) - Math.round(n(base.pDisCharge)),
    ppv: Math.round(n(base.ppv)),
    ppv1: Math.round(n(base.ppv1)),
    ppv2: Math.round(n(base.ppv2)),
    ppv3: Math.round(n(base.ppv3)),
    vpv1: n(base.vpv1),
    vpv2: n(base.vpv2),
    vpv3: n(base.vpv3),
    pToGrid: Math.round(n(base.pToGrid)),
    pToUser: Math.round(n(base.pToUser)),
    consumptionPower: Math.round(n(base.consumptionPower)),
    peps: Math.round(n(base.peps)),
    pinv: Math.round(n(base.pinv)),
    prec: Math.round(n(base.prec)),
    vGrid: n(base.vGrid),
    fGrid: n(base.fGrid),
    vEps: n(base.vEps),
    fEps: n(base.fEps),
    tinner: n(base.tinner),
    tradiator1: n(base.tradiator1),
    tradiator2: n(base.tradiator2),
    tBat: n(base.tBat),
    batCapacity: n(base.batCapacity, 150),
    batParallelNum: String(base.batParallelNum ?? '3'),
    bmsCycleCnt: n(base.bmsCycleCnt),
    runningTime: n(base.runningTime),
    faultCode: n(base.faultCode),
    warningCode: n(base.warningCode),
    status: n(base.status),
    ePvDay: n(base.ePvDay),
    eChgDay: n(base.eChgDay),
    eDisChgDay: n(base.eDisChgDay),
    eEpsDay: n(base.eEpsDay),
    eChgAll: n(base.eChgAll),
    eDisChgAll: n(base.eDisChgAll),
    ePvAll: n(base.ePvAll),
    deviceTime: base.deviceTime || null,
    fetchedAt: base.fetchedAt || Date.now(),
  };
  live.balance = computeLiveBalance(live);
  return live;
}

/** Maps canonical live fields to the 90-parameter table/log record. */
export function buildParamRecord(live, rawTableExtras = {}) {
  const b = live.balance || computeLiveBalance(live);
  const numStr = (v, d = 1) => Number(n(v).toFixed(d)).toString();
  const record = {
    serialNum: live.serialNum || '',
    time: live.deviceTime || '',
    status: hexStatus(live.status),
    statusText: b.statusText,
    vpv1: numStr(live.vpv1), vpv2: numStr(live.vpv2), vpv3: numStr(live.vpv3),
    vBat: numStr(live.vBat), soc: live.soc,
    ppv: live.ppv, ppv1: live.ppv1, ppv2: live.ppv2, ppv3: live.ppv3,
    pCharge: live.pCharge, pDisCharge: live.pDisCharge,
    vacr: numStr(live.vGrid), vacs: rawTableExtras.vacs ?? '0', vact: rawTableExtras.vact ?? '0',
    fac: numStr(live.fGrid, 2), pinv: live.pinv, prec: live.prec,
    qac: rawTableExtras.qac ?? 0, pf: rawTableExtras.pf ?? '[100]',
    vepsr: numStr(live.vEps), vepss: rawTableExtras.vepss ?? '0', vepst: rawTableExtras.vepst ?? '0',
    feps: numStr(live.fEps, 2), peps: live.peps, seps: rawTableExtras.seps ?? 0,
    pToGrid: live.pToGrid, pToUser: live.pToUser, pLoad: String(live.consumptionPower),
    ePvDay: String(live.ePvDay), ePv1Day: rawTableExtras.ePv1Day ?? String(live.ePvDay),
    ePv2Day: rawTableExtras.ePv2Day ?? '0', ePv3Day: rawTableExtras.ePv3Day ?? '0',
    eInvDay: rawTableExtras.eInvDay ?? '0', eRecDay: rawTableExtras.eRecDay ?? '0',
    eChgDay: String(live.eChgDay), eDisChgDay: String(live.eDisChgDay), eEpsDay: String(live.eEpsDay),
    eToGridDay: rawTableExtras.eToGridDay ?? '0', eToUserDay: rawTableExtras.eToUserDay ?? '0',
    ePvAll: String(live.ePvAll), ePv1All: rawTableExtras.ePv1All ?? '0',
    ePv2All: rawTableExtras.ePv2All ?? '0', ePv3All: rawTableExtras.ePv3All ?? '0',
    eInvAll: rawTableExtras.eInvAll ?? '0', eRecAll: rawTableExtras.eRecAll ?? '0',
    eChgAll: String(live.eChgAll), eDisChgAll: String(live.eDisChgAll),
    eEpsAll: rawTableExtras.eEpsAll ?? '0', eToGridAll: rawTableExtras.eToGridAll ?? '0',
    eToUserAll: rawTableExtras.eToUserAll ?? '0',
    faultCode: `0x${live.faultCode.toString(16)}`, warningCode: `0x${live.warningCode.toString(16)}`,
    tinner: live.tinner, tradiator1: live.tradiator1, tradiator2: live.tradiator2,
    tradiator3: rawTableExtras.tradiator3 ?? 0, tBat: live.tBat,
    vBus1: numStr(rawTableExtras.vBus1 ?? 0), vBus2: numStr(rawTableExtras.vBus2 ?? 0),
    maxChgCurr: numStr(rawTableExtras.maxChgCurr ?? 0), maxDischgCurr: numStr(rawTableExtras.maxDischgCurr ?? 0),
    bmsBatCurrent: numStr(live.iBat), chargeVoltRef: numStr(rawTableExtras.chargeVoltRef ?? 0),
    dischgCutVolt: numStr(rawTableExtras.dischgCutVolt ?? 0),
    internalFault: rawTableExtras.internalFault ?? '0x00',
    bmsMaxCellVolt: String(rawTableExtras.bmsMaxCellVolt ?? '0'),
    bmsMinCellVolt: String(rawTableExtras.bmsMinCellVolt ?? '0'),
    bmsMaxCellTemp: String(rawTableExtras.bmsMaxCellTemp ?? live.tBat),
    bmsMinCellTemp: String(rawTableExtras.bmsMinCellTemp ?? live.tBat),
    bmsFwUpdateState: String(rawTableExtras.bmsFwUpdateState ?? '0'),
    bmsCycleCnt: String(live.bmsCycleCnt),
    invBatVoltSample: numStr(rawTableExtras.invBatVoltSample ?? live.vBat),
    battInternalVolt: numStr(rawTableExtras.battInternalVolt ?? live.vBat),
    batParallelNum: String(live.batParallelNum),
    runningTime: live.runningTime,
  };
  for (let i = 0; i <= 9; i++) record[`batStatus${i}`] = rawTableExtras[`batStatus${i}`] || '0x00';
  record.batStatusInv = rawTableExtras.batStatusInv || '0x00';
  record.bmsEvent1 = rawTableExtras.bmsEvent1 || '0x00';
  record.bmsEvent2 = rawTableExtras.bmsEvent2 || '0x00';
  return record;
}

export function tableRecordToSamplePoint(record, live) {
  const b = live.balance;
  return {
    ts: live.fetchedAt,
    time: live.deviceTime,
    solarPv: live.ppv,
    gridPower: live.pToGrid > 0 ? live.pToGrid : -(live.pToUser || 0),
    batteryDischarging: live.pDisCharge > 0 ? live.pDisCharge : -(live.pCharge || 0),
    consumption: b.homeW,
    soc: live.soc,
    isGridOnline: live.isGridOnline,
    pLoad: b.homeW,
    vacr: b.gridVoltageV,
  };
}
