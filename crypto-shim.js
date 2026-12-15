import { Buffer } from "buffer";

const toU8 = d =>
  typeof d === "string" ? new TextEncoder().encode(d)
  : d instanceof Uint8Array ? d
  : ArrayBuffer.isView(d) ? new Uint8Array(d.buffer, d.byteOffset, d.byteLength)
  : new Uint8Array(d);

const ror = (x, n) => (x >>> n) | (x << (32 - n));

function pad(bytes) {
  const l = bytes.length;
  const n = ((l + 9 + 63) >> 6) << 6;
  const buf = new Uint8Array(n);
  buf.set(bytes);
  buf[l] = 0x80;
  const dv = new DataView(buf.buffer);
  dv.setUint32(n - 4, (l * 8) >>> 0);
  dv.setUint32(n - 8, Math.floor(l / 0x20000000));
  return { dv, n };
}

function sha1(bytes) {
  const h = [0x67452301, 0xefcdab89, 0x98badcfe, 0x10325476, 0xc3d2e1f0];
  const { dv, n } = pad(bytes);
  const w = new Uint32Array(80);
  for (let o = 0; o < n; o += 64) {
    for (let i = 0; i < 16; i++) w[i] = dv.getUint32(o + i * 4);
    for (let i = 16; i < 80; i++) {
      const x = w[i - 3] ^ w[i - 8] ^ w[i - 14] ^ w[i - 16];
      w[i] = (x << 1) | (x >>> 31);
    }
    let a = h[0], b = h[1], c = h[2], d = h[3], e = h[4];
    for (let i = 0; i < 80; i++) {
      let f, k;
      if (i < 20) { f = (b & c) | (~b & d); k = 0x5a827999; }
      else if (i < 40) { f = b ^ c ^ d; k = 0x6ed9eba1; }
      else if (i < 60) { f = (b & c) | (b & d) | (c & d); k = 0x8f1bbcdc; }
      else { f = b ^ c ^ d; k = 0xca62c1d6; }
      const t = (((a << 5) | (a >>> 27)) + f + e + k + w[i]) >>> 0;
      e = d; d = c; c = (b << 30) | (b >>> 2); b = a; a = t;
    }
    h[0] = (h[0] + a) >>> 0; h[1] = (h[1] + b) >>> 0; h[2] = (h[2] + c) >>> 0;
    h[3] = (h[3] + d) >>> 0; h[4] = (h[4] + e) >>> 0;
  }
  const out = new Uint8Array(20);
  const o = new DataView(out.buffer);
  h.forEach((v, i) => o.setUint32(i * 4, v));
  return out;
}

const K = [], H0 = [];
(function () {
  let c = 2, i = 0;
  while (i < 64) {
    let p = true;
    for (let d = 2; d * d <= c; d++) if (c % d === 0) { p = false; break; }
    if (p) {
      if (i < 8) H0[i] = (Math.pow(c, 0.5) * 4294967296) | 0;
      K[i++] = (Math.pow(c, 1 / 3) * 4294967296) | 0;
    }
    c++;
  }
})();

function sha256(bytes) {
  const h = H0.slice();
  const { dv, n } = pad(bytes);
  const w = new Uint32Array(64);
  for (let o = 0; o < n; o += 64) {
    for (let i = 0; i < 16; i++) w[i] = dv.getUint32(o + i * 4);
    for (let i = 16; i < 64; i++) {
      const a = w[i - 15], b = w[i - 2];
      const s0 = ror(a, 7) ^ ror(a, 18) ^ (a >>> 3);
      const s1 = ror(b, 17) ^ ror(b, 19) ^ (b >>> 10);
      w[i] = (w[i - 16] + s0 + w[i - 7] + s1) | 0;
    }
    let [a, b, c, d, e, f, g, hh] = h;
    for (let i = 0; i < 64; i++) {
      const S1 = ror(e, 6) ^ ror(e, 11) ^ ror(e, 25);
      const ch = (e & f) ^ (~e & g);
      const t1 = (hh + S1 + ch + K[i] + w[i]) | 0;
      const S0 = ror(a, 2) ^ ror(a, 13) ^ ror(a, 22);
      const maj = (a & b) ^ (a & c) ^ (b & c);
      const t2 = (S0 + maj) | 0;
      hh = g; g = f; f = e; e = (d + t1) | 0; d = c; c = b; b = a; a = (t1 + t2) | 0;
    }
    [a, b, c, d, e, f, g, hh].forEach((v, i) => { h[i] = (h[i] + v) | 0; });
  }
  const out = new Uint8Array(32);
  const o = new DataView(out.buffer);
  h.forEach((v, i) => o.setInt32(i * 4, v));
  return out;
}

class Hash {
  constructor(alg) { this.alg = String(alg).toLowerCase().replace("-", ""); this.chunks = []; }
  update(d) { this.chunks.push(toU8(d)); return this; }
  digest(enc) {
    let len = 0;
    this.chunks.forEach(c => { len += c.length; });
    const all = new Uint8Array(len);
    let p = 0;
    this.chunks.forEach(c => { all.set(c, p); p += c.length; });
    let out;
    if (this.alg === "sha1") out = sha1(all);
    else if (this.alg === "sha256") out = sha256(all);
    else throw new Error("Hash not supported: " + this.alg);
    const b = Buffer.from(out);
    return enc ? b.toString(enc) : b;
  }
}

export function createHash(alg) { return new Hash(alg); }

export function randomBytes(n) {
  const u = new Uint8Array(n);
  for (let o = 0; o < n; o += 65536) crypto.getRandomValues(u.subarray(o, Math.min(o + 65536, n)));
  return Buffer.from(u);
}

export function randomFillSync(buf) {
  crypto.getRandomValues(buf);
  return buf;
}

export default { createHash, randomBytes, randomFillSync };
