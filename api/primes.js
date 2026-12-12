// Endpoint en vivo de Sets Prime, Reliquias y Catálogo de Armas/Warframes nuevos (DÍA 0)
// Combina directamente:
//   - Public Export Oficial de Digital Extremes (ExportWarframes, ExportWeapons, ExportManifest)
//   - warframe.market v2 (/v2/items con nombres ES/EN, ducados, slugs e iconos)
//   - drops.warframestat.us (relics.json con las reliquias oficiales al día)
// Garantiza que lanzamientos nuevos (ej. Kullervo Prime, Rauta Prime, Vitrica Prime y futuros)
// aparezcan el MISMO DÍA del parche en Prime, Builds, Rivens y Búsqueda Global.

import {
  fetchDeManifest,
  getDeTextureMap,
  getWfmItemsCatalog,
  toMarketSlug,
  cleanDeText,
} from './de-public-export.js';

const DROPS_RELICS_URL = 'https://drops.warframestat.us/data/relics.json';
const DROPS_MISSIONS_URL = 'https://drops.warframestat.us/data/missionRewards.json';
const WFM_ASSETS_BASE = 'https://warframe.market/static/assets/';
const CACHE_TTL_MS = 60 * 60 * 1000; // 1 hora

let cache = {
  payload: null,
  fetchedAt: 0,
};

function mapWeaponCat(productCategory = '') {
  if (productCategory === 'LongGuns') return 'Primary';
  if (productCategory === 'Pistols') return 'Secondary';
  if (productCategory === 'Melee') return 'Melee';
  return null;
}

function dispositionPips(omega) {
  const d = Number(omega);
  if (!Number.isFinite(d) || d <= 0) return 3;
  if (d >= 1.31) return 5;
  if (d >= 1.11) return 4;
  if (d >= 0.90) return 3;
  if (d >= 0.70) return 2;
  return 1;
}

function rarityFromChance(ch) {
  if (ch >= 20) return 'Common';
  if (ch >= 8) return 'Uncommon';
  return 'Rare';
}

export async function getLivePrimesPayload(force = false) {
  const now = Date.now();
  if (!force && cache.payload && (now - cache.fetchedAt) < CACHE_TTL_MS) {
    return cache.payload;
  }

  const headers = { 'User-Agent': 'warframe-utility/2.0 (official-primes)', Accept: 'application/json' };
  const [wfmRes, relRes, misRes, wfEnRes, wfEsRes, wpEnRes, wpEsRes, texRes] = await Promise.allSettled([
    getWfmItemsCatalog(force),
    fetch(DROPS_RELICS_URL, { headers, signal: AbortSignal.timeout(12000) }).then((r) => (r.ok ? r.json() : null)),
    fetch(DROPS_MISSIONS_URL, { headers, signal: AbortSignal.timeout(12000) }).then((r) => (r.ok ? r.json() : null)),
    fetchDeManifest('ExportWarframes', 'en', force),
    fetchDeManifest('ExportWarframes', 'es', force),
    fetchDeManifest('ExportWeapons', 'en', force),
    fetchDeManifest('ExportWeapons', 'es', force),
    getDeTextureMap(force),
  ]);

  const wfm = wfmRes.status === 'fulfilled' ? wfmRes.value : null;
  const relicsRaw = relRes.status === 'fulfilled' && relRes.value ? (relRes.value.relics || []) : [];
  const activeRelicsSet = new Set();
  if (misRes.status === 'fulfilled' && misRes.value) {
    const txt = JSON.stringify(misRes.value);
    for (const m of txt.matchAll(/\b(Lith|Meso|Neo|Axi|Requiem)\s+([A-Z]\d+)\s+Relic\b/g)) {
      activeRelicsSet.add(`${m[1]} ${m[2]}`);
    }
  }
  const wfEn = wfEnRes.status === 'fulfilled' ? (wfEnRes.value?.ExportWarframes || []) : [];
  const wfEs = wfEsRes.status === 'fulfilled' ? (wfEsRes.value?.ExportWarframes || []) : [];
  const wpEn = wpEnRes.status === 'fulfilled' ? (wpEnRes.value?.ExportWeapons || []) : [];
  const wpEs = wpEsRes.status === 'fulfilled' ? (wpEsRes.value?.ExportWeapons || []) : [];
  const texMap = texRes.status === 'fulfilled' ? texRes.value : new Map();

  if (!wfm?.list?.length) {
    if (cache.payload) return { ...cache.payload, _cached: true };
    throw new Error('No se pudo cargar el catálogo en vivo de warframe.market');
  }

  // 1. Indexar reliquias Intact oficiales (distinguiendo activas hoy vs vaulted)
  const relicsByPartName = new Map();
  const liveRelics = {};
  for (const rel of relicsRaw) {
    if (!rel || rel.state !== 'Intact') continue;
    const relId = `${rel.tier} ${rel.relicName}`;
    const isActive = activeRelicsSet.size > 0 ? activeRelicsSet.has(relId) : true;
    const rewards = [];
    for (const rw of (rel.rewards || [])) {
      if (!rw?.itemName) continue;
      const itemName = String(rw.itemName).trim();
      const ch = Number(rw.chance) || 0;
      const rar = rarityFromChance(ch);
      const slug = toMarketSlug(itemName);
      const wfmPart = wfm.bySlug.get(slug) || wfm.bySlug.get(slug.replace(/_blueprint$/, '')) || null;
      rewards.push([itemName, rar, Math.round(ch * 100) / 100, wfmPart?.slug || null]);

      const entry = { id: relId, rar, ch: Math.round(ch * 100) / 100, av: isActive };
      const low = itemName.toLowerCase();
      if (!relicsByPartName.has(low)) relicsByPartName.set(low, []);
      relicsByPartName.get(low).push(entry);
      if (/ (neuroptics|chassis|systems|harness|wings) blueprint$/i.test(low)) {
        const noBp = low.replace(/ blueprint$/i, '');
        if (!relicsByPartName.has(noBp)) relicsByPartName.set(noBp, []);
        relicsByPartName.get(noBp).push(entry);
      }
    }
    liveRelics[relId] = { t: rel.tier, av: isActive, r: rewards, loc: [] };
  }
  for (const arr of relicsByPartName.values()) {
    arr.sort((a, b) => (Number(b.av) - Number(a.av)) || (b.ch - a.ch));
  }

  // 2. Construir todos los Sets Prime desde warframe.market v2 (incluye Kullervo Prime, Rauta Prime, Vitrica Prime, etc.)
  const primeSetsWfm = wfm.list.filter((it) => {
    const tags = it.tags || [];
    return tags.includes('prime') && tags.includes('set') && it.slug.endsWith('_prime_set');
  });

  const partsByPrefix = new Map();
  for (const it of wfm.list) {
    const tags = it.tags || [];
    if (!tags.includes('prime') || tags.includes('set')) continue;
    const idx = it.slug.indexOf('_prime_');
    if (idx < 0) continue;
    const prefix = it.slug.slice(0, idx + 6); // ej. "kullervo_prime"
    if (!partsByPrefix.has(prefix)) partsByPrefix.set(prefix, []);
    partsByPrefix.get(prefix).push(it);
  }

  const deByNameEn = new Map();
  for (const w of wfEn) {
    if (w?.name && w.productCategory === 'Suits') deByNameEn.set(cleanDeText(w.name).toLowerCase(), w);
  }
  for (const w of wpEn) {
    if (w?.name) deByNameEn.set(cleanDeText(w.name).toLowerCase(), w);
  }

  const primes = [];
  const marketExtras = {};
  const i18nExtras = {};

  for (const s of primeSetsWfm) {
    const enSetName = s.i18n?.en?.name || s.slug;
    const baseName = enSetName.replace(/\s+Set$/i, '').trim();
    const esSetName = s.i18n?.es?.name || enSetName;
    const prefix = s.slug.replace(/_set$/, '');
    const tags = s.tags || [];

    const type = tags.includes('warframe') ? 'warframe'
      : tags.includes('sentinel') ? 'sentinel'
      : tags.includes('archwing') ? 'archwing'
      : 'weapon';
    const wtype = tags.includes('primary') ? 'Primary'
      : tags.includes('secondary') ? 'Secondary'
      : tags.includes('melee') ? 'Melee'
      : tags.includes('warframe') ? 'Warframe'
      : tags.includes('sentinel') ? 'Sentinel'
      : tags.includes('archwing') ? 'Archwing'
      : 'Weapon';

    if (s.i18n?.en?.icon) {
      marketExtras[s.slug] = { n: enSetName, i: s.i18n.en.icon };
    }
    if (esSetName && esSetName !== enSetName) {
      i18nExtras['slug:' + s.slug] = esSetName;
    }

    const rawParts = partsByPrefix.get(prefix) || [];
    const parts = rawParts.map((p) => {
      const pNameEn = p.i18n?.en?.name || p.slug;
      const pNameEs = p.i18n?.es?.name || pNameEn;
      if (p.i18n?.en?.icon) {
        marketExtras[p.slug] = { n: pNameEn, i: p.i18n.en.icon };
      }
      if (pNameEs && pNameEs !== pNameEn) {
        i18nExtras['slug:' + p.slug] = pNameEs;
        i18nExtras['name:' + pNameEn.toLowerCase()] = pNameEs;
      }
      const relList = (relicsByPartName.get(pNameEn.toLowerCase()) || []).slice(0, 6);
      const partHasActive = relList.some((r) => r.av);
      return {
        name: pNameEn,
        slug: p.slug,
        d: p.ducats || 0,
        relics: relList,
        vaulted: !partHasActive ? true : undefined,
      };
    });

    const deMatch = deByNameEn.get(baseName.toLowerCase()) || null;
    const imgUrl = s.i18n?.en?.icon
      ? (WFM_ASSETS_BASE + s.i18n.en.icon)
      : (deMatch?.uniqueName ? texMap.get(deMatch.uniqueName) : undefined);

    const anyRelicAvail = parts.some((p) => p.relics && p.relics.some((r) => r.av));
    const totalDucats = s.ducats || parts.reduce((acc, p) => acc + (p.d || 0), 0);

    primes.push({
      set: baseName,
      slug: s.slug,
      type,
      wtype,
      img: imgUrl,
      vaulted: !anyRelicAvail,
      d: totalDucats,
      parts,
    });
  }

  // 3. Extraer catálogo en vivo de Warframes y Armas directo de DE (para Builds dinámicas, Rivens, Búsqueda Global)
  const wfEsByUnique = new Map(wfEs.filter((x) => x?.uniqueName).map((x) => [x.uniqueName, x]));
  const wpEsByUnique = new Map(wpEs.filter((x) => x?.uniqueName).map((x) => [x.uniqueName, x]));

  const catalogExtras = {};
  for (const w of wfEn) {
    if (!w?.name || w.productCategory !== 'Suits') continue;
    const nameEn = cleanDeText(w.name);
    if (!nameEn || /helminth|stalker/i.test(nameEn)) continue;
    const wEs = wfEsByUnique.get(w.uniqueName);
    const nameEs = cleanDeText(wEs?.name || nameEn);
    if (nameEs && nameEs !== nameEn) i18nExtras['name:' + nameEn.toLowerCase()] = nameEs;
    catalogExtras[nameEn] = {
      img: texMap.get(w.uniqueName) || undefined,
      cat: 'Warframes',
      type: 'Warframe',
      mr: w.masteryReq ?? 0,
      prime: /\bPrime\b/i.test(nameEn) || undefined,
      hp: w.health,
      sh: w.shield,
      ar: w.armor,
      en: w.power,
      spd: w.sprintSpeed,
      wiki: `https://wiki.warframe.com/w/${encodeURIComponent(nameEn.replace(/ /g, '_'))}`,
    };
  }

  for (const w of wpEn) {
    if (!w?.name) continue;
    const cat = mapWeaponCat(w.productCategory);
    if (!cat) continue;
    const nameEn = cleanDeText(w.name);
    if (!nameEn || /\[|PH/i.test(nameEn)) continue;
    const wEs = wpEsByUnique.get(w.uniqueName);
    const nameEs = cleanDeText(wEs?.name || nameEn);
    if (nameEs && nameEs !== nameEn) i18nExtras['name:' + nameEn.toLowerCase()] = nameEs;
    catalogExtras[nameEn] = {
      img: texMap.get(w.uniqueName) || undefined,
      cat,
      type: w.slot === 5 ? 'Melee' : (w.productCategory === 'LongGuns' && /shotgun/i.test(w.uniqueName || '') ? 'Shotgun' : cat),
      mr: w.masteryReq ?? 0,
      dmg: w.totalDamage ? Math.round(w.totalDamage * 10) / 10 : undefined,
      cc: w.criticalChance,
      cm: w.criticalMultiplier,
      sc: w.procChance,
      fr: w.fireRate,
      dis: dispositionPips(w.omegaAttenuation),
      wiki: `https://wiki.warframe.com/w/${encodeURIComponent(nameEn.replace(/ /g, '_'))}`,
    };
  }

  const payload = {
    meta: {
      live: true,
      source: 'Public Export Directo DE + warframe.market v2 + drops.warframestat.us',
      updatedAt: new Date(now).toISOString(),
      primeCount: primes.length,
      catalogCount: Object.keys(catalogExtras).length,
    },
    primes,
    relics: liveRelics,
    marketExtras,
    i18nExtras,
    catalogExtras,
  };

  cache = { payload, fetchedAt: now };
  return payload;
}

export default async function handler(req, res) {
  try {
    const force = req.query?.refresh === '1' || req.query?.refresh === 'true';
    const payload = await getLivePrimesPayload(force);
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
