// Endpoint en vivo del Mapa Interactivo Oficial de Duviri (coordenadas exactas + imagen HD con cuevas)
// Fuente oficial: Warframe Wiki (wiki.warframe.com · Map:Duviri + File:Duviri_map_with_caves.png)

const WIKI_MAP_URL = 'https://wiki.warframe.com/api.php?action=query&titles=Map:Duviri&prop=revisions&rvprop=content&format=json';
const WIKI_IMG_URL = 'https://wiki.warframe.com/api.php?action=query&titles=File:Duviri_map_with_caves.png&prop=imageinfo&iiprop=url|size&iiurlwidth=2048&format=json';
const CACHE_TTL_MS = 6 * 60 * 60 * 1000; // 6 horas

let cache = {
  payload: null,
  fetchedAt: 0,
};

// Metadatos en español, icono, color, grupo y guía de farmeo por categoría oficial del mapa
const CATEGORY_META = {
  // === RECURSOS DE DUVIRI ===
  tasoma: {
    group: 'resources',
    label: 'Extracto de Tasoma',
    en: 'Tasoma Extract',
    icon: '🍄',
    color: '#ff2e7a',
    tip: 'Crece EXCLUSIVAMENTE dentro de cuevas. Activa el Intrínseco de Equitación R5 para ver los brillos desde el Kaithe y completa 1 decreto antes de salir para guardar el botín.',
  },
  ueymag: {
    group: 'resources',
    label: 'Ueymag',
    en: 'Ueymag',
    icon: '🌿',
    color: '#d946ef',
    tip: 'Planta de Duviri frecuente en planicies y alrededor de las islas exteriores (incluyendo zonas condicionales de espiral).',
  },
  yao_shrub: {
    group: 'resources',
    label: 'Arbusto Yao',
    en: 'Yao Shrub',
    icon: '❄️',
    color: '#8b5cf6',
    tip: 'Abunda en zonas frías y elevadas, especialmente alrededor del Fuerte Wyrmsoul (sur-este). Disponible en todos los espirales.',
  },
  dracroot: {
    group: 'resources',
    label: 'Raíz de Drac (Dracroot)',
    en: 'Dracroot',
    icon: '🪵',
    color: '#ef4444',
    tip: 'Crece junto a raíces, árboles retorcidos y terrenos rocosos. Muy requerido para Adaptadores Incarnon y armas de Duviri.',
  },
  eevani: {
    group: 'resources',
    label: 'Eevani',
    en: 'Eevani',
    icon: '🌾',
    color: '#f59e0b',
    tip: 'Planta dorada en colinas, praderas y alrededor de Archarbor y El Anfiteatro. Afectado por Potenciador de Recursos.',
  },
  silphsela: {
    group: 'resources',
    label: 'Silphsela',
    en: 'Silphsela',
    icon: '✨',
    color: '#eab308',
    tip: 'Flota suspendida en el aire cerca de ruinas y bordes de islas. Vuela con el Kaithe a través de los cúmulos brillantes para recogerla al instante.',
  },
  kovnik: {
    group: 'resources',
    label: 'Kovnik',
    en: 'Kovnik',
    icon: '🍃',
    color: '#22c55e',
    tip: 'Hojas verdes en llanuras y cerca de granjas/aldeas de Duviri. Ideal recogerlas montado en Kaithe con Potenciador.',
  },
  connla_sprout: {
    group: 'resources',
    label: 'Brote de Connla',
    en: 'Connla Sprout',
    icon: '💧',
    color: '#0ea5e9',
    tip: 'Crece junto a cuerpos de agua, ríos y pozos. Revisa también los bordes de lagos de Pesca.',
  },
  saggen_pearl: {
    group: 'resources',
    label: 'Perla de Saggen',
    en: 'Saggen Pearl',
    icon: '🫧',
    color: '#e2e8f0',
    tip: 'Se encuentra junto a los Pozos de Saggen y estructuras hidráulicas repartidas por Duviri.',
  },

  // === EXPLORACIÓN, CUEVAS Y TRANSPORTE ===
  cave: {
    group: 'explore',
    label: 'Entradas de Cuevas',
    en: 'Cave Entrance',
    icon: '🕳️',
    color: '#b45309',
    tip: 'Entradas a grutas subterráneas (muchas escondidas bajo acantilados o el Castillo). Aquí dentro crece todo el Extracto de Tasoma.',
  },
  fishing: {
    group: 'explore',
    label: 'Pesca (Fauce Dorada)',
    en: 'Fishing Spots',
    icon: '🐟',
    color: '#22d3ee',
    tip: 'Alimenta a la Fauce Dorada en estos lagos para conseguir Colmillo de Fauce (Maw Fang) y Guijarro Nacarado (Nacreous Pebble).',
  },
  undercroft: {
    group: 'explore',
    label: 'Portales de La Cripta',
    en: 'Undercroft Portal',
    icon: '🌀',
    color: '#10b981',
    tip: 'Portales opcionales de La Cripta: otorgan Arcanos de Duviri, Médula Rúnica (rompiendo depósitos azulados) y Abrazaderas de Pathos extra.',
  },
  blinkpad: {
    group: 'explore',
    label: 'Materlith (Viaje Rápido)',
    en: 'Materlith',
    icon: '⚡',
    color: '#38bdf8',
    tip: 'Puntos de teletransporte rápido por el mapa (requiere Intrínseco de Equitación R4 para viajar directamente desde el mapa).',
  },
  shop: {
    group: 'explore',
    label: 'Tienda de Acrithis',
    en: 'Acrithis',
    icon: '🛒',
    color: '#fb7185',
    tip: 'Acrithis intercambia Abrazaderas de Pathos y recursos de Duviri por Arcanos, planos de Kullervo/Rauta, Catalizadores y decoraciones.',
  },
  npc: {
    group: 'explore',
    label: 'Personajes / NPCs',
    en: 'NPCs',
    icon: '👤',
    color: '#cbd5e1',
    tip: 'Personajes clave de cada Espiral de Emoción (Bombastine, Mathila, Lodun, Luscinia, Sythel).',
  },

  // === ENIGMAS Y ACTIVIDADES ===
  puzzle: {
    group: 'activities',
    label: 'Enigmas de Búho (Solo)',
    en: 'Owl Puzzle Solo',
    icon: '🦉',
    color: '#94a3b8',
    tip: 'Otorgan Gira de Enigma (Enigma Gyrum) para canjear en Acrithis, además de probabilidad de planos del arco Cinta.',
  },
  puzzle_coop: {
    group: 'activities',
    label: 'Enigmas de Búho (Coop)',
    en: 'Owl Puzzle Coop',
    icon: '🦉',
    color: '#64748b',
    tip: 'Enigmas diseñados para 2 jugadores (algunos pueden completarse en solitario con habilidad/clon).',
  },
  game: {
    group: 'activities',
    label: 'Tableros de Komi',
    en: 'Komi',
    icon: '⚫',
    color: '#e2e8f0',
    tip: 'Minijuego de mesa que otorga Decretos rápidos y recursos básicos de Duviri al ganar.',
  },
  shawzin: {
    group: 'activities',
    label: 'Escenarios de Shawzin',
    en: 'Shawzin Stages',
    icon: '🎸',
    color: '#a78bfa',
    tip: 'Completa las canciones de Shawzin para obtener Decretos y desbloquear el Shawzin de la Corte.',
  },
  herding: {
    group: 'activities',
    label: 'Pastoreo de Tamm',
    en: 'Tamm Herding',
    icon: '🐑',
    color: '#fb923c',
    tip: 'Reúne a los Tamms en su corral para recibir Decretos y cofres de recursos.',
  },

  // === COLECCIONABLES ===
  '1': {
    group: 'collectibles',
    label: 'Tabletas de Zariman',
    en: 'Zariman Tablets',
    icon: '📜',
    color: '#06b6d4',
    tip: 'Tabletas de historia y trivia repartidas por Duviri.',
  },
  somachord: {
    group: 'collectibles',
    label: 'Tonos de Somacordio',
    en: 'Somachord',
    icon: '🎵',
    color: '#f43f5e',
    tip: 'Escanea tonos musicales ocultos para reproducir la banda sonora de Duviri en tu Orbitador.',
  },
  fragments: {
    group: 'collectibles',
    label: 'Fragmentos de Duviri (Todos)',
    en: 'Duviri Fragments',
    icon: '💠',
    color: '#c084fc',
    tip: 'Fragmentos coleccionables del Códice repartidos por las 10 islas/regiones de Duviri.',
  },
};

const FRAGMENT_IDS = new Set([
  'scholars_landing',
  'we_are_not',
  'watchers_island',
  'lake_veruna',
  'galleria',
  'doll_mausoleum',
  'caves_of_academe',
  'manipura_island',
  'island_of_lorn',
  'bleeding_earth',
]);

// Islas / zonas que aparecen o desaparecen según el Espiral de Emoción activo (coordenadas exactas 4000x4000, origen abajo-izq)
const SPIRAL_LANDMARKS = [
  {
    id: 'kullervos_hold',
    name: 'Prisión de Kullervo',
    en: "Kullervo's Hold",
    icon: '⚔️',
    x: 1920,
    y: 528,
    spirals: ['anger', 'sorrow', 'fear'],
    reward: 'Perdición de Kullervo (4–8 por carrera · vencer al Orowyrm para cobrar)',
    desc: 'Solo aparece durante los espirales de Ira, Tristeza y Miedo. Habla con el Guardián en la isla para iniciar el duelo contra Kullervo.',
  },
  {
    id: 'archarbor',
    name: 'Archarbor',
    en: 'Archarbor',
    icon: '🏛️',
    x: 1739,
    y: 3628,
    spirals: ['joy', 'envy', 'sorrow'],
    reward: 'Gran Enigma de Archarbor (planos de Cinta) + abundante Eevani y Ueymag',
    desc: 'Solo aparece durante los espirales de Alegría, Envidia y Tristeza. Alberga uno de los mejores enigmas y densos nodos de plantas.',
  },
  {
    id: 'amphitheater',
    name: 'El Anfiteatro',
    en: 'The Amphitheater',
    icon: '🎭',
    x: 325,
    y: 1816,
    spirals: ['joy', 'envy', 'anger', 'fear'],
    reward: 'Eevani, Ueymag y eventos de combate de Duviri',
    desc: 'Aparece durante Alegría, Envidia, Ira y Miedo (desaparece en Tristeza).',
  },
];

export async function getDuviriMapPayload(force = false) {
  const now = Date.now();
  if (!force && cache.payload && (now - cache.fetchedAt) < CACHE_TTL_MS) {
    return cache.payload;
  }

  const headers = { 'User-Agent': 'warframe-utility/2.0 (duviri-map)', Accept: 'application/json' };
  const [mapRes, imgRes] = await Promise.all([
    fetch(WIKI_MAP_URL, { headers, signal: AbortSignal.timeout(12000) }),
    fetch(WIKI_IMG_URL, { headers, signal: AbortSignal.timeout(12000) }),
  ]);

  if (!mapRes.ok) throw new Error(`Wiki Map:Duviri -> ${mapRes.status}`);
  const mapJson = await mapRes.json();
  const page = Object.values(mapJson?.query?.pages || {})[0];
  const rawContent = page?.revisions?.[0]?.['*'];
  if (!rawContent) throw new Error('No se encontró el contenido de Map:Duviri');

  const rawMap = JSON.parse(rawContent);

  let mapImageUrl = 'https://wiki.warframe.com/images/thumb/Duviri_map_with_caves.png/2048px-Duviri_map_with_caves.png';
  let fullImageUrl = 'https://wiki.warframe.com/images/Duviri_map_with_caves.png';
  if (imgRes.ok) {
    try {
      const imgJson = await imgRes.json();
      const info = Object.values(imgJson?.query?.pages || {})[0]?.imageinfo?.[0];
      if (info?.thumburl) mapImageUrl = info.thumburl;
      if (info?.url) fullImageUrl = info.url;
    } catch {}
  }

  const bounds = rawMap.mapBounds || [[0, 0], [4000, 4000]];
  const maxX = Number(bounds[1]?.[0]) || 4000;
  const maxY = Number(bounds[1]?.[1]) || 4000;

  const counts = {};
  const markers = [];

  for (const m of (rawMap.markers || [])) {
    if (!m || !Array.isArray(m.position) || m.position.length < 2) continue;
    let catId = String(m.categoryId || '');
    if (catId === 'settings' || catId === '2') continue;
    if (FRAGMENT_IDS.has(catId)) catId = 'fragments';
    if (!CATEGORY_META[catId]) continue;

    const x = Math.round(Number(m.position[0]));
    const y = Math.round(Number(m.position[1]));
    if (!Number.isFinite(x) || !Number.isFinite(y)) continue;

    counts[catId] = (counts[catId] || 0) + 1;
    const title = (m.popup?.title || '').trim();
    const desc = (m.popup?.description || '').trim();

    markers.push({
      c: catId,
      x,
      y,
      t: title || undefined,
      d: desc ? desc.slice(0, 220) : undefined,
    });
  }

  const categories = Object.entries(CATEGORY_META)
    .filter(([id]) => (counts[id] || 0) > 0)
    .map(([id, meta]) => ({
      id,
      ...meta,
      count: counts[id] || 0,
    }));

  const payload = {
    meta: {
      live: true,
      source: 'Warframe Wiki Oficial (Map:Duviri)',
      updatedAt: new Date(now).toISOString(),
      width: maxX,
      height: maxY,
      origin: rawMap.origin || 'bottom-left',
      totalMarkers: markers.length,
    },
    mapImage: mapImageUrl,
    fullImage: fullImageUrl,
    landmarks: SPIRAL_LANDMARKS,
    categories,
    markers,
  };

  cache = { payload, fetchedAt: now };
  return payload;
}

export default async function handler(req, res) {
  try {
    const force = req.query?.refresh === '1' || req.query?.refresh === 'true';
    const payload = await getDuviriMapPayload(force);
    res.setHeader('Content-Type', 'application/json; charset=utf-8');
    res.setHeader(
      'Cache-Control',
      force ? 'no-cache, no-store' : 'public, max-age=600, s-maxage=21600, stale-while-revalidate=86400'
    );
    return res.status(200).json(payload);
  } catch (e) {
    return res.status(502).json({ error: e.message || 'Error al cargar el mapa oficial de Duviri' });
  }
}
