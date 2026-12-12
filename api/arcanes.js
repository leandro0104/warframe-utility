// Endpoint en vivo del catálogo oficial completo de Arcanos de Warframe
// Fuente primaria DÍA 0: Public Export oficial directo de Digital Extremes (ExportRelicArcane ES/EN + ExportManifest)
// Complementado con warframe.market/v2/items (slugs, iconos y arcanos recientes) y WFCD (tablas de drops oficiales)
// + browse.wf (Vosfor por disolución y arcanos Antiques Zid-an).

import {
  fetchDeManifest,
  getDeTextureMap,
  getWfmItemsCatalog,
  DE_RARITY_MAP,
  toMarketSlug,
  cleanDeText,
} from './de-public-export.js';

const WFCD_ARCANES_URL = 'https://raw.githubusercontent.com/WFCD/warframe-items/master/data/json/Arcanes.json';
const EXPORT_ARCANES_BROWSE_URL = 'https://browse.wf/warframe-public-export-plus/ExportArcanes.json';
const EXPORT_DICT_ES_URL = 'https://browse.wf/warframe-public-export-plus/dict.es.json';
const WFM_ASSETS_BASE = 'https://warframe.market/static/assets/';
const CACHE_TTL_MS = 60 * 60 * 1000; // 1 hora

let cache = {
  payload: null,
  fetchedAt: 0,
};

function dedupeEffectParts(parts) {
  const out = [];
  const seen = new Set();
  for (const raw of parts) {
    for (const seg of cleanDeText(raw).split(' · ')) {
      const s = seg.trim();
      if (!s) continue;
      const key = s.toLowerCase();
      if (seen.has(key)) continue;
      seen.add(key);
      out.push(s);
    }
  }
  return out.join(' · ');
}

function resolveTagEntry(entry, dictEs, depth = 0) {
  if (entry == null || depth > 8) return '';
  if (typeof entry === 'string') {
    return entry.startsWith('/') ? (dictEs[entry] || entry) : entry;
  }
  if (typeof entry === 'number' || typeof entry === 'boolean') return String(entry);
  if (typeof entry !== 'object') return '';

  let tpl = entry.tag ? (dictEs[entry.tag] || entry.tag) : '';
  if (entry.sub && typeof entry.sub === 'object') {
    for (const [k, v] of Object.entries(entry.sub)) {
      const resolved = resolveTagEntry(v, dictEs, depth + 1);
      const re = new RegExp(`\\|${k.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}\\|`, 'gi');
      tpl = tpl.replace(re, resolved);
    }
  }
  return tpl;
}

function resolveBrowseStatsEs(expItem, dictEs) {
  if (!expItem || !Array.isArray(expItem.levelStats) || !expItem.levelStats.length || !dictEs) return '';
  const lastLevel = expItem.levelStats[expItem.levelStats.length - 1];
  if (!Array.isArray(lastLevel)) return '';
  const parts = [];
  for (const entry of lastLevel) {
    const resolved = resolveTagEntry(entry, dictEs);
    if (resolved) parts.push(resolved);
  }
  return dedupeEffectParts(parts);
}

function inferArcaneType(nameEn = '', uniqueName = '') {
  const n = nameEn.toLowerCase();
  const u = uniqueName.toLowerCase();
  if (/^primary\b|^shotgun\b|^longbow\b|^akimbo\b|primary/i.test(n)) return 'Primary Arcane';
  if (/^secondary\b|^cascadia\b|^conjunction\b|secondary/i.test(n)) return 'Secondary Arcane';
  if (/^melee\b/.test(n)) return 'Melee Arcane';
  if (/^magus\b/.test(n) || u.includes('operatorarmour')) return 'Operator Arcane';
  if (/^virtuos\b|^eternal\b/.test(n) || u.includes('operatoramps')) return 'Amp Arcane';
  if (/^exodia\b/.test(n)) return 'Zaw Arcane';
  if (/^pax\b/.test(n)) return 'Kitgun Arcane';
  if (/^theorem\b|^residual\b/.test(n)) return 'Kitgun Arcane';
  if (/^emergence\b|^molt\b|^fractalized\b/.test(n)) return n.startsWith('molt') ? 'Warframe Arcane' : n.startsWith('fractalized') ? 'Primary Arcane' : 'Operator Arcane';
  if (/^zid-an\b/.test(n) || u.includes('/antiques/')) return 'Amp Arcane';
  return 'Warframe Arcane';
}

// Traductor legible y claro al español de cada ubicación de drop oficial de Arcanos
function formatArcaneDropEs(loc = '') {
  const s = String(loc || '').trim();
  if (!s) return s;

  const rjMatch = s.match(/^(Venus|Earth|Saturn|Uranus|Neptune|Pluto|Veil Proxima)\/(.+?)\s*\(Skirmish\)(?:,\s*Rotation\s*([ABC]))?$/i);
  if (rjMatch) {
    const planetMap = {
      venus: 'Próxima de Venus',
      earth: 'Próxima de la Tierra',
      saturn: 'Próxima de Saturno',
      uranus: 'Próxima de Urano',
      neptune: 'Próxima de Neptuno',
      pluto: 'Próxima de Plutón',
      'veil proxima': 'Próxima del Velo',
    };
    const pEs = planetMap[rjMatch[1].toLowerCase()] || rjMatch[1];
    const node = rjMatch[2].trim();
    const rot = rjMatch[3] ? ` (Rotación ${rjMatch[3]})` : '';
    return `🛸 Railjack · ${pEs} — ${node} (Escaramuza)${rot}`;
  }

  if (/^Eidolon Teralyst \(Capture\)$/i.test(s)) return '🌙 Llanuras de Eidolon (Noche) · Capturar Teralista';
  if (/^Eidolon Teralyst$/i.test(s)) return '🌙 Llanuras de Eidolon (Noche) · Matar Teralista';
  if (/^Eidolon Gantulyst \(Capture\)$/i.test(s)) return '🌙 Llanuras de Eidolon (Noche) · Capturar Gantulista';
  if (/^Eidolon Gantulyst$/i.test(s)) return '🌙 Llanuras de Eidolon (Noche) · Matar Gantulista';
  if (/^Eidolon Hydrolyst \(Capture\)$/i.test(s)) return '🌙 Llanuras de Eidolon (Noche) · Capturar Hidrolista';
  if (/^Eidolon Hydrolyst$/i.test(s)) return '🌙 Llanuras de Eidolon (Noche) · Matar Hidrolista';

  const acoMatch = s.match(/^(Angst|Malice|Mania|Misery|Torment|Violence)\b/i);
  if (acoMatch) return `⚔️ Camino de Acero · Acólito ${acoMatch[1]} (cualquier misión SP)`;

  if (/^Duviri Static Undercroft Portal \(Steel Path\)$/i.test(s)) return '🐉 Duviri · Portal opcional de La Cripta (Camino de Acero)';
  if (/^Duviri Static Undercroft Portal$/i.test(s)) return '🐉 Duviri · Portal opcional de La Cripta (Normal)';
  const duvTier = s.match(/^Duviri\/Endless:\s*Tier\s*(\d+)\s*\((Hard|Normal)\)$/i);
  if (duvTier) return `🐉 Duviri · El Circuito Nivel ${duvTier[1]} (${duvTier[2].toLowerCase() === 'hard' ? 'Camino de Acero' : 'Normal'})`;
  if (/^Duviri\/Endless:\s*Repeated Rewards/i.test(s)) return '🐉 Duviri · El Circuito (Recompensas repetidas Camino de Acero)';

  if (/^The Holdfasts \(Cavalero\),\s*(.+)$/i.test(s)) {
    const rankMap = { neutral: 'Neutral', fallen: 'Caído', watcher: 'Vigilante', guardian: 'Guardián', seraph: 'Serafín', angel: 'Ángel' };
    const r = s.split(',')[1]?.trim() || '';
    return `🚀 Zariman (Chrysalith) · Tienda de Cavalero (Rango ${rankMap[r.toLowerCase()] || r})`;
  }
  if (/^Void Angel$/i.test(s)) return '🚀 Zariman Ten Zero · Derrotar Ángel del Vacío';
  if (/^Ravenous Void Angel$/i.test(s)) return '🚀 Zariman Ten Zero · Derrotar Ángel del Vacío Voraz';
  if (/^Thrax Centurion$/i.test(s)) return '🚀 Zariman / Lua · Centurión Thrax';
  if (/^Thrax Legatus$/i.test(s)) return '🚀 Zariman / Lua · Legatus Thrax';

  if (/^Mocking Whisper$/i.test(s)) return '👁️ Sanctum Anatomica (Deimos) · Susurro Burlón (Grimorio)';
  if (/^Scathing Whisper$/i.test(s)) return '👁️ Sanctum Anatomica (Deimos) · Susurro Mordaz (Grimorio)';
  if (/^The Fragmented Suzerain$/i.test(s)) return '👁️ Sanctum Anatomica (Deimos) · El Fragmentado (Asesinato Effervo)';
  if (/^Entrati Netracell Coffer/i.test(s)) return '👁️ Sanctum Anatomica (Deimos) · Cofre de Netraceldas';
  const deepArch = s.match(/^Deep Archimedea (Silver|Gold|Legendary) Rewards$/i);
  if (deepArch) {
    const tierEs = { silver: 'Plata', gold: 'Oro', legendary: 'Legendaria' }[deepArch[1].toLowerCase()] || deepArch[1];
    return `👁️ Sanctum Anatomica · Arquimedea Profunda (Recompensa ${tierEs})`;
  }

  if (/^H-09 Efervon Tank$/i.test(s)) return '📼 1999 (Höllvania) · Tanque H-09 Efervon (Asesinato)';
  if (/^H-09 Apex$/i.test(s)) return '📼 1999 (Höllvania) · Tanque H-09 Apex (Jefe secreto)';
  if (/^Scaldra Screamer$/i.test(s)) return '📼 1999 (Höllvania) · Aullador Scaldra';
  if (/^Höllvania\/Antivirus Bounty \(Caches\)$/i.test(s)) return '📼 1999 (Höllvania) · Contrato Antivirus (Cajas fuertes)';
  if (/^Höllvania\/Exterminate:\s*Scaldra \(Caches\)$/i.test(s)) return '📼 1999 (Höllvania) · Exterminio Scaldra (Cajas fuertes)';
  if (/^Höllvania\/Exterminate:\s*Techrot \(Caches\)$/i.test(s)) return '📼 1999 (Höllvania) · Exterminio Techrot (Cajas fuertes)';
  const tempArch = s.match(/^Temporal Archimedea (Silver|Gold|Legendary) Rewards$/i);
  if (tempArch) {
    const tierEs = { silver: 'Plata', gold: 'Oro', legendary: 'Legendaria' }[tempArch[1].toLowerCase()] || tempArch[1];
    return `📼 1999 (Höllvania) · Arquimedea Temporal (Recompensa ${tierEs})`;
  }

  if (/^Sister Of Parvos \(Ascension Mode Steel Path\)$/i.test(s)) return '⬆️ Urano · Brutus (Ascensión Camino de Acero) — Hermana de Parvos';
  if (/^Sister Of Parvos \(Ascension Mode\)$/i.test(s)) return '⬆️ Urano · Brutus (Modo Ascensión) — Hermana de Parvos';
  const tyana = s.match(/^Mars\/Tyana Pass \(Defense\),\s*Rotation\s*([ABC])$/i);
  if (tyana) return `💎 Marte · Paso de Tyana (Defensa Espejo, Rotación ${tyana[1]})`;
  const circulus = s.match(/^Lua\/Circulus \(Survival\),\s*Rotation\s*([ABC])$/i);
  if (circulus) return `🌔 Lua · Circulus (Supervivencia de Conjunción, Rotación ${circulus[1]})`;
  const arb = s.match(/^Arbitrations,\s*Rotation\s*([ABC])$/i);
  if (arb) return `⚖️ Arbitrajes · Rotación ${arb[1]}`;

  const iso = s.match(/^Deimos\/Cambion Drift \(Level (\d+ - \d+) (Arcana )?Isolation Vault\),\s*Rotation\s*([ABC])$/i);
  if (iso) {
    const kind = iso[2] ? 'Bóveda Arcana' : 'Bóveda de Aislamiento';
    return `🦠 Deimos · Deriva Cambion (${kind} Nv. ${iso[1]}, Rotación ${iso[3]})`;
  }

  if (/^The Descendia:/i.test(s)) {
    const sp = /\(Steel Path\)/i.test(s) ? ' (Camino de Acero)' : ' (Normal)';
    if (/Infernum 20/i.test(s)) return `🔥 La Descendia · Infernum Piso 20 (Recompensa Triple)${sp}`;
    if (/Infernum 6 and 13/i.test(s)) return `🔥 La Descendia · Infernum Pisos 6 y 13${sp}`;
    return `🔥 La Descendia${sp}`;
  }

  const nokko = s.match(/^Nokko:\s*(.+?)(?:\s*Rewards)?\s*(\(Steel Path\))?,\s*Rotation\s*([ABC])$/i);
  if (nokko) {
    const sp = nokko[2] ? ' · Camino de Acero' : '';
    return `🍄 Contratos de Nokko · ${nokko[1].trim()}${sp} (Rotación ${nokko[3]})`;
  }

  if (/^The Quills,\s*(.+)$/i.test(s)) return `🏛️ Cetus (Tierra) · Los Raquis / Quill Onkko (Rango ${s.split(',')[1]?.trim()})`;
  if (/^Vox Solaris,\s*(.+)$/i.test(s)) return `🏛️ Fortuna (Venus) · Vox Solaris / Little Duck (Rango ${s.split(',')[1]?.trim()})`;
  if (/^Ostron \(Hok\),\s*(.+)$/i.test(s)) return `🏛️ Cetus (Tierra) · Hok / Ostronitas (Rango ${s.split(',')[1]?.trim()})`;
  if (/^Solaris United \(Rude Zuud\),\s*(.+)$/i.test(s)) return `🏛️ Fortuna (Venus) · Rude Zuud / Solaris Unida (Rango ${s.split(',')[1]?.trim()})`;
  if (/^Operational Supply/i.test(s)) return '☣️ Evento Estrella Infestada (Cetus) · Nakak (Suministros Operacionales)';

  return s
    .replace(/\bRotation\b/gi, 'Rotación')
    .replace(/\bSteel Path\b/gi, 'Camino de Acero')
    .replace(/\bCaches\b/gi, 'Alijos')
    .replace(/\bSkirmish\b/gi, 'Escaramuza')
    .replace(/\bSurvival\b/gi, 'Supervivencia')
    .replace(/\bDefense\b/gi, 'Defensa');
}

function buildArcaneSourceGuide(nameEn, rawDrops, distillVosfor, isBrandNewDe = false) {
  const locs = rawDrops.map((d) => String(d.location || ''));
  const joined = locs.join(' | ');
  const name = String(nameEn || '');

  let sourceKey = 'other';
  let sourceLabel = 'Misiones / Eventos';
  let how = '';

  if (/^Pax\s+/i.test(name) || /Solaris United \(Rude Zuud\)/i.test(joined)) {
    sourceKey = 'syndicate';
    sourceLabel = '🏛️ Fortuna (Rude Zuud)';
    how = 'Se compra con reputación de Solaris Unida en Rude Zuud (Fortuna, Venus). Compatible con armas Kitgun.';
  } else if (/^Exodia\s+/i.test(name) && /Operational Supply/i.test(joined)) {
    sourceKey = 'event';
    sourceLabel = '☣️ Evento Estrella Infestada';
    how = 'Se compra en Nakak (Cetus, Tierra) durante el evento temporal Estrella Infestada (Plague Star) o durante Noches de Naberus (Hija en Deimos).';
  } else if (/Ostron \(Hok\)/i.test(joined)) {
    sourceKey = 'syndicate';
    sourceLabel = '🏛️ Cetus (Hok)';
    how = 'Se compra con reputación Ostronita en Hok (Cetus, Tierra). Compatible con armas Zaw.';
  } else if (/The Quills/i.test(joined)) {
    sourceKey = 'syndicate';
    sourceLabel = '🏛️ Cetus (Quill Onkko)';
    how = 'Se compra con reputación de Los Raquis en Quill Onkko (puerta secreta de Cetus en Modo Operador, Tierra).';
  } else if (/Vox Solaris/i.test(joined)) {
    sourceKey = 'syndicate';
    sourceLabel = '🏛️ Fortuna (Little Duck)';
    how = 'Se compra con reputación de Vox Solaris en Little Duck (cuarto trasero de Fortuna en Modo Operador, Venus).';
  } else if (/Uranus\/(Scoria's Angel|The Kuva Wytch)/i.test(joined)) {
    sourceKey = 'railjack';
    sourceLabel = '🛸 Railjack (Próxima de Urano)';
    how = 'Abre el Mapa Estelar → icono de Railjack (arriba a la derecha) → Próxima de Urano y completa las misiones de Escaramuza "Scoria\'s Angel" o "The Kuva Wytch" (25% de probabilidad por misión).';
  } else if (/Eidolon (Teralyst|Gantulyst|Hydrolyst)/i.test(joined)) {
    sourceKey = 'eidolon';
    sourceLabel = '🌙 Eidolons (Cetus)';
    how = 'Caza o captura Eidolons (Tridolón) de noche en las Llanuras de Eidolon (Cetus, Tierra; capturar da mayor probabilidad). También puedes obtenerlo en Railjack (Orphix Rot. C) o en el Paquete de Eidolon de Loid (Sanctum Anatomica) usando Vosfor.';
  } else if (/(Venus|Neptune|Pluto|Veil Proxima)\/.+\(Skirmish\)/i.test(joined)) {
    sourceKey = 'railjack';
    sourceLabel = '🛸 Railjack (Orphix / Próxima)';
    how = 'Se obtiene en misiones de Railjack (Orphix / Escaramuza, Rotación C) o mediante Disolución de Arcanos con Loid (Sanctum Anatomica, Deimos) usando Vosfor.';
  } else if (/\b(Angst|Malice|Mania|Misery|Torment|Violence)\b/i.test(joined)) {
    sourceKey = 'steelpath';
    sourceLabel = '⚔️ Acólitos (Camino de Acero)';
    how = 'Cae al derrotar Acólitos que aparecen cada ~4–6 minutos en cualquier misión de Camino de Acero (100% garantiza un Arcano de arma). También en paquetes de Vosfor con Loid.';
  } else if (/The Holdfasts \(Cavalero\)|Void Angel|Thrax Centurion|Thrax Legatus/i.test(joined)) {
    sourceKey = 'zariman';
    sourceLabel = '🚀 Zariman (Cavalero)';
    how = 'Se obtiene en la Zariman Ten Zero derrotando Ángeles del Vacío o enemigos Thrax (ej. Cascada del Vacío), o comprándolo directamente con reputación en Cavalero (Chrysalith).';
  } else if (/Mocking Whisper|Scathing Whisper|The Fragmented Suzerain|Entrati Netracell|Deep Archimedea/i.test(joined)) {
    sourceKey = 'sanctum';
    sourceLabel = '👁️ Sanctum Anatomica';
    how = 'En los Laboratorios de Albrecht (Deimos): derrotando el Grimorio (Susurro) o al Jefe Fragmentado (Effervo), abriendo Netraceldas, jugando Arquimedea Profunda o comprándolo con reputación en Pájaro 3 (Cavia).';
  } else if (/Höllvania|H-09|Scaldra Screamer|Temporal Archimedea/i.test(joined)) {
    sourceKey = 'hollvania';
    sourceLabel = '📼 1999 (Höllvania)';
    how = 'En Warframe: 1999 (Höllvania): abriendo cajas fuertes en contratos, derrotando al Tanque H-09 Efervon, en Arquimedea Temporal o comprándolo con reputación en Eleanor (The Hex, Centro Comercial de Höllvania).';
  } else if (/Duviri/i.test(joined)) {
    sourceKey = 'duviri';
    sourceLabel = '🐉 Duviri (Circuito / Cripta)';
    how = 'En Duviri: recompensas de El Circuito (Camino de Acero / Normal), portales opcionales de La Cripta en La Experiencia de Duviri o comprándolo en la tienda de Acrithis (Abrazaderas de Pathos).';
  } else if (/Ascension Mode/i.test(joined)) {
    sourceKey = 'special';
    sourceLabel = '⬆️ Urano · Ascensión';
    how = 'En Urano · Brutus (Modo Ascensión): recoge las 3 Balizas de Hermana durante el ascenso para invocar y derrotar a la Hermana de Parvos, o cómpralo directamente en Ordis (Repetidor Larunda, Mercurio) usando Motas Vestigiales.';
  } else if (/Tyana Pass/i.test(joined)) {
    sourceKey = 'special';
    sourceLabel = '💎 Marte · Paso de Tyana';
    how = 'En Marte · Paso de Tyana (Defensa Espejo, Rotaciones B y C) o comprándolo directamente en Otak (Necralisk, Deimos) usando Fragmentos de Cristal Belric y Rania.';
  } else if (/Lua\/Circulus/i.test(joined)) {
    sourceKey = 'special';
    sourceLabel = '🌔 Lua · Conjunción';
    how = 'En Lua · Circulus o Yuvarium (Supervivencia de Conjunción, Rotaciones B y C) o comprándolo en Archimedean Yonta (Chrysalith, Zariman) usando Plasm Thrax de Lua.';
  } else if (/Arbitrations/i.test(joined)) {
    sourceKey = 'special';
    sourceLabel = '⚖️ Arbitrajes';
    how = 'Se obtiene en alertas de Arbitraje (disponibles al completar todo el Mapa Estelar, Rotaciones A/B/C) o en la tienda de los Árbitros de Hexis en cualquier Repetidor con Esencia Vitus.';
  } else if (/Isolation Vault/i.test(joined)) {
    sourceKey = 'special';
    sourceLabel = '🦠 Deimos · Bóvedas';
    how = 'Completa contratos de Bóvedas de Aislamiento / Bóvedas Arcana en la Deriva Cambion (habla con Madre en el Necralisk, Deimos).';
  } else if (/The Descendia/i.test(joined)) {
    sourceKey = 'special';
    sourceLabel = '🔥 La Descendia';
    how = 'Se obtiene como recompensa al avanzar por los pisos de La Descendia (Infernum pisos 6, 13 y 20 en Normal o Camino de Acero).';
  } else if (/^Nokko:/i.test(joined)) {
    sourceKey = 'special';
    sourceLabel = '🍄 Contratos de Nokko';
    how = 'Se obtiene completando los contratos de Nokko (Rotaciones B y C, en Normal o Camino de Acero).';
  } else if (/^Zid-an\b/i.test(name)) {
    sourceKey = 'special';
    sourceLabel = '🆕 Actualización Reciente (Zid-an)';
    how = 'Arcano nuevo de Amp/Operador (serie Zid-an). Revisa la Wiki Oficial o warframe.market para ver el vendedor/misión exacta de la actualización actual.';
  } else if (isBrandNewDe) {
    sourceKey = 'special';
    sourceLabel = '🆕 Parche Reciente (DE)';
    how = 'Arcano añadido recientemente en el Public Export oficial de Digital Extremes. Consulta la Wiki Oficial (botón arriba a la derecha) o warframe.market para ver su nodo/vendedor exacto.';
  } else {
    sourceKey = 'other';
    sourceLabel = '🔮 Especial / Vosfor';
    how = 'Disponible mediante Disolución de Arcanos en Loid (Sanctum Anatomica, Deimos) usando Vosfor, eventos temporales o intercambio con otros jugadores.';
  }

  return {
    sourceKey,
    sourceLabel,
    how,
    vosfor: Number.isFinite(distillVosfor) && distillVosfor > 0 ? distillVosfor : undefined,
  };
}

export async function getLiveArcanesPayload(force = false) {
  const now = Date.now();
  if (!force && cache.payload && (now - cache.fetchedAt) < CACHE_TTL_MS) {
    return cache.payload;
  }

  const headers = { 'User-Agent': 'warframe-utility/2.0 (official-arcanes)', Accept: 'application/json' };
  const [deEnRes, deEsRes, texRes, wfmRes, wfcdRes, browseArcRes, dictEsRes] = await Promise.allSettled([
    fetchDeManifest('ExportRelicArcane', 'en', force),
    fetchDeManifest('ExportRelicArcane', 'es', force),
    getDeTextureMap(force),
    getWfmItemsCatalog(force),
    fetch(WFCD_ARCANES_URL, { headers, signal: AbortSignal.timeout(10000) }).then((r) => (r.ok ? r.json() : null)),
    fetch(EXPORT_ARCANES_BROWSE_URL, { headers, signal: AbortSignal.timeout(8000) }).then((r) => (r.ok ? r.json() : null)),
    fetch(EXPORT_DICT_ES_URL, { headers, signal: AbortSignal.timeout(8000) }).then((r) => (r.ok ? r.json() : null)),
  ]);

  const deEnAll = deEnRes.status === 'fulfilled' ? (deEnRes.value?.ExportRelicArcane || []) : [];
  const deEsAll = deEsRes.status === 'fulfilled' ? (deEsRes.value?.ExportRelicArcane || []) : [];
  const texMap = texRes.status === 'fulfilled' ? texRes.value : new Map();
  const wfm = wfmRes.status === 'fulfilled' ? wfmRes.value : null;
  const wfcdList = wfcdRes.status === 'fulfilled' && Array.isArray(wfcdRes.value) ? wfcdRes.value : [];
  const browseArcs = browseArcRes.status === 'fulfilled' ? browseArcRes.value : null;
  const dictEs = dictEsRes.status === 'fulfilled' ? dictEsRes.value : null;

  const deEnArcanes = deEnAll.filter((x) => x && (Array.isArray(x.levelStats) && x.levelStats.length > 0));
  if (!deEnArcanes.length && !wfcdList.length) {
    if (cache.payload) return { ...cache.payload, _cached: true };
    throw new Error('No se pudo descargar el catálogo oficial de arcanos');
  }

  const deEsByUnique = new Map(deEsAll.filter((x) => x?.uniqueName).map((x) => [x.uniqueName, x]));
  const wfcdByUnique = new Map(wfcdList.filter((x) => x?.uniqueName).map((x) => [x.uniqueName, x]));
  const wfcdByName = new Map(wfcdList.filter((x) => x?.name).map((x) => [x.name.toLowerCase().trim(), x]));

  const seen = new Set();
  const arcanes = [];

  const pushArcane = ({ uniqueName, nameEn, nameEs, rarity, type, img, max, effect, rawDrops, vosfor, wiki, wfmItem, isBrandNewDe }) => {
    const key = nameEn.toLowerCase().trim();
    if (!nameEn || seen.has(key)) return;
    seen.add(key);

    const slug = wfmItem?.slug || toMarketSlug(nameEn);
    const seenLoc = new Set();
    const drops = [];
    for (const d of (rawDrops || []).slice().sort((x, y) => (Number(y.chance) || 0) - (Number(x.chance) || 0))) {
      const locRaw = String(d.location || '').trim();
      if (!locRaw) continue;
      const locEs = formatArcaneDropEs(locRaw);
      if (seenLoc.has(locEs)) continue;
      seenLoc.add(locEs);
      const ch = Number(d.chance);
      drops.push({
        l: locEs,
        raw: locRaw,
        c: Number.isFinite(ch) ? (ch > 1 ? Math.round(ch * 100) / 100 : Math.round(ch * 10000) / 100) : null,
      });
      if (drops.length >= 6) break;
    }

    const guide = buildArcaneSourceGuide(nameEn, rawDrops || [], vosfor, isBrandNewDe);

    arcanes.push({
      name: nameEn,
      es: nameEs && nameEs !== nameEn ? nameEs : undefined,
      slug,
      tradable: true,
      rarity: rarity || 'Rare',
      type: type || inferArcaneType(nameEn, uniqueName),
      img: img || undefined,
      max: max || 5,
      effect: effect || undefined,
      sourceKey: guide.sourceKey,
      sourceLabel: guide.sourceLabel,
      how: guide.how,
      vosfor: guide.vosfor,
      drops,
      wiki: wiki || `https://wiki.warframe.com/w/${encodeURIComponent(nameEn.replace(/ /g, '_'))}`,
      isNew: isBrandNewDe || undefined,
    });
  };

  // 1. Fuente primaria DÍA 0: Digital Extremes ExportRelicArcane (ES + EN)
  for (const aEn of deEnArcanes) {
    const nameEn = cleanDeText(aEn.name || '');
    if (!nameEn) continue;
    const aEs = deEsByUnique.get(aEn.uniqueName) || null;
    const wfcd = wfcdByUnique.get(aEn.uniqueName) || wfcdByName.get(nameEn.toLowerCase()) || null;
    const browseItem = browseArcs?.[aEn.uniqueName] || null;
    const wfmItem = wfm?.byGameRef.get(aEn.uniqueName) || wfm?.byNameEn.get(nameEn.toLowerCase()) || null;

    const nameEs = cleanDeText(aEs?.name || wfmItem?.i18n?.es?.name || nameEn);
    const esStats = aEs?.levelStats?.length ? dedupeEffectParts(aEs.levelStats[aEs.levelStats.length - 1]?.stats || []) : '';
    const enStats = aEn.levelStats?.length ? dedupeEffectParts(aEn.levelStats[aEn.levelStats.length - 1]?.stats || []) : '';
    const browseStats = resolveBrowseStatsEs(browseItem, dictEs);
    const effect = esStats || browseStats || enStats;

    const wfmIcon = wfmItem?.i18n?.en?.icon ? (WFM_ASSETS_BASE + wfmItem.i18n.en.icon) : null;
    const img = wfcd?.imageName || wfmIcon || texMap.get(aEn.uniqueName) || undefined;
    const rawDrops = (wfcd?.drops || []).filter((d) => d && d.location);

    pushArcane({
      uniqueName: aEn.uniqueName,
      nameEn,
      nameEs,
      rarity: DE_RARITY_MAP[String(aEn.rarity || '').toUpperCase()] || wfcd?.rarity || 'Rare',
      type: wfcd?.type || inferArcaneType(nameEn, aEn.uniqueName),
      img,
      max: Math.max(0, (aEn.levelStats?.length || 6) - 1),
      effect,
      rawDrops,
      vosfor: browseItem?.distillPointValue,
      wiki: wfcd?.wikiaUrl,
      wfmItem,
      isBrandNewDe: !wfcd,
    });
  }

  // 2. Complemento: arcanos de browse.wf (ej. Antiques / Zid-an) o WFM v2 que no estén en ExportRelicArcane
  if (browseArcs && dictEs) {
    for (const [uq, bItem] of Object.entries(browseArcs)) {
      if (!bItem?.name) continue;
      const dictName = dictEs[bItem.name] || '';
      const wfmItem = wfm?.byGameRef.get(uq) || (dictName ? wfm?.byNameEn.get(dictName.toLowerCase().trim()) : null) || null;
      const nameEn = wfmItem?.i18n?.en?.name || dictName || '';
      if (!nameEn || seen.has(nameEn.toLowerCase().trim())) continue;
      const nameEs = dictName || wfmItem?.i18n?.es?.name || nameEn;
      const effect = resolveBrowseStatsEs(bItem, dictEs);
      if (!effect && !wfmItem) continue;
      const wfmIcon = wfmItem?.i18n?.en?.icon ? (WFM_ASSETS_BASE + wfmItem.i18n.en.icon) : null;
      pushArcane({
        uniqueName: uq,
        nameEn,
        nameEs,
        rarity: DE_RARITY_MAP[String(bItem.rarity || '').toUpperCase()] || 'Rare',
        type: inferArcaneType(nameEn, uq),
        img: wfmIcon || texMap.get(uq) || undefined,
        max: bItem.fusionLimit || 5,
        effect,
        rawDrops: [],
        vosfor: bItem.distillPointValue,
        wfmItem,
        isBrandNewDe: true,
      });
    }
  }

  // 3. Respaldo final de WFCD (si algún arcano legado como Pax solo está en WFCD)
  for (const a of wfcdList) {
    if (!a?.name) continue;
    if (seen.has(a.name.toLowerCase().trim())) continue;
    const hasStats = Array.isArray(a.levelStats) && a.levelStats.length > 0;
    const hasDrops = Array.isArray(a.drops) && a.drops.length > 0;
    if (!hasStats && !hasDrops && !a.effect && !a.description) continue;
    const browseItem = browseArcs?.[a.uniqueName] || null;
    const wfmItem = wfm?.byNameEn.get(a.name.toLowerCase().trim()) || null;
    const nameEs = (browseItem?.name && dictEs?.[browseItem.name]) || wfmItem?.i18n?.es?.name || a.name;
    const effect = resolveBrowseStatsEs(browseItem, dictEs)
      || (hasStats ? dedupeEffectParts(a.levelStats[a.levelStats.length - 1]?.stats || []) : cleanDeText(a.effect || a.description || ''));
    pushArcane({
      uniqueName: a.uniqueName || '',
      nameEn: a.name,
      nameEs,
      rarity: a.rarity || 'Rare',
      type: a.type,
      img: a.imageName,
      max: hasStats ? a.levelStats.length - 1 : 5,
      effect,
      rawDrops: a.drops || [],
      vosfor: browseItem?.distillPointValue,
      wiki: a.wikiaUrl,
      wfmItem,
      isBrandNewDe: false,
    });
  }

  arcanes.sort((a, b) => (a.es || a.name).localeCompare(b.es || b.name, 'es'));

  const payload = {
    meta: {
      live: true,
      source: 'Public Export Directo Digital Extremes (ES) + WFCD Drops',
      updatedAt: new Date(now).toISOString(),
      totalCount: arcanes.length,
    },
    arcanes,
  };

  cache = { payload, fetchedAt: now };
  return payload;
}

export default async function handler(req, res) {
  try {
    const force = req.query?.refresh === '1' || req.query?.refresh === 'true';
    const payload = await getLiveArcanesPayload(force);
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
