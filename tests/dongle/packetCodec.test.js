import test from 'node:test';
import assert from 'node:assert/strict';
import { buildReadInputPacket, extractInputBankResponses, crc16Modbus } from '../../src/api/dongle/packetCodec.js';

const ids = { datalogSn: 'AA12345678', inverterSn: 'BB98765432' };

function makeResponse(startReg, func = 0x04) {
  const dataLen = 97;
  const data = Buffer.alloc(dataLen);
  data[0] = 0x00;
  data[1] = func;
  data.writeUInt16LE(startReg, 12);
  data[14] = 80;
  for (let i = 0; i < 80; i++) data[15 + i] = (startReg + i) % 251;
  data.writeUInt16LE(crc16Modbus(data.subarray(0, dataLen - 2)), dataLen - 2);

  const totalLen = 20 + dataLen;
  const packet = Buffer.alloc(totalLen);
  packet[0] = 0xa1; packet[1] = 0x1a;
  packet.writeUInt16LE(totalLen - 6, 4);
  packet[7] = 0xc2;
  packet.writeUInt16LE(dataLen, 18);
  data.copy(packet, 20);
  return packet;
}

test('buildReadInputPacket only emits read-only 0x04 Modbus requests', () => {
  for (const start of [0, 40, 80]) {
    const pkt = buildReadInputPacket(ids, start, 40);
    assert.equal(pkt.length, 38);
    assert.equal(pkt[20 + 1], 0x04);
    assert.equal(pkt.readUInt16LE(20 + 12), start);
    assert.equal(pkt.readUInt16LE(20 + 14), 40);
    assert.equal(pkt.readUInt16LE(20 + 16), crc16Modbus(pkt.subarray(20, 36)));
  }
});

test('extractInputBankResponses reassembles fragmented banks and rejects non-0x04 or bad CRC', () => {
  const p0 = makeResponse(0);
  const p40 = makeResponse(40);
  const p80 = makeResponse(80);
  const wrongFunc = makeResponse(120, 0x03); // holding register function must be ignored
  const badCrc = makeResponse(80);
  badCrc[30] ^= 0xff;

  const combined = Buffer.concat([p0.subarray(0, 17), p0.subarray(17), wrongFunc, badCrc, p40, p80]);
  let { banks, remaining } = extractInputBankResponses(Buffer.alloc(0));
  assert.equal(banks.size, 0);
  ({ banks, remaining } = extractInputBankResponses(combined));
  assert.equal(remaining.length, 0);
  assert.equal(banks.size, 3);
  assert.ok(banks.has(0) && banks.has(40) && banks.has(80));
  assert.equal(banks.get(40)[0], 40);
});
