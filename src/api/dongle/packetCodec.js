export const READ_INPUT_REGISTERS_FUNC = 0x04;

export function crc16Modbus(buf) {
  let crc = 0xffff;
  for (const b of buf) {
    crc ^= b;
    for (let i = 0; i < 8; i++) {
      if (crc & 1) crc = (crc >> 1) ^ 0xa001;
      else crc >>= 1;
    }
  }
  return crc;
}

/** Builds a strictly read-only 0x04 Luxpower LAN packet (38 bytes). */
export function buildReadInputPacket({ datalogSn, inverterSn }, startReg, count = 40) {
  const dataFrame = Buffer.alloc(18);
  dataFrame[0] = 0x00;
  dataFrame[1] = READ_INPUT_REGISTERS_FUNC;
  Buffer.from(String(inverterSn).slice(0, 10).padEnd(10, '\0'), 'ascii').copy(dataFrame, 2);
  dataFrame.writeUInt16LE(startReg, 12);
  dataFrame.writeUInt16LE(count, 14);
  dataFrame.writeUInt16LE(crc16Modbus(dataFrame.subarray(0, 16)), 16);

  const packet = Buffer.alloc(38);
  packet[0] = 0xa1;
  packet[1] = 0x1a;
  packet.writeUInt16LE(1, 2);
  packet.writeUInt16LE(32, 4);
  packet[6] = 0x01;
  packet[7] = 0xc2;
  Buffer.from(String(datalogSn).slice(0, 10).padEnd(10, '\0'), 'ascii').copy(packet, 8);
  packet.writeUInt16LE(18, 18);
  dataFrame.copy(packet, 20);
  return packet;
}

/**
 * Extracts valid 0x04 responses from accumulated RX bytes.
 * Returns { banks: Map<startReg, Buffer(80)>, remaining: Buffer }.
 */
export function extractInputBankResponses(rxBuffer) {
  let buf = rxBuffer;
  const banks = new Map();
  while (buf.length >= 6) {
    if (buf[0] !== 0xa1 || buf[1] !== 0x1a) {
      const magicIdx = buf.indexOf(Buffer.from([0xa1, 0x1a]), 1);
      if (magicIdx === -1) { buf = Buffer.alloc(0); break; }
      buf = buf.subarray(magicIdx);
      if (buf.length < 6) break;
    }
    const frameLen = buf.readUInt16LE(4);
    if (frameLen < 14 || frameLen > 1024) { buf = buf.subarray(2); continue; }
    const totalLen = 6 + frameLen;
    if (buf.length < totalLen) break;

    const frame = buf.subarray(0, totalLen);
    buf = buf.subarray(totalLen);
    if (frame[7] !== 0xc2 || frame.length < 36) continue;
    const dataLen = frame.readUInt16LE(18);
    if (20 + dataLen > frame.length || dataLen < 17) continue;
    const data = frame.subarray(20, 20 + dataLen);
    if (data[1] !== READ_INPUT_REGISTERS_FUNC) continue;
    if (crc16Modbus(data.subarray(0, dataLen - 2)) !== data.readUInt16LE(dataLen - 2)) continue;
    const startReg = data.readUInt16LE(12);
    const byteCount = data[14];
    if (byteCount === 80 && [0, 40, 80].includes(startReg) && 15 + byteCount <= data.length) {
      banks.set(startReg, Buffer.from(data.subarray(15, 15 + byteCount)));
    }
  }
  return { banks, remaining: buf };
}
