// Lector directo y sin dependencias del Public Export OFICIAL de Digital Extremes
// Fuente primaria día 0:
//   - https://origin.warframe.com/PublicExport/index_es.txt.lzma (y index_en.txt.lzma)
//   - https://content.warframe.com/PublicExport/Manifest/<archivo>
//   - https://api.warframe.market/v2/items (Language: es)
// Esto garantiza que Warframes, Primes, Armas, Arcanos, Mods y Recursos nuevos aparezcan
// el MISMO DÍA que Digital Extremes publica un parche, sin esperar a WFCD ni browse.wf.

const ORIGIN_BASE = 'https://origin.warframe.com/PublicExport/';
const CONTENT_MANIFEST_BASE = 'https://content.warframe.com/PublicExport/Manifest/';
export const DE_PUBLIC_EXPORT_IMG_BASE = 'https://content.warframe.com/PublicExport';
const WFM_ITEMS_URL = 'https://api.warframe.market/v2/items';

const CACHE_TTL_MS = 60 * 60 * 1000; // 1 hora
const UA = 'warframe-utility/2.0 (de-public-export)';

const indexCache = new Map();     // lang -> { map, fetchedAt }
const manifestCache = new Map();  // key -> { data, fetchedAt }
let wfmItemsCache = { data: null, fetchedAt: 0 };

// ============================================================================
// 1. DESCOMPRESOR LZMA1 PURO EN JAVASCRIPT (estándar 7-Zip SDK, cero dependencias)
// ============================================================================
function decompressLzmaAlone(buf) {
  const bytes = buf instanceof Uint8Array ? buf : new Uint8Array(buf);
  if (bytes.length < 18) throw new Error('LZMA demasiado corto');

  let prop = bytes[0];
  if (prop >= 9 * 5 * 5) throw new Error('Propiedades LZMA inválidas');
  const lc = prop % 9;
  prop = (prop / 9) | 0;
  const lp = prop % 5;
  const pb = (prop / 5) | 0;

  let dictSize = (bytes[1] | (bytes[2] << 8) | (bytes[3] << 16) | (bytes[4] << 24)) >>> 0;
  if (dictSize < 4096) dictSize = 4096;

  // Tamaño descomprimido (64-bit little-endian; los índices de DE miden < 4 KB)
  let outSize = 0;
  let mult = 1;
  for (let i = 0; i < 8; i++) {
    outSize += bytes[5 + i] * mult;
    mult *= 256;
  }
  const hasKnownSize = bytes[12] !== 0xff;
  if (hasKnownSize && outSize > 16 * 1024 * 1024) throw new Error('Tamaño LZMA excede límite');

  // Range decoder
  let pos = 13;
  let range = 0xffffffff;
  let code = 0;
  for (let i = 0; i < 5; i++) {
    code = ((code * 256) + (pos < bytes.length ? bytes[pos++] : 0)) >>> 0;
  }

  function normalize() {
    if ((range >>> 0) < 0x01000000) {
      range = (range * 256) >>> 0;
      code = ((code * 256) + (pos < bytes.length ? bytes[pos++] : 0)) >>> 0;
    }
  }

  function decodeBit(probs, idx) {
    const prob = probs[idx];
    const bound = ((range >>> 11) * prob) >>> 0;
    if ((code >>> 0) < (bound >>> 0)) {
      range = bound;
      probs[idx] = prob + ((2048 - prob) >>> 5);
      normalize();
      return 0;
    }
    range = (range - bound) >>> 0;
    code = (code - bound) >>> 0;
    probs[idx] = prob - (prob >>> 5);
    normalize();
    return 1;
  }

  function decodeDirectBits(numBits) {
    let result = 0;
    for (let i = numBits; i > 0; i--) {
      range = (range >>> 1) >>> 0;
      const t = ((code - range) >>> 31) ^ 1; // 1 if code >= range else 0
      if (t) code = (code - range) >>> 0;
      result = (result << 1) | t;
      normalize();
    }
    return result >>> 0;
  }

  function decodeBitTree(probs, offset, numBits) {
    let m = 1;
    for (let i = numBits; i > 0; i--) {
      m = (m << 1) | decodeBit(probs, offset + m);
    }
    return m - (1 << numBits);
  }

  function decodeReverseBitTree(probs, offset, numBits) {
    let m = 1;
    let symbol = 0;
    for (let i = 0; i < numBits; i++) {
      const bit = decodeBit(probs, offset + m);
      m = (m << 1) | bit;
      symbol |= bit << i;
    }
    return symbol;
  }

  function makeProbs(n) {
    const a = new Uint16Array(n);
    a.fill(1024);
    return a;
  }

  function createLenDecoder() {
    return {
      choice: makeProbs(2),
      low: makeProbs(16 * 8),
      mid: makeProbs(16 * 8),
      high: makeProbs(256),
    };
  }

  function decodeLen(ld, posState) {
    if (decodeBit(ld.choice, 0) === 0) {
      return decodeBitTree(ld.low, posState << 3, 3);
    }
    if (decodeBit(ld.choice, 1) === 0) {
      return 8 + decodeBitTree(ld.mid, posState << 3, 3);
    }
    return 16 + decodeBitTree(ld.high, 0, 8);
  }

  const isMatch = makeProbs(12 << 4);
  const isRep = makeProbs(12);
  const isRepG0 = makeProbs(12);
  const isRepG1 = makeProbs(12);
  const isRepG2 = makeProbs(12);
  const isRep0Long = makeProbs(12 << 4);
  const posSlot = makeProbs(4 << 6);
  const specPos = makeProbs(115);
  const align = makeProbs(16);
  const lenDec = createLenDecoder();
  const repLenDec = createLenDecoder();
  const litProbs = makeProbs(0x300 << (lc + lp));

  const out = hasKnownSize ? new Uint8Array(outSize) : [];
  let outPos = 0;
  let state = 0;
  let rep0 = 0;
  let rep1 = 0;
  let rep2 = 0;
  let rep3 = 0;
  const posStateMask = (1 << pb) - 1;
  const lpMask = (1 << lp) - 1;

  function getByteBack(dist) {
    const idx = outPos - dist - 1;
    if (idx < 0) return 0;
    return out[idx];
  }

  function putByte(b) {
    if (hasKnownSize) {
      out[outPos++] = b & 0xff;
    } else {
      out.push(b & 0xff);
      outPos++;
    }
  }

  while (!hasKnownSize || outPos < outSize) {
    const posState = outPos & posStateMask;
    if (decodeBit(isMatch, (state << 4) + posState) === 0) {
      const prevByte = outPos > 0 ? getByteBack(0) : 0;
      const litState = ((outPos & lpMask) << lc) + (prevByte >>> (8 - lc));
      const litOff = litState * 0x300;
      let symbol = 1;
      if (state >= 7) {
        let matchByte = getByteBack(rep0);
        do {
          const matchBit = (matchByte >>> 7) & 1;
          matchByte = (matchByte << 1) & 0xff;
          const bit = decodeBit(litProbs, litOff + ((1 + matchBit) << 8) + symbol);
          symbol = (symbol << 1) | bit;
          if (matchBit !== bit) break;
        } while (symbol < 0x100);
      }
      while (symbol < 0x100) {
        symbol = (symbol << 1) | decodeBit(litProbs, litOff + symbol);
      }
      putByte(symbol & 0xff);
      state = state < 4 ? 0 : state < 10 ? state - 3 : state - 6;
    } else {
      let len;
      if (decodeBit(isRep, state) === 1) {
        if (decodeBit(isRepG0, state) === 0) {
          if (decodeBit(isRep0Long, (state << 4) + posState) === 0) {
            state = state < 7 ? 9 : 11;
            putByte(getByteBack(rep0));
            continue;
          }
        } else {
          let dist;
          if (decodeBit(isRepG1, state) === 0) {
            dist = rep1;
          } else {
            if (decodeBit(isRepG2, state) === 0) {
              dist = rep2;
            } else {
              dist = rep3;
              rep3 = rep2;
            }
            rep2 = rep1;
          }
          rep1 = rep0;
          rep0 = dist;
        }
        len = 2 + decodeLen(repLenDec, posState);
        state = state < 7 ? 8 : 11;
      } else {
        rep3 = rep2;
        rep2 = rep1;
        rep1 = rep0;
        len = 2 + decodeLen(lenDec, posState);
        state = state < 7 ? 7 : 10;
        const lenToPos = len < 6 ? len - 2 : 3;
        const slot = decodeBitTree(posSlot, lenToPos << 6, 6);
        if (slot >= 4) {
          const numDirectBits = (slot >>> 1) - 1;
          let dist = (2 | (slot & 1)) << numDirectBits;
          if (slot < 14) {
            dist += decodeReverseBitTree(specPos, dist - slot, numDirectBits);
          } else {
            dist += decodeDirectBits(numDirectBits - 4) << 4;
            dist += decodeReverseBitTree(align, 0, 4);
          }
          rep0 = dist >>> 0;
        } else {
          rep0 = slot;
        }
        if (rep0 === 0xffffffff) break;
      }

      for (let i = 0; i < len && (!hasKnownSize || outPos < outSize); i++) {
        putByte(getByteBack(rep0));
      }
    }
  }

  return hasKnownSize ? out : Uint8Array.from(out);
}

// ============================================================================
// 2. DESCARGA Y PARSEO DE ÍNDICES Y MANIFIESTOS OFICIALES DE DIGITAL EXTREMES
// ============================================================================
function parseDeJson(rawText) {
  // Algunos strings de DE Public Export incluyen saltos de línea literales sin escapar
  const cleaned = String(rawText || '').replace(/\r\n|\r|\n/g, ' ');
  return JSON.parse(cleaned);
}

export async function getDePublicExportIndex(lang = 'es', force = false) {
  const now = Date.now();
  const cached = indexCache.get(lang);
  if (!force && cached && (now - cached.fetchedAt) < CACHE_TTL_MS) {
    return cached.map;
  }

  const res = await fetch(`${ORIGIN_BASE}index_${lang}.txt.lzma`, {
    headers: { 'User-Agent': UA },
    signal: AbortSignal.timeout(12000),
  });
  if (!res.ok) throw new Error(`DE PublicExport index_${lang} -> ${res.status}`);
  const raw = new Uint8Array(await res.arrayBuffer());
  const text = new TextDecoder('utf-8').decode(decompressLzmaAlone(raw));

  const map = {};
  for (const line of text.split(/\r?\n/)) {
    const trimmed = line.trim();
    if (!trimmed) continue;
    const baseName = trimmed.split('!')[0]; // ej. ExportWarframes_es.json
    map[baseName] = trimmed;
  }

  indexCache.set(lang, { map, fetchedAt: now });
  return map;
}

export async function fetchDeManifest(manifestBaseName, lang = 'es', force = false) {
  const cacheKey = `${lang}:${manifestBaseName}`;
  const now = Date.now();
  const cached = manifestCache.get(cacheKey);
  if (!force && cached && (now - cached.fetchedAt) < CACHE_TTL_MS) {
    return cached.data;
  }

  const idx = await getDePublicExportIndex(lang, force);
  const fileKey = manifestBaseName.includes('.json')
    ? manifestBaseName
    : `${manifestBaseName}_${lang}.json`;
  const hashedFile = idx[fileKey] || idx[manifestBaseName];
  if (!hashedFile) {
    throw new Error(`Manifiesto no encontrado en índice DE: ${fileKey}`);
  }

  const res = await fetch(CONTENT_MANIFEST_BASE + hashedFile, {
    headers: { 'User-Agent': UA },
    signal: AbortSignal.timeout(15000),
  });
  if (!res.ok) throw new Error(`DE Manifest ${fileKey} -> ${res.status}`);
  const data = parseDeJson(await res.text());
  manifestCache.set(cacheKey, { data, fetchedAt: now });
  return data;
}

export async function getDeTextureMap(force = false) {
  const cacheKey = 'manifest:textures';
  const now = Date.now();
  const cached = manifestCache.get(cacheKey);
  if (!force && cached && (now - cached.fetchedAt) < CACHE_TTL_MS) {
    return cached.data;
  }

  const raw = await fetchDeManifest('ExportManifest.json', 'en', force);
  const map = new Map();
  for (const entry of (raw?.Manifest || [])) {
    if (entry?.uniqueName && entry?.textureLocation) {
      map.set(entry.uniqueName, DE_PUBLIC_EXPORT_IMG_BASE + entry.textureLocation);
    }
  }
  manifestCache.set(cacheKey, { data: map, fetchedAt: now });
  return map;
}

export async function getWfmItemsCatalog(force = false) {
  const now = Date.now();
  if (!force && wfmItemsCache.data && (now - wfmItemsCache.fetchedAt) < CACHE_TTL_MS) {
    return wfmItemsCache.data;
  }

  const res = await fetch(WFM_ITEMS_URL, {
    headers: { 'User-Agent': UA, Language: 'es', Platform: 'pc', Accept: 'application/json' },
    signal: AbortSignal.timeout(12000),
  });
  if (!res.ok) throw new Error(`warframe.market v2 items -> ${res.status}`);
  const j = await res.json();
  const list = Array.isArray(j?.data) ? j.data : [];

  const bySlug = new Map();
  const byGameRef = new Map();
  const byNameEn = new Map();

  for (const it of list) {
    if (!it?.slug) continue;
    bySlug.set(it.slug, it);
    if (it.gameRef) byGameRef.set(it.gameRef, it);
    const enName = it.i18n?.en?.name;
    if (enName) byNameEn.set(enName.toLowerCase().trim(), it);
  }

  const result = { list, bySlug, byGameRef, byNameEn };
  wfmItemsCache = { data: result, fetchedAt: now };
  return result;
}

// ============================================================================
// 3. HELPERS COMUNES DE NORMALIZACIÓN (POLARIDAD, RAREZA, SLUG, LIMPIEZA)
// ============================================================================
export const DE_POLARITY_MAP = {
  AP_ATTACK: 'madurai',
  AP_DEFENSE: 'vazarin',
  AP_TACTIC: 'naramon',
  AP_POWER: 'zenurik',
  AP_WARD: 'unairu',
  AP_PRECEPT: 'penjaga',
  AP_UMBRA: 'umbra',
  AP_UNIVERSAL: 'universal',
  AP_ANY: 'universal',
};

export const DE_RARITY_MAP = {
  COMMON: 'Common',
  UNCOMMON: 'Uncommon',
  RARE: 'Rare',
  LEGENDARY: 'Legendary',
};

export function toMarketSlug(name = '') {
  return String(name)
    .toLowerCase()
    .replace(/&/g, 'and')
    .replace(/['’]/g, '')
    .replace(/[^a-z0-9]+/g, '_')
    .replace(/^_|_$/g, '');
}

export function cleanDeText(str = '') {
  return String(str || '')
    .replace(/<DT_[A-Z0-9_]+>/g, '')
    .replace(/<[^>]+>/g, '')
    .replace(/\\r\\n|\\n|\r\n|\n+/g, ' · ')
    .replace(/\s+/g, ' ')
    .trim();
}
