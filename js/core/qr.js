/*
 * Shriradhakrishnasharnam Informatics — Shri Software Ecosystem
 * Copyright (C) 2026 B. R. Shriradhakrishnasharnam / Shriradhakrishnasharnam Informatics
 *
 * SPDX-License-Identifier: AGPL-3.0-or-later
 * See LICENSE for full AGPLv3 terms and NOTICE for trademark & commercial licensing.
 */

/* Pure-JS Offline ISO/IEC 18004 QR Code Generator (Byte Mode, UTF-8 / Devanagari ready, EC Level M) */
window.ShriQR = (function () {
  'use strict';

  // GF(256) exp/log tables with primitive polynomial 0x11D
  const EXP = new Uint8Array(512);
  const LOG = new Uint8Array(256);
  let x = 1;
  for (let i = 0; i < 255; i++) {
    EXP[i] = x;
    LOG[x] = i;
    x <<= 1;
    if (x & 0x100) x ^= 0x11D;
  }
  for (let i = 255; i < 512; i++) EXP[i] = EXP[i - 255];

  const gfMul = (a, b) => (a && b ? EXP[LOG[a] + LOG[b]] : 0);

  function rsGenerator(degree) {
    let poly = [1];
    for (let i = 0; i < degree; i++) {
      const next = new Array(poly.length + 1).fill(0);
      const factor = EXP[i];
      for (let j = 0; j < poly.length; j++) {
        next[j] ^= poly[j];
        next[j + 1] ^= gfMul(poly[j], factor);
      }
      poly = next;
    }
    return poly;
  }

  function rsRemainder(data, ecLen) {
    const gen = rsGenerator(ecLen);
    const res = new Uint8Array(data.length + ecLen);
    res.set(data, 0);
    for (let i = 0; i < data.length; i++) {
      const coef = res[i];
      if (coef !== 0) {
        for (let j = 0; j < gen.length; j++) {
          res[i + j] ^= gfMul(gen[j], coef);
        }
      }
    }
    return res.subarray(data.length);
  }

  // Versions 1..10, EC Level M: [totalDataCodewords, ecPerBlock, numBlocks, alignCenters]
  const VERSIONS = {
    1:  { data: 16,  ec: 10, blocks: 1, align: [] },
    2:  { data: 28,  ec: 16, blocks: 1, align: [6, 18] },
    3:  { data: 44,  ec: 26, blocks: 1, align: [6, 22] },
    4:  { data: 64,  ec: 18, blocks: 2, align: [6, 26] },
    5:  { data: 86,  ec: 24, blocks: 2, align: [6, 30] },
    6:  { data: 108, ec: 16, blocks: 4, align: [6, 34] },
    7:  { data: 124, ec: 18, blocks: 4, align: [6, 22, 38] },
    8:  { data: 154, ec: 22, blocks: 4, align: [6, 24, 42] },
    9:  { data: 182, ec: 22, blocks: 5, align: [6, 26, 46] },
    10: { data: 216, ec: 26, blocks: 5, align: [6, 28, 50] },
  };

  // Accurate per-block split tables for Level M v1..10
  const BLOCK_GROUPS = {
    1:  [[1, 16]],
    2:  [[1, 28]],
    3:  [[1, 44]],
    4:  [[2, 32]],
    5:  [[2, 43]],
    6:  [[4, 27]],
    7:  [[4, 31]],
    8:  [[2, 38], [2, 39]],
    9:  [[3, 36], [2, 37]],
    10: [[4, 43], [1, 44]],
  };

  const FORMAT_M = [
    0x5412, 0x5125, 0x5E7C, 0x5B4B, 0x45F9, 0x40CE, 0x4F97, 0x4AA0,
  ];
  const VERSION_INFO = {
    7: 0x07C94, 8: 0x085BC, 9: 0x09A99, 10: 0x0A4D3,
  };

  function encodeData(text) {
    const raw = new TextEncoder().encode(text);
    let version = 0;
    for (let v = 1; v <= 10; v++) {
      const lenBits = v <= 9 ? 8 : 16;
      const capBytes = Math.floor((VERSIONS[v].data * 8 - 4 - lenBits) / 8);
      if (raw.length <= capBytes) {
        version = v;
        break;
      }
    }
    if (!version) throw new Error('Text too long for offline QR (max ~212 UTF-8 bytes)');
    const info = VERSIONS[version];
    const bits = [];
    const pushBits = (val, len) => {
      for (let i = len - 1; i >= 0; i--) bits.push((val >>> i) & 1);
    };
    pushBits(0b0100, 4); // Byte mode
    pushBits(raw.length, version <= 9 ? 8 : 16);
    for (const b of raw) pushBits(b, 8);
    const totalBits = info.data * 8;
    const term = Math.min(4, totalBits - bits.length);
    for (let i = 0; i < term; i++) bits.push(0);
    while (bits.length % 8 !== 0) bits.push(0);
    const bytes = [];
    for (let i = 0; i < bits.length; i += 8) {
      let b = 0;
      for (let j = 0; j < 8; j++) b = (b << 1) | bits[i + j];
      bytes.push(b);
    }
    let pad = 0xEC;
    while (bytes.length < info.data) {
      bytes.push(pad);
      pad = pad === 0xEC ? 0x11 : 0xEC;
    }

    // Split into blocks & compute Reed-Solomon EC
    const groups = BLOCK_GROUPS[version];
    const dataBlocks = [];
    const ecBlocks = [];
    let ptr = 0;
    for (const [count, size] of groups) {
      for (let i = 0; i < count; i++) {
        const blk = Uint8Array.from(bytes.slice(ptr, ptr + size));
        ptr += size;
        dataBlocks.push(blk);
        ecBlocks.push(rsRemainder(blk, info.ec));
      }
    }
    const maxData = Math.max(...dataBlocks.map((b) => b.length));
    const interleaved = [];
    for (let i = 0; i < maxData; i++) {
      for (const b of dataBlocks) if (i < b.length) interleaved.push(b[i]);
    }
    for (let i = 0; i < info.ec; i++) {
      for (const e of ecBlocks) interleaved.push(e[i]);
    }
    return { version, codewords: interleaved };
  }

  function buildMatrix(text) {
    const { version, codewords } = encodeData(text);
    const size = version * 4 + 17;
    const modules = Array.from({ length: size }, () => new Int8Array(size)); // 0=unset, 1=dark, -1=light
    const reserved = Array.from({ length: size }, () => new Uint8Array(size));

    const setMod = (r, c, dark, isRes = true) => {
      if (r < 0 || c < 0 || r >= size || c >= size) return;
      modules[r][c] = dark ? 1 : -1;
      if (isRes) reserved[r][c] = 1;
    };

    const drawFinder = (r0, c0) => {
      for (let dr = -1; dr <= 7; dr++) {
        for (let dc = -1; dc <= 7; dc++) {
          const r = r0 + dr;
          const c = c0 + dc;
          if (r < 0 || c < 0 || r >= size || c >= size) continue;
          const inBox = dr >= 0 && dr <= 6 && dc >= 0 && dc <= 6;
          const dark = inBox && (
            dr === 0 || dr === 6 || dc === 0 || dc === 6 ||
            (dr >= 2 && dr <= 4 && dc >= 2 && dc <= 4)
          );
          setMod(r, c, dark, true);
        }
      }
    };

    drawFinder(0, 0);
    drawFinder(0, size - 7);
    drawFinder(size - 7, 0);

    // Alignment patterns
    const aligns = VERSIONS[version].align;
    for (const r of aligns) {
      for (const c of aligns) {
        if ((r === 6 && c === 6) || (r === 6 && c === size - 7) || (r === size - 7 && c === 6)) continue;
        for (let dr = -2; dr <= 2; dr++) {
          for (let dc = -2; dc <= 2; dc++) {
            const dark = Math.max(Math.abs(dr), Math.abs(dc)) !== 1;
            setMod(r + dr, c + dc, dark, true);
          }
        }
      }
    }

    // Timing patterns
    for (let i = 8; i < size - 8; i++) {
      if (!reserved[6][i]) setMod(6, i, i % 2 === 0, true);
      if (!reserved[i][6]) setMod(i, 6, i % 2 === 0, true);
    }

    // Dark module
    setMod(size - 8, 8, true, true);

    // Reserve format info areas
    for (let i = 0; i < 9; i++) {
      reserved[8][i] = 1;
      reserved[i][8] = 1;
    }
    for (let i = 0; i < 8; i++) {
      reserved[8][size - 1 - i] = 1;
      reserved[size - 1 - i][8] = 1;
    }
    // Version info
    if (version >= 7 && VERSION_INFO[version]) {
      const vi = VERSION_INFO[version];
      for (let i = 0; i < 18; i++) {
        const bit = ((vi >>> i) & 1) === 1;
        const a = Math.floor(i / 3);
        const b = size - 11 + (i % 3);
        setMod(a, b, bit, true);
        setMod(b, a, bit, true);
      }
    }

    // Place data bits in zig-zag
    const dataBits = [];
    for (const cw of codewords) {
      for (let i = 7; i >= 0; i--) dataBits.push((cw >>> i) & 1);
    }
    let bitIdx = 0;
    let upward = true;
    for (let col = size - 1; col > 0; col -= 2) {
      if (col === 6) col--;
      for (let step = 0; step < size; step++) {
        const row = upward ? size - 1 - step : step;
        for (let off = 0; off < 2; off++) {
          const c = col - off;
          if (!reserved[row][c]) {
            const bit = bitIdx < dataBits.length ? dataBits[bitIdx++] : 0;
            modules[row][c] = bit ? 1 : -1;
          }
        }
      }
      upward = !upward;
    }

    // Mask evaluation
    const maskFn = (mask, r, c) => {
      switch (mask) {
        case 0: return (r + c) % 2 === 0;
        case 1: return r % 2 === 0;
        case 2: return c % 3 === 0;
        case 3: return (r + c) % 3 === 0;
        case 4: return (Math.floor(r / 2) + Math.floor(c / 3)) % 2 === 0;
        case 5: return ((r * c) % 2) + ((r * c) % 3) === 0;
        case 6: return (((r * c) % 2) + ((r * c) % 3)) % 2 === 0;
        case 7: return (((r + c) % 2) + ((r * c) % 3)) % 2 === 0;
      }
    };

    const applyMaskAndFormat = (mask) => {
      const m = modules.map((row) => Int8Array.from(row));
      for (let r = 0; r < size; r++) {
        for (let c = 0; c < size; c++) {
          if (!reserved[r][c] && maskFn(mask, r, c)) {
            m[r][c] = m[r][c] === 1 ? -1 : 1;
          }
        }
      }
      const fmt = FORMAT_M[mask];
      for (let i = 0; i <= 5; i++) m[8][i] = ((fmt >>> i) & 1) ? 1 : -1;
      m[8][7] = ((fmt >>> 6) & 1) ? 1 : -1;
      m[8][8] = ((fmt >>> 7) & 1) ? 1 : -1;
      m[7][8] = ((fmt >>> 8) & 1) ? 1 : -1;
      for (let i = 9; i < 15; i++) m[14 - i][8] = ((fmt >>> i) & 1) ? 1 : -1;
      for (let i = 0; i < 8; i++) m[size - 1 - i][8] = ((fmt >>> i) & 1) ? 1 : -1;
      for (let i = 8; i < 15; i++) m[8][size - 15 + i] = ((fmt >>> i) & 1) ? 1 : -1;
      return m;
    };

    const penalty = (m) => {
      let score = 0;
      // Run lengths
      for (let r = 0; r < size; r++) {
        let run = 1;
        for (let c = 1; c < size; c++) {
          if (m[r][c] === m[r][c - 1]) run++;
          else { if (run >= 5) score += 3 + (run - 5); run = 1; }
        }
        if (run >= 5) score += 3 + (run - 5);
      }
      for (let c = 0; c < size; c++) {
        let run = 1;
        for (let r = 1; r < size; r++) {
          if (m[r][c] === m[r - 1][c]) run++;
          else { if (run >= 5) score += 3 + (run - 5); run = 1; }
        }
        if (run >= 5) score += 3 + (run - 5);
      }
      // 2x2 blocks
      for (let r = 0; r < size - 1; r++) {
        for (let c = 0; c < size - 1; c++) {
          const v = m[r][c];
          if (v === m[r][c + 1] && v === m[r + 1][c] && v === m[r + 1][c + 1]) score += 3;
        }
      }
      return score;
    };

    let best = null;
    let bestScore = Infinity;
    for (let mask = 0; mask < 8; mask++) {
      const m = applyMaskAndFormat(mask);
      const s = penalty(m);
      if (s < bestScore) {
        bestScore = s;
        best = m;
      }
    }
    return best;
  }

  function toSVG(text, { size = 256, fg = '#1C1917', bg = '#FFFFFF', quiet = 4 } = {}) {
    const matrix = buildMatrix(text);
    const n = matrix.length;
    const total = n + quiet * 2;
    let paths = '';
    for (let r = 0; r < n; r++) {
      for (let c = 0; c < n; c++) {
        if (matrix[r][c] === 1) {
          paths += `M${c + quiet},${r + quiet}h1v1h-1z`;
        }
      }
    }
    return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${total} ${total}" width="${size}" height="${size}" shape-rendering="crispEdges"><rect width="${total}" height="${total}" fill="${bg}"/><path d="${paths}" fill="${fg}"/></svg>`;
  }

  function toPNGBlob(text, opts = {}) {
    const size = opts.size || 512;
    const svg = toSVG(text, { ...opts, size });
    return new Promise((resolve, reject) => {
      const img = new Image();
      const blob = new Blob([svg], { type: 'image/svg+xml;charset=utf-8' });
      const url = URL.createObjectURL(blob);
      img.onload = () => {
        const canvas = document.createElement('canvas');
        canvas.width = size;
        canvas.height = size;
        const ctx = canvas.getContext('2d');
        ctx.drawImage(img, 0, 0, size, size);
        URL.revokeObjectURL(url);
        canvas.toBlob((png) => (png ? resolve(png) : reject(new Error('PNG export failed'))), 'image/png');
      };
      img.onerror = () => {
        URL.revokeObjectURL(url);
        reject(new Error('QR render failed'));
      };
      img.src = url;
    });
  }

  return { buildMatrix, toSVG, toPNGBlob };
})();
