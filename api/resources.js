// Endpoint en vivo del catálogo oficial completo de Recursos de Warframe
// Sincronizado automáticamente desde el Public Export de Digital Extremes (WFCD + WarframeStat ES)
// Incluye Duviri, 1999 (Höllvania), Sanctum Anatomica, Zariman, Mundos Abiertos, Railjack, Planetas y futuros recursos.

const RESOURCES_EN_URL = 'https://raw.githubusercontent.com/WFCD/warframe-items/master/data/json/Resources.json';
const RESOURCES_ES_URL = 'https://api.warframestat.us/items?language=es&only=name,uniqueName,category,description';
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
  const locMatch = txt.match(/(?:^|\n)\s*(?:Ubicaci[oó]n|Location)\s*:\s*([^\n]+)/i);
  const location = locMatch ? locMatch[1].trim() : '';
  const desc = locMatch
    ? txt.replace(locMatch[0], '').replace(/\n{2,}/g, '\n').trim()
    : txt;
  return { desc, location };
}

function detectRegion(item, descEs, locationEs) {
  const u = String(item.uniqueName || '').toLowerCase();
  const hay = `${item.name || ''} ${locationEs || ''} ${descEs || ''} ${(item.drops || []).slice(0, 6).map((d) => d.location || '').join(' ')}`.toLowerCase();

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
  if (
    item.type === 'Gem' ||
    item.type === 'Plant' ||
    /cetus|eidolon|llanuras|plains|fortuna|orb vallis|valle del orbe|valle orbe|deimos|cambion|necralisk|isoplast|toroid|debt-bond|bono de deuda|scintillant|centelleante|thaumica|namalon|bapholite|travoride|pyrol|auron|coprun|ferros|nyth|sentirum|crimzian|azurite|veridos|marquise|star amarast|zodian|thyst|hesperon|trapezium|embolos|heciphron|dagonic|tiametrite|necrathene/.test(hay)
  ) {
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

  const headers = { 'User-Agent': 'warframe-utility/1.0 (official-resources)', Accept: 'application/json' };
  const [resEn, resEs] = await Promise.allSettled([
    fetch(RESOURCES_EN_URL, { headers, signal: AbortSignal.timeout(12000) }),
    fetch(RESOURCES_ES_URL, { headers, signal: AbortSignal.timeout(12000) }),
  ]);

  let enList = null;
  let esList = null;
  if (resEn.status === 'fulfilled' && resEn.value.ok) {
    try { enList = await resEn.value.json(); } catch {}
  }
  if (resEs.status === 'fulfilled' && resEs.value.ok) {
    try {
      const parsed = await resEs.value.json();
      if (Array.isArray(parsed)) {
        esList = parsed.filter((x) => x && x.category === 'Resources');
      }
    } catch {}
  }

  const primaryList = Array.isArray(enList) && enList.length ? enList : (Array.isArray(esList) ? esList : null);
  if (!primaryList) {
    if (cache.payload) return { ...cache.payload, _cached: true };
    throw new Error('No se pudo descargar el catálogo oficial de recursos');
  }

  const esByUnique = new Map();
  if (Array.isArray(esList)) {
    for (const item of esList) {
      if (item?.uniqueName) esByUnique.set(item.uniqueName, item);
    }
  }

  // Filtrar placeholders internos vacíos y deduplicar por nombre
  const bestByName = new Map();
  for (const r of primaryList) {
    if (!r || !r.name) continue;
    const hasDesc = Boolean(cleanText(r.description));
    const hasDrops = Array.isArray(r.drops) && r.drops.length > 0;
    if (!hasDesc && !hasDrops) continue;
    if (/^(entratifragment|entratilabdogtag|genericdojocolorpigment|hexsyndicatedogtag|plantitem|zarimandogtag)$/i.test(r.name)) continue;

    const key = r.name.toLowerCase().trim();
    const prev = bestByName.get(key);
    if (!prev || scoreResourceForDedup(r) > scoreResourceForDedup(prev)) {
      bestByName.set(key, r);
    }
  }

  const resources = [];
  for (const r of bestByName.values()) {
    const rEs = r.uniqueName ? esByUnique.get(r.uniqueName) : null;
    const nameEn = r.name;
    const nameEs = rEs?.name || nameEn;

    const parsedEs = splitDescAndLocation(rEs?.description || '');
    const parsedEn = splitDescAndLocation(r.description || '');
    const desc = parsedEs.desc || parsedEn.desc || '';
    const location = parsedEs.location || parsedEn.location || '';
    const region = detectRegion(r, desc, location);

    // Separar drops oficiales en misiones/contratos vs enemigos/contenedores
    const rawDrops = (r.drops || []).filter((d) => d && d.location);
    const sortedDrops = rawDrops.slice().sort((a, b) => (Number(b.chance) || 0) - (Number(a.chance) || 0));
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
      const entry = {
        w: loc,
        c: ch,
        r: d.rarity || undefined,
      };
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
      es: nameEs !== nameEn ? nameEs : undefined,
      type: r.type || 'Resource',
      region,
      img: r.imageName || undefined,
      desc: desc || undefined,
      location: location || undefined,
      missions,
      enemies,
      wiki: r.wikiaUrl || undefined,
      tradable: r.tradable === true ? true : undefined,
    });
  }

  resources.sort((a, b) => (a.es || a.name).localeCompare(b.es || b.name, 'es'));

  const payload = {
    meta: {
      live: true,
      source: 'WFCD / Warframe Public Export Oficial (ES)',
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
