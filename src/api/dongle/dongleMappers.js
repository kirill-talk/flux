import { assembleLiveModel, buildParamRecord } from '../../../shared/liveModel.js';
import { decodeRawRegisters } from './registerDecoder.js';

export function buildDongleSnapshot(rawBuf, timeInfo, inverterSn) {
  const d = decodeRawRegisters(rawBuf);
  const live = assembleLiveModel({
    ...d,
    source: 'dongle',
    serialNum: inverterSn,
    deviceTime: timeInfo.timeStr,
    fetchedAt: timeInfo.ts,
  });

  const extras = {
    vBus1: d.vBus1, vBus2: d.vBus2,
    vacs: (d.vacsRaw / 10).toFixed(1), vact: (d.vactRaw / 10).toFixed(1),
    vepss: (d.vepssRaw / 10).toFixed(1), vepst: (d.vepstRaw / 10).toFixed(1),
    qac: d.qac, pf: `[${d.pfRaw}]`, seps: rawBuf.readUInt16LE(50),
    ePv1Day: d.ePv1Day, ePv2Day: d.ePv2Day, ePv3Day: d.ePv3Day,
    eInvDay: d.eInvDay, eRecDay: d.eRecDay, eToGridDay: d.eToGridDay, eToUserDay: d.eToUserDay,
    ePv1All: d.ePv1All, ePv2All: d.ePv2All, ePv3All: d.ePv3All,
    eInvAll: d.eInvAll, eRecAll: d.eRecAll, eEpsAll: d.eEpsAll,
    eToGridAll: d.eToGridAll, eToUserAll: d.eToUserAll,
    tradiator3: 0, maxChgCurr: d.maxChgCurr, maxDischgCurr: d.maxDischgCurr,
    chargeVoltRef: d.chargeVoltRef, dischgCutVolt: d.dischgCutVolt,
    battInternalVolt: d.battInternalVolt, bmsMaxCellVolt: d.bmsMaxCellVolt,
    bmsMinCellVolt: d.bmsMinCellVolt, bmsMaxCellTemp: d.bmsMaxCellTemp,
    bmsMinCellTemp: d.bmsMinCellTemp, bmsFwUpdateState: d.bmsFwUpdateState,
    invBatVoltSample: d.invBatVoltSample, batStatus0: d.batStatus0,
    batStatusInv: d.batStatusInv, bmsEvent1: d.bmsEvent1, bmsEvent2: d.bmsEvent2,
  };
  for (let i = 1; i <= 9; i++) extras[`batStatus${i}`] = `0x${rawBuf.readUInt16LE((85 + i) * 2).toString(16).toUpperCase().padStart(2, '0')}`;
  extras.internalFault = `0x${rawBuf.readUInt16LE(91 * 2).toString(16).toUpperCase().padStart(2, '0')}`;

  const tableRow = { ...buildParamRecord(live, extras), ts: timeInfo.ts, source: 'dongle', isGridOnline: d.isGridOnline };
  const chartPoint = {
    time: timeInfo.timeStr, ts: timeInfo.ts,
    solarPv: live.ppv,
    gridPower: live.pToGrid > 0 ? live.pToGrid : -(live.pToUser || 0),
    batteryDischarging: live.pDisCharge > 0 ? live.pDisCharge : -(live.pCharge || 0),
    consumption: live.consumptionPower,
    soc: live.soc,
    isGridOnline: d.isGridOnline,
  };
  return { dateStr: timeInfo.dateStr, ts: timeInfo.ts, isGridOnline: d.isGridOnline, live, tableRow, chartPoint };
}
