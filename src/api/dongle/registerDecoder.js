const hexReg = (regs, idx) => `0x${regs.readUInt16LE(idx * 2).toString(16).toUpperCase().padStart(2, '0')}`;

/** Decodes 240-byte (120 register) Modbus 0x04 input bank buffer into scaled values. */
export function decodeRawRegisters(regs) {
  const r = (i) => regs.readUInt16LE(i * 2);
  const rs = (i) => regs.readInt16LE(i * 2);
  const r32 = (i) => regs.readUInt32LE(i * 2);
  const d1 = (v) => Number((v / 10).toFixed(1));

  const status = r(0);
  const vacrRaw = r(12);
  const ppv1 = r(7);
  const ppv2 = r(8);
  const ppv3 = r(9);
  const ppv = ppv1 + ppv2 + ppv3;
  const pCharge = r(10);
  const pDisCharge = r(11);
  const pinv = r(16);
  const prec = r(17);
  const peps = r(24);
  const pToGrid = r(26);
  const pToUser = r(27);
  const soc = r(5) & 0xff;
  const isGridOnline = vacrRaw > 500;
  const pLoadNum = isGridOnline ? Math.max(0, pToUser + pinv - prec - pToGrid) : 0;

  const ePv1Day = d1(r(28));
  const ePv2Day = d1(r(29));
  const ePv3Day = d1(r(30));

  return {
    status, soc, isGridOnline,
    vpv1: d1(r(1)), vpv2: d1(r(2)), vpv3: d1(r(3)), vBat: d1(r(4)),
    ppv, ppv1, ppv2, ppv3, pCharge, pDisCharge, pinv, prec, peps, pToGrid, pToUser,
    qac: rs(18), pfRaw: r(19),
    vGrid: d1(vacrRaw), fGrid: Number((r(15) / 100).toFixed(2)),
    vEps: d1(r(20)), fEps: Number((r(23) / 100).toFixed(2)),
    consumptionPower: peps > 0 ? peps : pLoadNum,
    vacsRaw: r(13), vactRaw: r(14),
    vepssRaw: r(21), vepstRaw: r(22),
    vBus1: d1(r(38)), vBus2: d1(r(39)),
    ePvDay: Number((ePv1Day + ePv2Day + ePv3Day).toFixed(1)),
    ePv1Day, ePv2Day, ePv3Day,
    eInvDay: d1(r(31)), eRecDay: d1(r(32)), eChgDay: d1(r(33)), eDisChgDay: d1(r(34)),
    eEpsDay: d1(r(35)), eToGridDay: d1(r(36)), eToUserDay: d1(r(37)),
    ePv1All: d1(r32(40)), ePv2All: d1(r32(42)), ePv3All: d1(r32(44)),
    ePvAll: d1(r32(40) + r32(42) + r32(44)),
    eInvAll: d1(r32(46)), eRecAll: d1(r32(48)), eChgAll: d1(r32(50)), eDisChgAll: d1(r32(52)),
    eEpsAll: d1(r32(54)), eToGridAll: d1(r32(56)), eToUserAll: d1(r32(58)),
    faultCode: r32(60), warningCode: r32(62),
    tinner: rs(64), tradiator1: rs(65), tradiator2: rs(66), tBat: rs(67), runningTime: r32(69),
    maxChgCurr: Number((r(81) / 10).toFixed(1)), maxDischgCurr: Number((r(82) / 10).toFixed(1)),
    chargeVoltRef: d1(r(83)), dischgCutVolt: d1(r(84)),
    iBat: Number((rs(98) / 10).toFixed(1)),
    batStatus0: hexReg(regs, 85), batStatusInv: hexReg(regs, 95), batStatusInvVal: r(95),
    batParallelNum: r(96), batCapacity: r(97),
    bmsEvent1: hexReg(regs, 99), bmsEvent2: hexReg(regs, 100),
    bmsMaxCellVolt: Number((r(101) / 1000).toFixed(3)), bmsMinCellVolt: Number((r(102) / 1000).toFixed(3)),
    bmsMaxCellTemp: rs(103), bmsMinCellTemp: rs(104),
    battInternalVolt: d1(r(105)), bmsCycleCnt: r(106), invBatVoltSample: d1(r(107)),
    bmsFwUpdateState: r(113),
  };
}
