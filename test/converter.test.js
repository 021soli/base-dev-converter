const { test } = require('node:test');
const assert = require('node:assert/strict');
const C = require('../converter.js');
const { keccak256 } = require('ethers');
const keccak = (bytes) => keccak256(bytes);

test('parseUnits / formatUnits are exact', () => {
  assert.equal(C.parseUnits('1', 18), 10n ** 18n);
  assert.equal(C.parseUnits('1.5', 18), 1500000000000000000n);
  assert.equal(C.parseUnits('0.000000000000000001', 18), 1n);
  assert.equal(C.parseUnits('.5', 1), 5n);
  assert.equal(C.parseUnits('5.', 0), 5n);
  assert.equal(C.parseUnits('1,000.25', 2), 100025n);
  assert.equal(C.parseUnits('-2.5', 1), -25n);
  assert.equal(C.formatUnits(1500000000000000000n, 18), '1.5');
  assert.equal(C.formatUnits(1n, 18), '0.000000000000000001');
  assert.equal(C.formatUnits(-25n, 1), '-2.5');
  assert.equal(C.formatUnits(0n, 18), '0');
  assert.equal(C.formatUnits(42n, 0), '42');
  const big = 123456789012345678901234567890n;
  assert.equal(C.parseUnits(C.formatUnits(big, 18), 18), big);
});

test('parseUnits rejects what it cannot represent exactly', () => {
  assert.throws(() => C.parseUnits('1.0000000001', 9), /Too many decimals/);
  assert.throws(() => C.parseUnits('1e18', 18), /plain decimal/);
  assert.throws(() => C.parseUnits('', 18), /plain decimal/);
  assert.throws(() => C.parseUnits('.', 18), /plain decimal/);
  assert.throws(() => C.parseUnits('abc', 18), /plain decimal/);
  assert.throws(() => C.parseUnits('1', 78), /Decimals/);
  assert.throws(() => C.parseUnits('1', 1.5), /Decimals/);
});

test('convertEth gives every unit', () => {
  const r = C.convertEth('1.5', 'gwei');
  assert.equal(r.wei, 1500000000n);
  assert.equal(r.units.ether, '0.0000000015');
  assert.equal(r.units.gwei, '1.5');
  assert.equal(r.units.wei, '1500000000');
  assert.equal(C.convertEth('1', 'ether').units.finney, '1000');
  assert.throws(() => C.convertEth('1', 'nope'), /Unknown unit/);
});

test('integers: decimal and hex', () => {
  assert.equal(C.parseInteger('255'), 255n);
  assert.equal(C.parseInteger('0xFF'), 255n);
  assert.equal(C.parseInteger('1_000'), 1000n);
  assert.throws(() => C.parseInteger('-1'), /non-negative/);
  assert.throws(() => C.parseInteger('1.5'), /non-negative/);
  assert.throws(() => C.parseInteger('0x'), /non-negative/);
  const a = C.intToAll(255n);
  assert.equal(a.hex, '0xff'); assert.equal(a.decimal, '255');
  assert.equal(a.bytes32, '0x' + '00'.repeat(31) + 'ff');
  const over = C.intToAll(2n ** 256n);
  assert.equal(over.fitsUint256, false); assert.equal(over.bytes32, null);
  assert.equal(C.intToAll(C.MAX_UINT256).fitsUint256, true);
});

test('text <-> hex, including non-ASCII', () => {
  assert.equal(C.textToHex('hello'), '0x68656c6c6f');
  assert.equal(C.hexToText('0x68656c6c6f'), 'hello');
  assert.equal(C.hexToText(C.textToHex('سلام ✓')), 'سلام ✓');
  assert.equal(C.textToHex(''), '0x');
  assert.equal(C.hexToText('0x'), '');
  assert.throws(() => C.hexToText('0x123'), /even number/);
  assert.throws(() => C.hexToText('hello'), /even number/);
  assert.throws(() => C.hexToText('0xff'), /not valid UTF-8/);
});

test('EIP-55 checksum matches the spec test vectors', () => {
  const vectors = [
    '0x5aAeb6053F3E94C9b9A09f33669435E7Ef1BeAed',
    '0xfB6916095ca1df60bB79Ce92cE3Ea74c37c5d359',
    '0xdbF03B407c01E7cD3CBea99509d93f8DDDC8C6FB',
    '0xD1220A0cf47c7B9Be7A2E6BA89F429762e7b9aDb',
  ];
  for (const v of vectors) {
    assert.equal(C.toChecksum(v.toLowerCase(), keccak), v);
    assert.equal(C.toChecksum('0x' + v.slice(2).toUpperCase(), keccak), v);
    assert.equal(C.checksumStatus(v, keccak).status, 'valid');
  }
});

test('checksumStatus: none / invalid / bad input', () => {
  const good = '0x5aAeb6053F3E94C9b9A09f33669435E7Ef1BeAed';
  assert.equal(C.checksumStatus(good.toLowerCase(), keccak).status, 'none');
  assert.equal(C.checksumStatus('0x' + good.slice(2).toUpperCase(), keccak).status, 'none');
  const bad = good.slice(0, 5) + good[5].toUpperCase() + good.slice(6);   // flip one letter's case
  const r = C.checksumStatus(bad.replace('a', 'A') === good ? good.replace('e', 'E') : bad, keccak);
  assert.equal(r.status, 'invalid'); assert.equal(r.checksum, good);
  assert.throws(() => C.toChecksum('0x123', keccak), /40 hex/);
  assert.throws(() => C.toChecksum('vitalik.eth', keccak), /40 hex/);
});

test('selector: known function selectors', () => {
  assert.equal(C.selector('transfer(address,uint256)', keccak), '0xa9059cbb');
  assert.equal(C.selector('balanceOf(address)', keccak), '0x70a08231');
  assert.equal(C.selector('approve(address,uint256)', keccak), '0x095ea7b3');
  assert.equal(C.selector('totalSupply()', keccak), '0x18160ddd');
  assert.throws(() => C.selector('transfer(address, uint256)', keccak), /canonical/);
  assert.throws(() => C.selector('transfer', keccak), /canonical/);
});
