// Endpoint en vivo del catálogo oficial completo de Warframes (Base y Prime)
// Fuente primaria DÍA 0: Public Export oficial directo de Digital Extremes (ExportWarframes ES/EN + ExportManifest)
// Enriquecido con reliquias oficiales al día (drops.warframestat.us) y drops base de WFCD.

import { fetchDeManifest, getDeTextureMap, cleanDeText } from './de-public-export.js';

const WFCD_FRAMES_URL = 'https://raw.githubusercontent.com/WFCD/warframe-items/master/data/json/Warframes.json';
const DROPS_RELICS_URL = 'https://drops.warframestat.us/data/relics.json';
const DROPS_MISSIONS_URL = 'https://drops.warframestat.us/data/missionRewards.json';
const CACHE_TTL_MS = 60 * 60 * 1000; // 1 hora

let cache = {
  payload: null,
  fetchedAt: 0,
};

function normalizeItemName(s = '') {
  return String(s).replace(/<[^>]+>/g, '').trim();
}

function extractActiveRelicIds(missionRewardsJson) {
  const active = new Set();
  if (!missionRewardsJson) return active;
  const txt = JSON.stringify(missionRewardsJson);
  for (const m of txt.matchAll(/\b(Lith|Meso|Neo|Axi|Requiem)\s+([A-Z]\d+)\s+Relic\b/g)) {
    active.add(`${m[1]} ${m[2]}`);
  }
  return active;
}

function rarityFromChance(ch) {
  if (ch >= 20) return 'Common';
  if (ch >= 8) return 'Uncommon';
  return 'Rare';
}

function buildRelicDropsByPart(relicsJson, activeRelicsSet) {
  const byPart = new Map();
  const list = Array.isArray(relicsJson?.relics) ? relicsJson.relics : [];
  for (const rel of list) {
    if (!rel || rel.state !== 'Intact') continue;
    const relId = `${rel.tier} ${rel.relicName}`;
    const isActive = activeRelicsSet.has(relId);
    for (const rw of (rel.rewards || [])) {
      if (!rw?.itemName) continue;
      const rawName = String(rw.itemName).trim();
      const ch = Number(rw.chance) || 0;
      const rar = rarityFromChance(ch);
      const entry = {
        id: relId,
        rar,
        ch: Math.round(ch * 100) / 100,
        av: isActive,
        l: `${relId} (${rar}${isActive ? '' : ' · Vaulted'})`,
        c: Math.round(ch * 100) / 100,
      };
      const addKey = (k) => {
        if (!byPart.has(k)) byPart.set(k, []);
        byPart.get(k).push(entry);
      };
      const low = rawName.toLowerCase();
      addKey(low);
      if (/ (neuroptics|chassis|systems) blueprint$/i.test(low)) {
        addKey(low.replace(/ blueprint$/i, ''));
      }
    }
  }
  for (const arr of byPart.values()) {
    // Primero reliquias activas hoy, luego mayor probabilidad
    arr.sort((a, b) => (Number(b.av) - Number(a.av)) || (b.ch - a.ch));
  }
  return byPart;
}

export async function getLiveWarframesPayload(force = false) {
  const now = Date.now();
  if (!force && cache.payload && (now - cache.fetchedAt) < CACHE_TTL_MS) {
    return cache.payload;
  }

  const headers = { 'User-Agent': 'warframe-utility/2.0 (official-warframes)', Accept: 'application/json' };
  const [deEnRes, deEsRes, texRes, wfcdRes, relRes, misRes] = await Promise.allSettled([
    fetchDeManifest('ExportWarframes', 'en', force),
    fetchDeManifest('ExportWarframes', 'es', force),
    getDeTextureMap(force),
    fetch(WFCD_FRAMES_URL, { headers, signal: AbortSignal.timeout(10000) }).then((r) => (r.ok ? r.json() : null)),
    fetch(DROPS_RELICS_URL, { headers, signal: AbortSignal.timeout(10000) }).then((r) => (r.ok ? r.json() : null)),
    fetch(DROPS_MISSIONS_URL, { headers, signal: AbortSignal.timeout(10000) }).then((r) => (r.ok ? r.json() : null)),
  ]);

  const deEn = deEnRes.status === 'fulfilled' ? (deEnRes.value?.ExportWarframes || []) : [];
  const deEs = deEsRes.status === 'fulfilled' ? (deEsRes.value?.ExportWarframes || []) : [];
  const texMap = texRes.status === 'fulfilled' ? texRes.value : new Map();
  const wfcdList = wfcdRes.status === 'fulfilled' && Array.isArray(wfcdRes.value) ? wfcdRes.value : [];
  const activeRelicsSet = misRes.status === 'fulfilled' && misRes.value ? extractActiveRelicIds(misRes.value) : new Set();
  const relicsByPart = relRes.status === 'fulfilled' && relRes.value ? buildRelicDropsByPart(relRes.value, activeRelicsSet) : new Map();

  if (!deEn.length && !wfcdList.length) {
    if (cache.payload) return { ...cache.payload, _cached: true };
    throw new Error('No se pudo descargar el catálogo oficial de Warframes');
  }

  const esByUnique = new Map(deEs.filter((w) => w?.uniqueName).map((w) => [w.uniqueName, w]));
  const wfcdByUnique = new Map(wfcdList.filter((w) => w?.uniqueName).map((w) => [w.uniqueName, w]));
  const wfcdByName = new Map(wfcdList.filter((w) => w?.name).map((w) => [w.name.toLowerCase().trim(), w]));

  const seenNames = new Set();
  const frames = [];

  // 1. Fuente primaria DÍA 0: Digital Extremes ExportWarframes (productCategory === 'Suits')
  for (const wEn of deEn) {
    if (!wEn || wEn.productCategory !== 'Suits' || !wEn.name) continue;
    const nameEn = normalizeItemName(wEn.name);
    if (!nameEn || /helminth|stalker/i.test(nameEn)) continue;
    const key = nameEn.toLowerCase();
    if (seenNames.has(key)) continue;
    seenNames.add(key);

    const wEs = esByUnique.get(wEn.uniqueName) || null;
    const wfcd = wfcdByUnique.get(wEn.uniqueName) || wfcdByName.get(key) || null;
    const nameEs = normalizeItemName(wEs?.name || nameEn);
    const isPrime = /\bPrime\b/i.test(nameEn);

    // Partes y drops: para Primes devolver reliquias clickeables con estado real activo/vaulted
    let parts = [];
    let hasAnyActiveRelic = false;
    if (isPrime) {
      const primePieces = ['Blueprint', 'Neuroptics', 'Chassis', 'Systems'];
      parts = primePieces.map((piece) => {
        const fullName = `${nameEn} ${piece}`;
        const liveRelics = relicsByPart.get(fullName.toLowerCase()) || relicsByPart.get(`${fullName.toLowerCase()} blueprint`) || [];
        const partActive = liveRelics.some((r) => r.av);
        if (partActive) hasAnyActiveRelic = true;
        return {
          name: fullName,
          vaulted: liveRelics.length > 0 ? (!partActive || undefined) : (wfcd?.vaulted || undefined),
          relics: liveRelics.slice(0, 6).map(({ id, rar, ch, av }) => ({ id, rar, ch, av })),
          drops: liveRelics.slice(0, 6).map(({ l, c }) => ({ l, c })),
        };
      });
    } else if (wfcd?.components?.length) {
      parts = wfcd.components
        .filter((c) => c && /blueprint|neuroptics|chassis|systems/i.test(c.name || ''))
        .map((c) => ({
          name: `${nameEn} ${c.name}`,
          drops: (c.drops || [])
            .filter((d) => d && d.location)
            .sort((a, b) => (Number(b.chance) || 0) - (Number(a.chance) || 0))
            .slice(0, 6)
            .map((d) => {
              const ch = Number(d.chance);
              return { l: String(d.location).trim(), c: Number.isFinite(ch) ? (ch > 1 ? Math.round(ch * 100) / 100 : Math.round(ch * 10000) / 100) : null };
            }),
        }));
    }

    const abilitiesSrc = (wEs?.abilities?.length ? wEs.abilities : wEn.abilities) || wfcd?.abilities || [];
    const abilities = abilitiesSrc.map((ab) => ({
      n: cleanDeText(ab.abilityName || ab.name || ''),
      d: cleanDeText(ab.description || ''),
    })).filter((ab) => ab.n);

    const imgUrl = wfcd?.imageName || texMap.get(wEn.uniqueName) || undefined;
    // Un Warframe Prime está Vaulted si ninguna de sus partes cae en una reliquia activa hoy
    const isVaulted = isPrime
      ? (activeRelicsSet.size > 0 ? !hasAnyActiveRelic : Boolean(wfcd?.vaulted))
      : false;
    const rawPassive = cleanDeText(wEs?.passiveDescription || wEn.passiveDescription || wfcd?.passiveDescription || '');
    const passive = rawPassive && !/\|[A-Z0-9_]+\|/.test(rawPassive) ? rawPassive : undefined;

    frames.push({
      name: nameEn,
      es: nameEs !== nameEn ? nameEs : undefined,
      img: imgUrl,
      prime: isPrime,
      vaulted: isVaulted || undefined,
      mr: wEn.masteryReq ?? wfcd?.masteryReq ?? 0,
      hp: wEn.health ?? wfcd?.health,
      sh: wEn.shield ?? wfcd?.shield,
      ar: wEn.armor ?? wfcd?.armor,
      en: wEn.power ?? wfcd?.power,
      spd: wEn.sprintSpeed ?? wfcd?.sprintSpeed,
      desc: cleanDeText(wEs?.description || wEn.description || wfcd?.description || '').slice(0, 260) || undefined,
      passive,
      abilities: abilities.length ? abilities : undefined,
      price: wfcd?.buildPrice || undefined,
      wiki: wfcd?.wikiaUrl || `https://wiki.warframe.com/w/${encodeURIComponent(nameEn.replace(/ /g, '_'))}`,
      rel: wfcd?.releaseDate || undefined,
      parts,
    });
  }

  // 2. Respaldo: incluir cualquier Warframe de WFCD que no estuviera por alguna razón en DE Suits
  for (const w of wfcdList) {
    if (!w?.name || (w.category && w.category !== 'Warframes') || (w.type && !/warframe/i.test(w.type))) continue;
    const key = w.name.toLowerCase().trim();
    if (seenNames.has(key) || /helminth/i.test(key)) continue;
    seenNames.add(key);
    frames.push({
      name: w.name,
      img: w.imageName || undefined,
      prime: /\bPrime\b/i.test(w.name),
      vaulted: w.vaulted || undefined,
      mr: w.masteryReq ?? 0,
      hp: w.health,
      sh: w.shield,
      ar: w.armor,
      en: w.power,
      spd: w.sprintSpeed,
      desc: cleanDeText(w.description || '').slice(0, 260) || undefined,
      wiki: w.wikiaUrl || undefined,
      rel: w.releaseDate || undefined,
      parts: [],
    });
  }

  frames.sort((a, b) => (a.es || a.name).localeCompare(b.es || b.name, 'es'));

  const payload = {
    meta: {
      live: true,
      source: 'Public Export Directo Digital Extremes (ES) + Drops Oficiales',
      updatedAt: new Date(now).toISOString(),
      totalCount: frames.length,
      primeCount: frames.filter((f) => f.prime).length,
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
      force ? 'no-cache, no-store' : 'public, max-age=60, s-maxage=600, stale-while-revalidate=3600'
    );
    return res.status(200).json(payload);
  } catch (e) {
    return res.status(502).json({ error: e.message });
  }
}
