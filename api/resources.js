// Endpoint en vivo del catálogo oficial completo de Recursos de Warframe
// Fuente primaria DÍA 0: Public Export oficial directo de Digital Extremes (ExportResources ES/EN + ExportManifest)
// Enriquecido con tablas de drops oficiales de WFCD (Resources.json).

import { fetchDeManifest, getDeTextureMap } from './de-public-export.js';

const WFCD_RESOURCES_URL = 'https://raw.githubusercontent.com/WFCD/warframe-items/master/data/json/Resources.json';
const CACHE_TTL_MS = 60 * 60 * 1000; // 1 hora

let cache = {
  payload: null,
  fetchedAt: 0,
};

function cleanText(s = '') {
  return String(s || '')
    .replace(/<[^>]+>/g, '')
    .replace(/\r/g, '')
    .trim();
}

function splitDescAndLocation(rawDesc = '') {
  const txt = cleanText(rawDesc);
  if (!txt) return { desc: '', location: '' };
  const locMatch = txt.match(/(?:^|\n|\s{2,})(?:Ubicaci[oó]n|Location)\s*:\s*([^\n]+)/i);
  const location = locMatch ? locMatch[1].trim() : '';
  const desc = locMatch
    ? txt.replace(locMatch[0], '').replace(/\n{2,}/g, '\n').trim()
    : txt;
  return { desc, location };
}

function detectRegion(uniqueName, name, descEs, locationEs, drops) {
  const u = String(uniqueName || '').toLowerCase();
  const hay = `${name || ''} ${locationEs || ''} ${descEs || ''} ${(drops || []).slice(0, 6).map((d) => d.location || '').join(' ')}`.toLowerCase();

  if (u.includes('/duviri/') || /\bduviri\b|orowyrm|cripta|undercroft|kullervo|pathos|tasoma|kovnik|aggr|silphsela|saggen|lamentus|connla|dracroot|eevani|yao shrub|rune marrow|nacreous|maw fang/.test(hay)) {
    return 'duviri';
  }
  if (u.includes('/1999') || /1999|h[oö]llvania|scaldra|techrot|efervon|hex\b/.test(hay)) {
    return 'hollvania';
  }
  if (u.includes('/entratilab/') || /albrecht|sanctum|anatomica|murmur|murmullo|cavia|voca\b|estela|\bstela\b|necracoil|obols|óbolo/.test(hay)) {
    return 'sanctum';
  }
  if (u.includes('/zariman/') || /zariman|chrysalith|voidplume|pluma del vac[ií]o|voidgel|thrax plasm|lanthorn|linterna entrati/.test(hay)) {
    return 'zariman';
  }
  if (u.includes('/railjack/') || u.includes('/empyrean/') || /railjack|pr[oó]xima|skirmish|escaramuza|asterite|isos\b|gallos|titanium|cubic diodes|carbides|pustrels|copernics|corrupted holokey/.test(hay)) {
    return 'railjack';
  }
  if (/cetus|eidolon|llanuras|plains|fortuna|orb vallis|valle del orbe|valle orbe|deimos|cambion|necralisk|isoplast|toroid|debt-bond|bono de deuda|scintillant|centelleante|thaumica|namalon|bapholite|travoride|pyrol|auron|coprun|ferros|nyth|sentirum|crimzian|azurite|veridos|marquise|star amarast|zodian|thyst|hesperon|trapezium|embolos|heciphron|dagonic|tiametrite|necrathene/.test(hay)) {
    return 'openworld';
  }
  return 'origin';
}

function isMissionDrop(loc = '') {
  return /\//.test(loc) || /\b(bounty|contrato|rotation|rotaci[oó]n|cache|alijo|stage|etapa|survival|defense|interception|excavation|disruption|exterminate|capture|mobile defense|spy|sabotage|alchemy|cascade|flood|armageddon|skirmish|circuit|duviri|endless|granum|nightmare|void|fissure|arbitration|assassination|conclave|sanctuary|sortie|archon|netracell|descendia)\b/i.test(loc);
}

function scoreResourceForDedup(r) {
  let s = 0;
  if (r.description) s += 50;
  if (r.imageName) s += 30;
  if (Array.isArray(r.drops) && r.drops.length) s += 40 + Math.min(r.drops.length, 30);
  if (r.wikiaUrl) s += 15;
  return s;
}

export async function getLiveResourcesPayload(force = false) {
  const now = Date.now();
  if (!force && cache.payload && (now - cache.fetchedAt) < CACHE_TTL_MS) {
    return cache.payload;
  }

  const headers = { 'User-Agent': 'warframe-utility/2.0 (official-resources)', Accept: 'application/json' };
  const [deEnRes, deEsRes, texRes, wfcdRes] = await Promise.allSettled([
    fetchDeManifest('ExportResources', 'en', force),
    fetchDeManifest('ExportResources', 'es', force),
    getDeTextureMap(force),
    fetch(WFCD_RESOURCES_URL, { headers, signal: AbortSignal.timeout(10000) }).then((r) => (r.ok ? r.json() : null)),
  ]);

  const deEnList = deEnRes.status === 'fulfilled' ? (deEnRes.value?.ExportResources || []) : [];
  const deEsList = deEsRes.status === 'fulfilled' ? (deEsRes.value?.ExportResources || []) : [];
  const texMap = texRes.status === 'fulfilled' ? texRes.value : new Map();
  const wfcdList = wfcdRes.status === 'fulfilled' && Array.isArray(wfcdRes.value) ? wfcdRes.value : [];

  if (!deEnList.length && !wfcdList.length) {
    if (cache.payload) return { ...cache.payload, _cached: true };
    throw new Error('No se pudo descargar el catálogo oficial de recursos');
  }

  const deEsByUnique = new Map(deEsList.filter((r) => r?.uniqueName).map((r) => [r.uniqueName, r]));

  // Deduplicar WFCD Resources (trae drops oficiales + tipo Gem/Plant/Resource)
  const wfcdByUnique = new Map();
  const wfcdByName = new Map();
  for (const r of wfcdList) {
    if (!r?.name) continue;
    const hasDesc = Boolean(cleanText(r.description));
    const hasDrops = Array.isArray(r.drops) && r.drops.length > 0;
    if (!hasDesc && !hasDrops) continue;
    if (/^(entratifragment|entratilabdogtag|genericdojocolorpigment|hexsyndicatedogtag|plantitem|zarimandogtag)$/i.test(r.name)) continue;
    if (r.uniqueName) wfcdByUnique.set(r.uniqueName, r);
    const key = r.name.toLowerCase().trim();
    const prev = wfcdByName.get(key);
    if (!prev || scoreResourceForDedup(r) > scoreResourceForDedup(prev)) {
      wfcdByName.set(key, r);
    }
  }

  const resources = [];
  const seenNames = new Set();

  const pushResource = ({ uniqueName, nameEn, nameEs, type, img, rawDescEs, rawDescEn, rawDrops, wiki, tradable }) => {
    const key = nameEn.toLowerCase().trim();
    if (!nameEn || seenNames.has(key)) return;
    seenNames.add(key);

    const parsedEs = splitDescAndLocation(rawDescEs || '');
    const parsedEn = splitDescAndLocation(rawDescEn || '');
    const desc = parsedEs.desc || parsedEn.desc || '';
    const location = parsedEs.location || parsedEn.location || '';
    const region = detectRegion(uniqueName, nameEn, desc, location, rawDrops || []);

    const sortedDrops = (rawDrops || []).filter((d) => d && d.location).slice().sort((a, b) => (Number(b.chance) || 0) - (Number(a.chance) || 0));
    const seenMission = new Set();
    const seenEnemy = new Set();
    const missions = [];
    const enemies = [];

    for (const d of sortedDrops) {
      const loc = String(d.location).trim();
      const chRaw = Number(d.chance);
      const ch = Number.isFinite(chRaw)
        ? (chRaw > 1 ? Math.round(chRaw * 100) / 100 : Math.round(chRaw * 10000) / 100)
        : null;
      const entry = { w: loc, c: ch, r: d.rarity || undefined };
      if (isMissionDrop(loc)) {
        if (!seenMission.has(loc) && missions.length < 12) {
          seenMission.add(loc);
          missions.push({ t: /\bbounty\b/i.test(loc) ? 'B' : 'M', ...entry });
        }
      } else if (!seenEnemy.has(loc) && enemies.length < 12) {
        seenEnemy.add(loc);
        enemies.push({ t: 'E', ...entry });
      }
    }

    resources.push({
      name: nameEn,
      es: nameEs && nameEs !== nameEn ? nameEs : undefined,
      type: type || 'Resource',
      region,
      img: img || undefined,
      desc: desc || undefined,
      location: location || undefined,
      missions,
      enemies,
      wiki: wiki || `https://wiki.warframe.com/w/${encodeURIComponent(nameEn.replace(/ /g, '_'))}`,
      tradable: tradable === true ? true : undefined,
    });
  };

  // 1. Primero incluir todos los recursos curados de WFCD enriquecidos con español directo de DE
  for (const r of wfcdByName.values()) {
    const deEs = r.uniqueName ? deEsByUnique.get(r.uniqueName) : null;
    pushResource({
      uniqueName: r.uniqueName,
      nameEn: r.name,
      nameEs: deEs?.name || r.name,
      type: r.type || 'Resource',
      img: r.imageName || (r.uniqueName ? texMap.get(r.uniqueName) : undefined),
      rawDescEs: deEs?.description || '',
      rawDescEn: r.description || '',
      rawDrops: r.drops || [],
      wiki: r.wikiaUrl,
      tradable: r.tradable,
    });
  }

  // 2. Sumar cualquier recurso NUEVO presente en el Public Export directo de DE (DÍA 0)
  for (const rEn of deEnList) {
    if (!rEn?.name || !rEn.uniqueName) continue;
    const isRealResource = rEn.parentName === '/Lotus/Types/Items/MiscItems/ResourceItem'
      || /\/Resources\/|\/Resource\//i.test(rEn.uniqueName);
    if (!isRealResource) continue;
    if (/Blueprint|Component|Neuroptics|Chassis|Systems|Scene|Sigil|Glyph|Captura|Fragment|Seed$/i.test(rEn.name)) continue;
    const descEn = cleanText(rEn.description || '');
    if (!descEn || !/(Location:|Ubicación:)/i.test(descEn + ' ' + (deEsByUnique.get(rEn.uniqueName)?.description || ''))) continue;
    const rEs = deEsByUnique.get(rEn.uniqueName);
    pushResource({
      uniqueName: rEn.uniqueName,
      nameEn: cleanText(rEn.name),
      nameEs: cleanText(rEs?.name || rEn.name),
      type: 'Resource',
      img: texMap.get(rEn.uniqueName) || undefined,
      rawDescEs: rEs?.description || '',
      rawDescEn: rEn.description || '',
      rawDrops: [],
      tradable: false,
    });
  }

  resources.sort((a, b) => (a.es || a.name).localeCompare(b.es || b.name, 'es'));

  const payload = {
    meta: {
      live: true,
      source: 'Public Export Directo Digital Extremes (ES) + WFCD Drops',
      updatedAt: new Date(now).toISOString(),
      count: resources.length,
    },
    resources,
  };

  cache = { payload, fetchedAt: now };
  return payload;
}

export default async function handler(req, res) {
  try {
    const url = new URL(req.url || '/api/resources', 'http://localhost');
    const force = url.searchParams.get('refresh') === '1' || url.searchParams.get('refresh') === 'true';
    const data = await getLiveResourcesPayload(force);
    res.setHeader('Content-Type', 'application/json; charset=utf-8');
    res.setHeader('Cache-Control', force ? 'no-cache' : 'public, s-maxage=3600, stale-while-revalidate=7200');
    res.status(200).json(data);
  } catch (e) {
    res.status(500).json({ error: e.message || 'Error al cargar recursos oficiales' });
  }
}
