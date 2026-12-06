// Endpoint en vivo del catálogo oficial completo de Warframes (Base y Prime)
// Sincronizado desde el Public Export oficial (WFCD / WarframeStat ES)

const FRAMES_ES_URL = 'https://api.warframestat.us/warframes?language=es';
const FRAMES_EN_URL = 'https://raw.githubusercontent.com/WFCD/warframe-items/master/data/json/Warframes.json';
const CACHE_TTL_MS = 60 * 60 * 1000; // 1 hora

let cache = {
  payload: null,
  fetchedAt: 0,
};

function isRealWarframe(w) {
  if (!w || !w.name) return false;
  if (w.category && w.category !== 'Warframes') return false;
  if (w.type && !/warframe/i.test(w.type)) return false;
  if (/helminth/i.test(w.name)) return false;
  return true;
}

export async function getLiveWarframesPayload(force = false) {
  const now = Date.now();
  if (!force && cache.payload && (now - cache.fetchedAt) < CACHE_TTL_MS) {
    return cache.payload;
  }

  const headers = { 'User-Agent': 'warframe-utility/1.0 (official-warframes)', Accept: 'application/json' };
  const [resEs, resEn] = await Promise.allSettled([
    fetch(FRAMES_ES_URL, { headers, signal: AbortSignal.timeout(10000) }),
    fetch(FRAMES_EN_URL, { headers, signal: AbortSignal.timeout(10000) }),
  ]);

  let esList = null;
  let enList = null;
  if (resEs.status === 'fulfilled' && resEs.value.ok) {
    try { esList = await resEs.value.json(); } catch {}
  }
  if (resEn.status === 'fulfilled' && resEn.value.ok) {
    try { enList = await resEn.value.json(); } catch {}
  }

  // Usar la lista más completa como base (api.warframestat.us suele adelantarse con los Warframes más nuevos)
  const esFiltered = Array.isArray(esList) ? esList.filter(isRealWarframe) : [];
  const enFiltered = Array.isArray(enList) ? enList.filter(isRealWarframe) : [];
  if (!esFiltered.length && !enFiltered.length) {
    if (cache.payload) return { ...cache.payload, _cached: true };
    throw new Error('No se pudo descargar el catálogo oficial de Warframes');
  }

  const enByUnique = new Map(enFiltered.map((w) => [w.uniqueName, w]));
  const esByUnique = new Map(esFiltered.map((w) => [w.uniqueName, w]));
  const allUnique = new Set([...enByUnique.keys(), ...esByUnique.keys()]);

  const seenNames = new Set();
  const frames = [];

  for (const uq of allUnique) {
    const wEn = enByUnique.get(uq);
    const wEs = esByUnique.get(uq);
    const base = wEn || wEs;
    if (!base || !base.name) continue;

    const nameEn = wEn?.name || wEs.name;
    const nameEs = wEs?.name || nameEn;
    const key = nameEn.toLowerCase().trim();
    if (seenNames.has(key)) continue;
    seenNames.add(key);

    const isPrime = /\bPrime\b/i.test(nameEn);
    const compSource = (wEs?.components?.length ? wEs.components : base.components) || [];
    const rawComps = compSource.filter((c) =>
      c && /blueprint|neuroptics|chassis|systems|plano|neur|chasis|sistemas/i.test(c.name || '')
    );

    const parts = rawComps.map((c) => {
      const drops = (c.drops || [])
        .filter((d) => d && d.location)
        .sort((a, b) => (Number(b.chance) || 0) - (Number(a.chance) || 0))
        .slice(0, 6)
        .map((d) => {
          const ch = Number(d.chance);
          return {
            l: String(d.location).trim(),
            c: Number.isFinite(ch) ? (ch > 1 ? Math.round(ch * 100) / 100 : Math.round(ch * 10000) / 100) : null,
          };
        });
      return {
        name: `${nameEn} ${c.name}`,
        vaulted: isPrime && base.vaulted ? true : undefined,
        drops,
      };
    });

    const abilities = (wEs?.abilities || wEn?.abilities || []).map((ab) => ({
      n: ab.name,
      d: ab.description,
    }));

    frames.push({
      name: nameEn,
      es: nameEs !== nameEn ? nameEs : undefined,
      img: base.imageName || undefined,
      prime: isPrime,
      vaulted: isPrime && base.vaulted ? true : undefined,
      mr: base.masteryReq ?? 0,
      hp: base.health,
      sh: base.shield,
      ar: base.armor,
      en: base.power,
      spd: base.sprintSpeed,
      desc: (wEs?.description || wEn?.description || '').slice(0, 260) || undefined,
      passive: wEs?.passiveDescription || wEn?.passiveDescription || undefined,
      abilities: abilities.length ? abilities : undefined,
      price: base.buildPrice || undefined,
      wiki: base.wikiaUrl || undefined,
      rel: base.releaseDate || undefined,
      parts,
    });
  }

  frames.sort((a, b) => (a.es || a.name).localeCompare(b.es || b.name, 'es'));

  const payload = {
    meta: {
      live: true,
      source: 'WFCD / Warframe Public Export Oficial (ES)',
      updatedAt: new Date(now).toISOString(),
      totalCount: frames.length,
      primeCount: frames.filter((f) => f.prime).length,
      baseCount: frames.filter((f) => !f.prime).length,
    },
    frames,
  };

  cache = { payload, fetchedAt: now };
  return payload;
}

export default async function handler(req, res) {
  try {
    const force = req.query?.refresh === '1' || req.query?.refresh === 'true';
    const payload = await getLiveWarframesPayload(force);
    res.setHeader('Content-Type', 'application/json; charset=utf-8');
    res.setHeader(
      'Cache-Control',
      force ? 'no-cache, no-store' : 'public, max-age=300, s-maxage=3600, stale-while-revalidate=86400'
    );
    return res.status(200).json(payload);
  } catch (e) {
    return res.status(502).json({ error: e.message });
  }
}
