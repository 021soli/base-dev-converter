/**
 * Pure converters for Web3 developers. Exact BigInt maths, no floats.
 * keccak-based helpers take a `keccak(bytes: Uint8Array) => "0x…"` function,
 * so this file has no dependencies (the page passes ethers.keccak256).
 * Browser: window.Converter. Node: require().
 */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.Converter = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  const UNITS = { wei: 0, kwei: 3, mwei: 6, gwei: 9, szabo: 12, finney: 15, ether: 18 };
  const MAX_UINT256 = 2n ** 256n - 1n;

  /** "1.5" with 18 decimals -> 1500000000000000000n. Strict: no exponent, no extra digits. */
  function parseUnits(text, decimals) {
    const d = Number(decimals);
    if (!Number.isInteger(d) || d < 0 || d > 77) throw new Error('Decimals must be a whole number from 0 to 77.');
    const t = String(text).trim().replace(/[,_]/g, '');
    const m = /^(-)?(\d*)(?:\.(\d*))?$/.exec(t);
    if (!t || !m || (m[2] === '' && (m[3] === undefined || m[3] === ''))) throw new Error('Enter a plain decimal number such as 1.5 (no exponent).');
    const frac = m[3] || '';
    if (frac.length > d) throw new Error(`Too many decimals: this unit allows ${d}.`);
    const v = BigInt((m[2] || '0') + frac.padEnd(d, '0'));
    return m[1] ? -v : v;
  }

  /** Exact inverse of parseUnits, trailing zeros trimmed. */
  function formatUnits(value, decimals) {
    const d = Number(decimals);
    let v = BigInt(value); const neg = v < 0n; if (neg) v = -v;
    const s = v.toString().padStart(d + 1, '0');
    const whole = s.slice(0, s.length - d), frac = s.slice(s.length - d).replace(/0+$/, '');
    return (neg ? '-' : '') + whole + (frac ? '.' + frac : '');
  }

  /** One value in, every Ethereum unit out. */
  function convertEth(text, unit) {
    if (!(unit in UNITS)) throw new Error('Unknown unit: ' + unit);
    const wei = parseUnits(text, UNITS[unit]);
    const out = {};
    for (const u of Object.keys(UNITS)) out[u] = formatUnits(wei, UNITS[u]);
    return { wei, units: out };
  }

  /** Accepts "255", "0xff", "0XFF". Returns BigInt (non-negative). */
  function parseInteger(text) {
    const t = String(text).trim().replace(/[,_]/g, '');
    if (/^0x[0-9a-f]+$/i.test(t)) return BigInt(t);
    if (/^\d+$/.test(t)) return BigInt(t);
    throw new Error('Enter a non-negative integer, decimal or 0x hex.');
  }

  function intToAll(value) {
    const v = BigInt(value);
    return { decimal: v.toString(), hex: '0x' + v.toString(16), fitsUint256: v <= MAX_UINT256, bytes32: v <= MAX_UINT256 ? '0x' + v.toString(16).padStart(64, '0') : null };
  }

  const enc = (s) => new TextEncoder().encode(s);
  const toHex = (bytes) => '0x' + Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');

  function textToHex(text) { return toHex(enc(String(text))); }

  function hexToText(hex) {
    const t = String(hex).trim();
    if (!/^0x([0-9a-fA-F]{2})*$/.test(t)) throw new Error('Enter hex such as 0x68656c6c6f (an even number of digits).');
    const bytes = new Uint8Array(t.length / 2 - 1);
    for (let i = 0; i < bytes.length; i++) bytes[i] = parseInt(t.slice(2 + i * 2, 4 + i * 2), 16);
    try { return new TextDecoder('utf-8', { fatal: true }).decode(bytes); }
    catch { throw new Error('These bytes are not valid UTF-8 text.'); }
  }

  /** EIP-55 mixed-case checksum. Input: any-case 0x + 40 hex. */
  function toChecksum(address, keccak) {
    const a = String(address).trim();
    if (!/^0x[0-9a-fA-F]{40}$/.test(a)) throw new Error('An address is 0x followed by 40 hex characters.');
    const lower = a.slice(2).toLowerCase();
    const hash = keccak(enc(lower)).slice(2);
    let out = '0x';
    for (let i = 0; i < 40; i++) out += parseInt(hash[i], 16) >= 8 ? lower[i].toUpperCase() : lower[i];
    return out;
  }

  /** "valid" (correct checksum), "none" (all lower or all upper: nothing to verify), "invalid" (mixed case, wrong). */
  function checksumStatus(address, keccak) {
    const a = String(address).trim();
    const proper = toChecksum(a, keccak);
    const body = a.slice(2);
    if (body === body.toLowerCase() || body === body.toUpperCase()) return { status: 'none', checksum: proper };
    return { status: a === proper ? 'valid' : 'invalid', checksum: proper };
  }

  /** First 4 bytes of keccak256("transfer(address,uint256)"). */
  function selector(signature, keccak) {
    const s = String(signature).trim();
    if (!/^[A-Za-z_$][\w$]*\(.*\)$/.test(s) || /\s/.test(s)) throw new Error('Use the canonical form without spaces, e.g. transfer(address,uint256).');
    return keccak(enc(s)).slice(0, 10);
  }

  return { UNITS, MAX_UINT256, parseUnits, formatUnits, convertEth, parseInteger, intToAll, textToHex, hexToText, toChecksum, checksumStatus, selector };
});
