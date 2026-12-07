// Endpoint en vivo del catálogo oficial completo de Arcanos de Warframe
// Sincronizado desde el Public Export oficial de Digital Extremes:
// - browse.wf (ExportArcanes.json + dict.es.json): nombres y efectos a Rango Máximo 100% en español oficial DE + Vosfor
// - WFCD/warframe-items (Arcanes.json): tablas de drops oficiales, rareza, imagen y Wiki

const ARCANES_EN_URL = 'https://raw.githubusercontent.com/WFCD/warframe-items/master/data/json/Arcanes.json';
const EXPORT_ARCANES_URL = 'https://browse.wf/warframe-public-export-plus/ExportArcanes.json';
const EXPORT_DICT_ES_URL = 'https://browse.wf/warframe-public-export-plus/dict.es.json';
const CACHE_TTL_MS = 60 * 60 * 1000; // 1 hora

let cache = {
  payload: null,
  fetchedAt: 0,
};

function toSlug(name = '') {
  return String(name)
    .toLowerCase()
    .replace(/&/g, 'and')
    .replace(/['’]/g, '')
    .replace(/[^a-z0-9]+/g, '_')
    .replace(/^_|_$/g, '');
}

function cleanText(str = '') {
  return String(str || '')
    .replace(/<DT_[A-Z0-9_]+>/g, '')
    .replace(/<[^>]+>/g, '')
    .replace(/\\n/g, ' · ')
    .replace(/\n+/g, ' · ')
    .replace(/\s+/g, ' ')
    .trim();
}

function dedupeEffectParts(parts) {
  const out = [];
  const seen = new Set();
  for (const raw of parts) {
    for (const seg of cleanText(raw).split(' · ')) {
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
      // Reemplazar |KEY| (insensible a mayúsculas/minúsculas, ej. |val| o |VAL|)
      const re = new RegExp(`\\|${k.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}\\|`, 'gi');
      tpl = tpl.replace(re, resolved);
    }
  }
  return tpl;
}

function resolveExportLevelStatsEs(expItem, dictEs) {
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

// Traductor legible y claro al español de cada ubicación de drop oficial de Arcanos
function formatArcaneDropEs(loc = '') {
  const s = String(loc || '').trim();
  if (!s) return s;

  // Railjack (Escaramuzas / Orphix en Próxima)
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

  // Eidolons
  if (/^Eidolon Teralyst \(Capture\)$/i.test(s)) return '🌙 Llanuras de Eidolon (Noche) · Capturar Teralista';
  if (/^Eidolon Teralyst$/i.test(s)) return '🌙 Llanuras de Eidolon (Noche) · Matar Teralista';
  if (/^Eidolon Gantulyst \(Capture\)$/i.test(s)) return '🌙 Llanuras de Eidolon (Noche) · Capturar Gantulista';
  if (/^Eidolon Gantulyst$/i.test(s)) return '🌙 Llanuras de Eidolon (Noche) · Matar Gantulista';
  if (/^Eidolon Hydrolyst \(Capture\)$/i.test(s)) return '🌙 Llanuras de Eidolon (Noche) · Capturar Hidrolista';
  if (/^Eidolon Hydrolyst$/i.test(s)) return '🌙 Llanuras de Eidolon (Noche) · Matar Hidrolista';

  // Acólitos de Camino de Acero
  const acoMatch = s.match(/^(Angst|Malice|Mania|Misery|Torment|Violence)\b/i);
  if (acoMatch) return `⚔️ Camino de Acero · Acólito ${acoMatch[1]} (cualquier misión SP)`;

  // Duviri
  if (/^Duviri Static Undercroft Portal \(Steel Path\)$/i.test(s)) return '🐉 Duviri · Portal opcional de La Cripta (Camino de Acero)';
  if (/^Duviri Static Undercroft Portal$/i.test(s)) return '🐉 Duviri · Portal opcional de La Cripta (Normal)';
  const duvTier = s.match(/^Duviri\/Endless:\s*Tier\s*(\d+)\s*\((Hard|Normal)\)$/i);
  if (duvTier) return `🐉 Duviri · El Circuito Nivel ${duvTier[1]} (${duvTier[2].toLowerCase() === 'hard' ? 'Camino de Acero' : 'Normal'})`;
  if (/^Duviri\/Endless:\s*Repeated Rewards/i.test(s)) return '🐉 Duviri · El Circuito (Recompensas repetidas Camino de Acero)';

  // Zariman
  if (/^The Holdfasts \(Cavalero\),\s*(.+)$/i.test(s)) {
    const rankMap = { neutral: 'Neutral', fallen: 'Caído', watcher: 'Vigilante', guardian: 'Guardián', seraph: 'Serafín', angel: 'Ángel' };
    const r = s.split(',')[1]?.trim() || '';
    return `🚀 Zariman (Chrysalith) · Tienda de Cavalero (Rango ${rankMap[r.toLowerCase()] || r})`;
  }
  if (/^Void Angel$/i.test(s)) return '🚀 Zariman Ten Zero · Derrotar Ángel del Vacío';
  if (/^Ravenous Void Angel$/i.test(s)) return '🚀 Zariman Ten Zero · Derrotar Ángel del Vacío Voraz';
  if (/^Thrax Centurion$/i.test(s)) return '🚀 Zariman / Lua · Centurión Thrax';
  if (/^Thrax Legatus$/i.test(s)) return '🚀 Zariman / Lua · Legatus Thrax';

  // Sanctum Anatomica / Laboratorios de Albrecht
  if (/^Mocking Whisper$/i.test(s)) return '👁️ Sanctum Anatomica (Deimos) · Susurro Burlón (Grimorio)';
  if (/^Scathing Whisper$/i.test(s)) return '👁️ Sanctum Anatomica (Deimos) · Susurro Mordaz (Grimorio)';
  if (/^The Fragmented Suzerain$/i.test(s)) return '👁️ Sanctum Anatomica (Deimos) · El Fragmentado (Asesinato Effervo)';
  if (/^Entrati Netracell Coffer/i.test(s)) return '👁️ Sanctum Anatomica (Deimos) · Cofre de Netraceldas';
  const deepArch = s.match(/^Deep Archimedea (Silver|Gold|Legendary) Rewards$/i);
  if (deepArch) {
    const tierEs = { silver: 'Plata', gold: 'Oro', legendary: 'Legendaria' }[deepArch[1].toLowerCase()] || deepArch[1];
    return `👁️ Sanctum Anatomica · Arquimedea Profunda (Recompensa ${tierEs})`;
  }

  // Warframe 1999 / Höllvania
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

  // Ascensión / Defensa Espejo / Conjunción Lua / Arbitrajes
  if (/^Sister Of Parvos \(Ascension Mode Steel Path\)$/i.test(s)) return '⬆️ Urano · Brutus (Ascensión Camino de Acero) — Hermana de Parvos';
  if (/^Sister Of Parvos \(Ascension Mode\)$/i.test(s)) return '⬆️ Urano · Brutus (Modo Ascensión) — Hermana de Parvos';
  const tyana = s.match(/^Mars\/Tyana Pass \(Defense\),\s*Rotation\s*([ABC])$/i);
  if (tyana) return `💎 Marte · Paso de Tyana (Defensa Espejo, Rotación ${tyana[1]})`;
  const circulus = s.match(/^Lua\/Circulus \(Survival\),\s*Rotation\s*([ABC])$/i);
  if (circulus) return `🌔 Lua · Circulus (Supervivencia de Conjunción, Rotación ${circulus[1]})`;
  const arb = s.match(/^Arbitrations,\s*Rotation\s*([ABC])$/i);
  if (arb) return `⚖️ Arbitrajes · Rotación ${arb[1]}`;

  // Deimos Bóvedas de Aislamiento / Arcana
  const iso = s.match(/^Deimos\/Cambion Drift \(Level (\d+ - \d+) (Arcana )?Isolation Vault\),\s*Rotation\s*([ABC])$/i);
  if (iso) {
    const kind = iso[2] ? 'Bóveda Arcana' : 'Bóveda de Aislamiento';
    return `🦠 Deimos · Deriva Cambion (${kind} Nv. ${iso[1]}, Rotación ${iso[3]})`;
  }

  // La Descendia (Infernum)
  if (/^The Descendia:/i.test(s)) {
    const sp = /\(Steel Path\)/i.test(s) ? ' (Camino de Acero)' : ' (Normal)';
    if (/Infernum 20/i.test(s)) return `🔥 La Descendia · Infernum Piso 20 (Recompensa Triple)${sp}`;
    if (/Infernum 6 and 13/i.test(s)) return `🔥 La Descendia · Infernum Pisos 6 y 13${sp}`;
    return `🔥 La Descendia${sp}`;
  }

  // Contratos de Nokko
  const nokko = s.match(/^Nokko:\s*(.+?)(?:\s*Rewards)?\s*(\(Steel Path\))?,\s*Rotation\s*([ABC])$/i);
  if (nokko) {
    const sp = nokko[2] ? ' · Camino de Acero' : '';
    return `🍄 Contratos de Nokko · ${nokko[1].trim()}${sp} (Rotación ${nokko[3]})`;
  }

  // Sindicatos (Cetus / Fortuna)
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

// Genera una guía clara y directa en español de CÓMO y DÓNDE conseguir el arcano + su categoría de fuente
function buildArcaneSourceGuide(arcaneEn, rawDrops, distillVosfor) {
  const locs = rawDrops.map((d) => String(d.location || ''));
  const joined = locs.join(' | ');
  const name = String(arcaneEn.name || '');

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

  const headers = { 'User-Agent': 'warframe-utility/1.0 (official-arcanes)', Accept: 'application/json' };
  const [resEn, resExp, resDict] = await Promise.allSettled([
    fetch(ARCANES_EN_URL, { headers, signal: AbortSignal.timeout(12000) }),
    fetch(EXPORT_ARCANES_URL, { headers, signal: AbortSignal.timeout(12000) }),
    fetch(EXPORT_DICT_ES_URL, { headers, signal: AbortSignal.timeout(12000) }),
  ]);

  let enList = null;
  let expArcanes = null;
  let dictEs = null;

  if (resEn.status === 'fulfilled' && resEn.value.ok) {
    try { enList = await resEn.value.json(); } catch {}
  }
  if (resExp.status === 'fulfilled' && resExp.value.ok) {
    try { expArcanes = await resExp.value.json(); } catch {}
  }
  if (resDict.status === 'fulfilled' && resDict.value.ok) {
    try { dictEs = await resDict.value.json(); } catch {}
  }

  if (!Array.isArray(enList) || !enList.length) {
    if (cache.payload) return { ...cache.payload, _cached: true };
    throw new Error('No se pudo descargar el catálogo oficial de arcanos');
  }

  const seen = new Set();
  const arcanes = [];
  for (const a of enList) {
    if (!a || !a.name) continue;
    // Filtrar arcanos internos/obsoletos sin efecto ni drops (ej. Arcane Defense / Liquid sin stats)
    const hasStats = Array.isArray(a.levelStats) && a.levelStats.length > 0;
    const hasDrops = Array.isArray(a.drops) && a.drops.length > 0;
    if (!hasStats && !hasDrops && !a.effect && !a.description) continue;

    const key = a.name.toLowerCase().trim();
    if (seen.has(key)) continue;
    seen.add(key);

    const expItem = (a.uniqueName && expArcanes) ? expArcanes[a.uniqueName] : null;
    const nameEn = a.name;
    const nameEs = (expItem?.name && dictEs?.[expItem.name]) ? dictEs[expItem.name] : nameEn;
    const tradable = a.tradable !== false;
    const slug = tradable ? toSlug(nameEn) : null;

    // Efecto a Rango Máximo 100% en español oficial de Digital Extremes (sin duplicar "+1 Revivir Arcano")
    const effectEs = resolveExportLevelStatsEs(expItem, dictEs);
    const fallbackStats = Array.isArray(a.levelStats) && a.levelStats.length
      ? dedupeEffectParts(a.levelStats[a.levelStats.length - 1]?.stats || [])
      : cleanText(a.effect || a.description || '');
    const effect = effectEs || fallbackStats;

    const rawDrops = (a.drops || []).filter((d) => d && d.location);
    const seenLoc = new Set();
    const drops = [];
    for (const d of rawDrops.sort((x, y) => (Number(y.chance) || 0) - (Number(x.chance) || 0))) {
      const locRaw = String(d.location).trim();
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

    const guide = buildArcaneSourceGuide(a, rawDrops, expItem?.distillPointValue);
    const maxRank = Number.isFinite(expItem?.fusionLimit)
      ? expItem.fusionLimit
      : (Array.isArray(a.levelStats) && a.levelStats.length ? a.levelStats.length - 1 : 5);

    arcanes.push({
      name: nameEn,
      es: nameEs !== nameEn ? nameEs : undefined,
      slug: slug || undefined,
      tradable,
      rarity: a.rarity || 'Rare',
      type: a.type || 'Arcane',
      img: a.imageName || undefined,
      max: maxRank,
      effect: effect || undefined,
      sourceKey: guide.sourceKey,
      sourceLabel: guide.sourceLabel,
      how: guide.how,
      vosfor: guide.vosfor,
      drops,
      wiki: a.wikiaUrl || undefined,
    });
  }

  arcanes.sort((a, b) => (a.es || a.name).localeCompare(b.es || b.name, 'es'));

  const payload = {
    meta: {
      live: true,
      source: 'Public Export Oficial DE (ES) + WFCD Drops',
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
