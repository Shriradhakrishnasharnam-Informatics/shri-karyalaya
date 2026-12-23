/*
 * Shriradhakrishnasharnam Informatics — Shri Software Ecosystem
 * Copyright (C) 2026 B. R. Shriradhakrishnasharnam / Shriradhakrishnasharnam Informatics
 *
 * SPDX-License-Identifier: AGPL-3.0-or-later
 * See LICENSE for full AGPLv3 terms and NOTICE for trademark & commercial licensing.
 */

/* Pure-JS standards-compliant ZIP reader & writer (STORE + DEFLATE)
 * Powers .zip, .docx, .odt, .xlsx, .pptx, and .epub completely offline.
 */
window.ShriZip = (function () {
  'use strict';

  const encoder = new TextEncoder();
  const decoder = new TextDecoder('utf-8', { fatal: false });

  // Precompute CRC-32 table
  const crcTable = new Uint32Array(256);
  for (let i = 0; i < 256; i++) {
    let c = i;
    for (let j = 0; j < 8; j++) {
      c = (c & 1) ? (0xEDB88320 ^ (c >>> 1)) : (c >>> 1);
    }
    crcTable[i] = c >>> 0;
  }

  function crc32(bytes) {
    let crc = 0xFFFFFFFF;
    for (let i = 0; i < bytes.length; i++) {
      crc = crcTable[(crc ^ bytes[i]) & 0xFF] ^ (crc >>> 8);
    }
    return (crc ^ 0xFFFFFFFF) >>> 0;
  }

  function dosDateTime(date = new Date()) {
    const year = Math.max(1980, date.getFullYear());
    const dosTime = ((date.getHours() & 0x1F) << 11) | ((date.getMinutes() & 0x3F) << 5) | ((date.getSeconds() >> 1) & 0x1F);
    const dosDate = (((year - 1980) & 0x7F) << 9) | (((date.getMonth() + 1) & 0x0F) << 5) | (date.getDate() & 0x1F);
    return { dosTime, dosDate };
  }

  async function deflateRaw(bytes) {
    if (typeof CompressionStream !== 'undefined') {
      try {
        const cs = new CompressionStream('deflate-raw');
        const writer = cs.writable.getWriter();
        writer.write(bytes);
        writer.close();
        const res = await new Response(cs.readable).arrayBuffer();
        return new Uint8Array(res);
      } catch (_) {
        return null;
      }
    }
    return null;
  }

  async function inflateRaw(bytes) {
    if (typeof DecompressionStream !== 'undefined') {
      try {
        const ds = new DecompressionStream('deflate-raw');
        const writer = ds.writable.getWriter();
        writer.write(bytes);
        writer.close();
        const res = await new Response(ds.readable).arrayBuffer();
        return new Uint8Array(res);
      } catch (err) {
        // fallback to pure JS inflater below
      }
    }
    return inflateRawJS(bytes);
  }

  // RFC 1951 pure-JS fallback Inflate for browsers without DecompressionStream
  function inflateRawJS(input) {
    let pos = 0;
    let bitBuf = 0;
    let bitCnt = 0;
    const out = [];

    const needBits = (n) => {
      while (bitCnt < n) {
        if (pos >= input.length) return;
        bitBuf |= input[pos++] << bitCnt;
        bitCnt += 8;
      }
    };
    const readBits = (n) => {
      needBits(n);
      const val = bitBuf & ((1 << n) - 1);
      bitBuf >>>= n;
      bitCnt -= n;
      return val;
    };

    const buildTable = (lengths) => {
      let maxLen = 0;
      for (const l of lengths) if (l > maxLen) maxLen = l;
      const count = new Int32Array(maxLen + 1);
      for (const l of lengths) if (l) count[l]++;
      const nextCode = new Int32Array(maxLen + 1);
      let code = 0;
      for (let b = 1; b <= maxLen; b++) {
        code = (code + count[b - 1]) << 1;
        nextCode[b] = code;
      }
      const map = new Map();
      for (let sym = 0; sym < lengths.length; sym++) {
        const l = lengths[sym];
        if (l) {
          const c = nextCode[l]++;
          map.set((l << 16) | c, sym);
        }
      }
      return { map, maxLen };
    };

    const decodeSym = (tbl) => {
      let code = 0;
      for (let len = 1; len <= tbl.maxLen; len++) {
        code = (code << 1) | readBits(1);
        const sym = tbl.map.get((len << 16) | code);
        if (sym !== undefined) return sym;
      }
      throw new Error('Invalid Huffman code in deflate stream');
    };

    const LEN_BASE = [3,4,5,6,7,8,9,10,11,13,15,17,19,23,27,31,35,43,51,59,67,83,99,115,131,163,195,227,258];
    const LEN_EXTRA = [0,0,0,0,0,0,0,0,1,1,1,1,2,2,2,2,3,3,3,3,4,4,4,4,5,5,5,5,0];
    const DIST_BASE = [1,2,3,4,5,7,9,13,17,25,33,49,65,97,129,193,257,385,513,769,1025,1537,2049,3073,4097,6145,8193,12289,16385,24577];
    const DIST_EXTRA = [0,0,0,0,1,1,2,2,3,3,4,4,5,5,6,6,7,7,8,8,9,9,10,10,11,11,12,12,13,13];
    const CL_ORDER = [16,17,18,0,8,7,9,6,10,5,11,4,12,3,13,2,14,1,15];

    const fixedLitLen = new Array(288);
    for (let i = 0; i <= 143; i++) fixedLitLen[i] = 8;
    for (let i = 144; i <= 255; i++) fixedLitLen[i] = 9;
    for (let i = 256; i <= 279; i++) fixedLitLen[i] = 7;
    for (let i = 280; i <= 287; i++) fixedLitLen[i] = 8;
    const fixedLitTable = buildTable(fixedLitLen);
    const fixedDistTable = buildTable(new Array(32).fill(5));

    let bfinal = 0;
    while (!bfinal) {
      bfinal = readBits(1);
      const btype = readBits(2);
      if (btype === 0) {
        bitBuf = 0; bitCnt = 0;
        const len = input[pos] | (input[pos + 1] << 8);
        pos += 4;
        for (let i = 0; i < len; i++) out.push(input[pos++]);
      } else if (btype === 1 || btype === 2) {
        let litTbl = fixedLitTable;
        let distTbl = fixedDistTable;
        if (btype === 2) {
          const hlit = readBits(5) + 257;
          const hdist = readBits(5) + 1;
          const hclen = readBits(4) + 4;
          const clLens = new Array(19).fill(0);
          for (let i = 0; i < hclen; i++) clLens[CL_ORDER[i]] = readBits(3);
          const clTbl = buildTable(clLens);
          const allLens = [];
          while (allLens.length < hlit + hdist) {
            const s = decodeSym(clTbl);
            if (s < 16) allLens.push(s);
            else if (s === 16) {
              const rep = readBits(2) + 3;
              const prev = allLens[allLens.length - 1] || 0;
              for (let i = 0; i < rep; i++) allLens.push(prev);
            } else if (s === 17) {
              const rep = readBits(3) + 3;
              for (let i = 0; i < rep; i++) allLens.push(0);
            } else {
              const rep = readBits(7) + 11;
              for (let i = 0; i < rep; i++) allLens.push(0);
            }
          }
          litTbl = buildTable(allLens.slice(0, hlit));
          distTbl = buildTable(allLens.slice(hlit));
        }
        while (true) {
          const sym = decodeSym(litTbl);
          if (sym < 256) out.push(sym);
          else if (sym === 256) break;
          else {
            const lIdx = sym - 257;
            const length = LEN_BASE[lIdx] + (LEN_EXTRA[lIdx] ? readBits(LEN_EXTRA[lIdx]) : 0);
            const dSym = decodeSym(distTbl);
            const dist = DIST_BASE[dSym] + (DIST_EXTRA[dSym] ? readBits(DIST_EXTRA[dSym]) : 0);
            for (let i = 0; i < length; i++) out.push(out[out.length - dist]);
          }
        }
      } else {
        throw new Error('Invalid DEFLATE block type');
      }
    }
    return new Uint8Array(out);
  }

  function toBytes(data) {
    if (data instanceof Uint8Array) return data;
    if (data instanceof ArrayBuffer) return new Uint8Array(data);
    if (ArrayBuffer.isView(data)) return new Uint8Array(data.buffer, data.byteOffset, data.byteLength);
    return encoder.encode(String(data == null ? '' : data));
  }

  class ZipArchive {
    constructor() {
      this._entries = new Map();
    }

    file(name, data, opts = {}) {
      const normalized = String(name).replace(/^\/+/, '').replace(/\\/g, '/');
      if (data === undefined) {
        return this._entries.get(normalized) || null;
      }
      const bytes = toBytes(data);
      this._entries.set(normalized, {
        name: normalized,
        bytes,
        dir: !!opts.dir,
        store: opts.compression === 'STORE' || opts.store === true,
        date: opts.date || new Date(),
        size: bytes.length,
        compressedSize: bytes.length,
        _raw: null,
        _method: 0,
      });
      return this;
    }

    list() {
      return Array.from(this._entries.values()).map((e) => ({
        name: e.name,
        dir: e.dir || e.name.endsWith('/'),
        size: e.size,
        compressedSize: e.compressedSize,
        date: e.date,
      }));
    }

    has(name) {
      return this._entries.has(String(name).replace(/^\/+/, '').replace(/\\/g, '/'));
    }

    async getBytes(name) {
      const e = this._entries.get(String(name).replace(/^\/+/, '').replace(/\\/g, '/'));
      if (!e) return null;
      if (e.bytes) return e.bytes;
      if (e._raw) {
        e.bytes = e._method === 8 ? await inflateRaw(e._raw) : e._raw;
        e.size = e.bytes.length;
        return e.bytes;
      }
      return new Uint8Array(0);
    }

    async getText(name) {
      const b = await this.getBytes(name);
      return b === null ? null : decoder.decode(b);
    }

    async generate({ compression = 'DEFLATE' } = {}) {
      const localParts = [];
      const centralParts = [];
      let offset = 0;

      for (const entry of this._entries.values()) {
        const nameBytes = encoder.encode(entry.name);
        const rawBytes = entry.bytes || (await this.getBytes(entry.name)) || new Uint8Array(0);
        const crc = crc32(rawBytes);
        const { dosTime, dosDate } = dosDateTime(entry.date);

        let method = 0;
        let payload = rawBytes;
        const shouldDeflate = compression !== 'STORE' && !entry.store && !entry.dir && rawBytes.length > 0;
        if (shouldDeflate) {
          const def = await deflateRaw(rawBytes);
          if (def && def.length < rawBytes.length) {
            method = 8;
            payload = def;
          }
        }

        // Local file header (30 bytes + name)
        const lh = new Uint8Array(30 + nameBytes.length);
        const ldv = new DataView(lh.buffer);
        ldv.setUint32(0, 0x04034B50, true);
        ldv.setUint16(4, 20, true); // version needed
        ldv.setUint16(6, 0x0800, true); // UTF-8 flag
        ldv.setUint16(8, method, true);
        ldv.setUint16(10, dosTime, true);
        ldv.setUint16(12, dosDate, true);
        ldv.setUint32(14, crc, true);
        ldv.setUint32(18, payload.length, true);
        ldv.setUint32(22, rawBytes.length, true);
        ldv.setUint16(26, nameBytes.length, true);
        ldv.setUint16(28, 0, true);
        lh.set(nameBytes, 30);

        localParts.push(lh, payload);

        // Central directory header (46 bytes + name)
        const ch = new Uint8Array(46 + nameBytes.length);
        const cdv = new DataView(ch.buffer);
        cdv.setUint32(0, 0x02014B50, true);
        cdv.setUint16(4, 20, true);
        cdv.setUint16(6, 20, true);
        cdv.setUint16(8, 0x0800, true);
        cdv.setUint16(10, method, true);
        cdv.setUint16(12, dosTime, true);
        cdv.setUint16(14, dosDate, true);
        cdv.setUint32(16, crc, true);
        cdv.setUint32(20, payload.length, true);
        cdv.setUint32(24, rawBytes.length, true);
        cdv.setUint16(28, nameBytes.length, true);
        cdv.setUint16(30, 0, true);
        cdv.setUint16(32, 0, true);
        cdv.setUint16(34, 0, true);
        cdv.setUint16(36, 0, true);
        cdv.setUint32(38, entry.dir ? 0x10 : 0, true);
        cdv.setUint32(42, offset, true);
        ch.set(nameBytes, 46);
        centralParts.push(ch);

        offset += lh.length + payload.length;
      }

      const cdSize = centralParts.reduce((s, p) => s + p.length, 0);
      const eocd = new Uint8Array(22);
      const edv = new DataView(eocd.buffer);
      edv.setUint32(0, 0x06054B50, true);
      edv.setUint16(4, 0, true);
      edv.setUint16(6, 0, true);
      edv.setUint16(8, this._entries.size, true);
      edv.setUint16(10, this._entries.size, true);
      edv.setUint32(12, cdSize, true);
      edv.setUint32(16, offset, true);
      edv.setUint16(20, 0, true);

      return new Blob([...localParts, ...centralParts, eocd], { type: 'application/zip' });
    }
  }

  async function load(arrayBufferOrBytes) {
    const bytes = toBytes(arrayBufferOrBytes);
    const dv = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
    // Find EOCD signature searching backwards
    let eocdOffset = -1;
    const minSearch = Math.max(0, bytes.length - 65558);
    for (let i = bytes.length - 22; i >= minSearch; i--) {
      if (dv.getUint32(i, true) === 0x06054B50) {
        eocdOffset = i;
        break;
      }
    }
    if (eocdOffset === -1) throw new Error('Invalid or corrupted ZIP archive (EOCD not found)');

    const totalEntries = dv.getUint16(eocdOffset + 10, true);
    let cdOffset = dv.getUint32(eocdOffset + 16, true);
    const archive = new ZipArchive();

    for (let i = 0; i < totalEntries; i++) {
      if (cdOffset + 46 > bytes.length || dv.getUint32(cdOffset, true) !== 0x02014B50) break;
      const method = dv.getUint16(cdOffset + 10, true);
      const dosTime = dv.getUint16(cdOffset + 12, true);
      const dosDate = dv.getUint16(cdOffset + 14, true);
      const compSize = dv.getUint32(cdOffset + 20, true);
      const uncompSize = dv.getUint32(cdOffset + 24, true);
      const nameLen = dv.getUint16(cdOffset + 28, true);
      const extraLen = dv.getUint16(cdOffset + 30, true);
      const commentLen = dv.getUint16(cdOffset + 32, true);
      const localOffset = dv.getUint32(cdOffset + 42, true);

      const nameBytes = bytes.subarray(cdOffset + 46, cdOffset + 46 + nameLen);
      const name = decoder.decode(nameBytes).replace(/\\/g, '/');
      cdOffset += 46 + nameLen + extraLen + commentLen;

      const year = ((dosDate >> 9) & 0x7F) + 1980;
      const month = ((dosDate >> 5) & 0x0F) - 1;
      const day = dosDate & 0x1F;
      const hour = (dosTime >> 11) & 0x1F;
      const min = (dosTime >> 5) & 0x3F;
      const sec = (dosTime & 0x1F) * 2;
      const date = new Date(year, Math.max(0, month), Math.max(1, day), hour, min, sec);

      if (localOffset + 30 <= bytes.length && dv.getUint32(localOffset, true) === 0x04034B50) {
        const lhNameLen = dv.getUint16(localOffset + 26, true);
        const lhExtraLen = dv.getUint16(localOffset + 28, true);
        const dataStart = localOffset + 30 + lhNameLen + lhExtraLen;
        const raw = bytes.subarray(dataStart, dataStart + compSize);
        archive._entries.set(name, {
          name,
          dir: name.endsWith('/'),
          bytes: null,
          _raw: raw,
          _method: method,
          size: uncompSize,
          compressedSize: compSize,
          date,
        });
      }
    }
    return archive;
  }

  return { ZipArchive, load, create: () => new ZipArchive(), crc32, inflateRaw, deflateRaw };
})();
