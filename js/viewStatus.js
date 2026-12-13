import { $, $$, esc, D, P, img, imgM, imgC, fmt, plat, platBtn, price, chance, rar, slugImg, srcList, modImg, debounce, norm, t } from './util.js';
import { TYPE_ES, translateNode, MODE_ES } from './lang.js';

// Calcula la cuenta regresiva en formato legible (ej. "42m 15s" o "1h 5m 20s")
export function formatCountdown(expiryIso, mode = 'end') {
  if (!expiryIso) return '';
  const diff = new Date(expiryIso).getTime() - Date.now();
  if (diff <= 0) return mode === 'start' ? '🔴 ¡En vivo / Actualizando!' : 'Expirado / Actualizando';
  const s = Math.floor((diff / 1000) % 60);
  const m = Math.floor((diff / 60000) % 60);
  const h = Math.floor((diff / 3600000) % 24);
  const d = Math.floor(diff / 86400000);
  if (d > 0) return `${d}d ${h}h ${m}m ${s}s`;
  if (h > 0) return `${h}h ${m}m ${s}s`;
  return `${m}m ${s}s`;
}

// ============================================================================
// DETECCIÓN Y DIFERENCIACIÓN DE CASCADA DEL VACÍO: SISTEMA TAU vs ZARIMAN
// ============================================================================
export function isTauFissure(f) {
  if (!f) return false;
  if (f.isTau === true || f.system === 'Tau') return true;
  const hay = `${f.node || ''} ${f.nodeKey || ''}`;
  return /\b(taunode\d+|fornax|perita|tau)\b/i.test(hay);
}

export function isVoidCascadeFissure(f) {
  if (!f) return false;
  const mt = `${f.missionType || ''} ${f.missionTypeKey || ''}`;
  const nd = `${f.node || ''} ${f.nodeKey || ''}`;
  return /cascade|cascada/i.test(mt) || /tuvul|taunode104/i.test(nd);
}

export function getCascadeZoneMeta(f) {
  const isTau = isTauFissure(f);
  if (isTau) {
    return {
      isTau: true,
      zoneKey: 'tau',
      shortLabel: 'TAU',
      fullLabel: 'Sistema Tau (Fornax)',
      badgeHtml: '<span class="badge-tau-zone">🌌 SISTEMA TAU · FORNAX</span>',
      shortBadgeHtml: '<span class="badge-tau-zone sm">🌌 TAU</span>',
      cardCls: 'is-tau-cascade',
      icon: '🌌',
      spNote: 'Cascada del Vacío del Sistema Tau (Fornax) — diferente de la Zariman clásica. ¡Ideal para abrir reliquias Omnia y farmear recompensas de Tau + Esencia de Acero!',
      normalNote: 'Cascada del Vacío en el Sistema Tau (Fornax · Modo Normal). Variante distinta a la Zariman clásica.',
    };
  }
  return {
    isTau: false,
    zoneKey: 'zariman',
    shortLabel: 'ZARIMAN',
    fullLabel: 'Zariman (Comunas Tuvul)',
    badgeHtml: '<span class="badge-zariman-zone">🚀 ZARIMAN · COMUNAS TUVUL</span>',
    shortBadgeHtml: '<span class="badge-zariman-zone sm">🚀 ZARIMAN</span>',
    cardCls: 'is-zariman-cascade',
    icon: '🚀',
    spNote: 'Cascada del Vacío clásica en la Zariman Ten Zero — el método clásico para quemar reliquias a máxima velocidad, acumular Esencia de Acero y Arcanos de Zariman.',
    normalNote: 'Cascada del Vacío clásica en la Zariman Ten Zero (Modo Normal) para abrir reliquias y farmear reputación de Los Inquebrantables / Arcanos.',
  };
}

export function renderCascadeBannersHtml(ws, { asLink = false } = {}) {
  const now = Date.now();
  const activeFissures = (ws?.fissures || []).filter((f) => f.expiry && new Date(f.expiry).getTime() > now);
  const cascades = activeFissures.filter(isVoidCascadeFissure);

  // Priorizar Camino de Acero; si hay en distintos sistemas (Tau y Zariman) mostrar ambos claramente separados
  const spList = cascades.filter((f) => f.isHard);
  const normalList = cascades.filter((f) => !f.isHard);

  // Si hay alguna en SP, mostrar todas las SP activas (ej. Zariman SP + Tau SP); si solo hay normal, mostrar las normales
  // Además, si hay SP en un sistema y Normal en el otro, mostrar la SP + nota/tarjeta de la otra
  let toShow = spList.length ? spList.slice() : normalList.slice();
  if (spList.length && normalList.length) {
    const spZones = new Set(spList.map((f) => getCascadeZoneMeta(f).zoneKey));
    for (const nf of normalList) {
      if (!spZones.has(getCascadeZoneMeta(nf).zoneKey)) {
        toShow.push(nf);
      }
    }
  }

  // Ordenar: Camino de Acero primero, luego Zariman / Tau
  toShow.sort((a, b) => Number(Boolean(b.isHard)) - Number(Boolean(a.isHard)));

  const wrapStart = asLink
    ? (cls) => `<a href="#/status" class="featured-mission-card ${cls}" style="text-decoration:none; color:inherit; display:flex;">`
    : (cls) => `<div class="featured-mission-card ${cls}">`;
  const wrapEnd = asLink ? '</a>' : '</div>';

  if (!toShow.length) {
    return `${wrapStart('cascade-inactive')}
      <div class="sb-icon">⏸️</div>
      <div class="sb-info">
        <div class="sb-tag-row">
          <span class="badge">ESTADO: EN ESPERA</span>
          <span class="badge-zariman-zone sm">🚀 ZARIMAN</span>
          <span class="badge-tau-zone sm">🌌 TAU</span>
        </div>
        <h3>Cascada del Vacío (Zariman / Tau): Inactiva en este momento</h3>
        <p class="small muted">No hay fisura activa de Cascada del Vacío ni en Zariman ni en el Sistema Tau (Fornax). El aviso se activará automáticamente indicando si corresponde a Zariman o a Tau.</p>
      </div>
    ${wrapEnd}`;
  }

  return `<div class="cascade-banners-stack">${toShow.map((f) => {
    const meta = getCascadeZoneMeta(f);
    const isSp = Boolean(f.isHard);
    const nodeEs = translateNode(f.node || '');
    const cls = `${isSp ? 'cascade-active' : 'cascade-normal'} ${meta.cardCls}`;
    const titlePrefix = meta.isTau ? '🌌 Cascada del Vacío de TAU' : '🌀 Cascada del Vacío (Zariman)';
    return `${wrapStart(cls)}
      <div class="sb-icon">${meta.isTau ? '🌌' : isSp ? '🔥' : '🌀'}</div>
      <div class="sb-info">
        <div class="sb-tag-row">
          <span class="badge ${isSp ? 'vault' : 'ok'} pulse-badge">⚡ ¡ACTIVA AHORA!</span>
          ${meta.badgeHtml}
          <span class="badge ${isSp ? 'vault' : 'ok'}">${isSp ? '⚔️ CAMINO DE ACERO (STEEL PATH)' : '🛡️ MODO NORMAL'}</span>
          <span class="relic-badge ${esc(f.tier)}">${esc(f.tier)}</span>
        </div>
        <h2>${titlePrefix}: ${isSp ? 'Camino de Acero' : 'Modo Normal'}</h2>
        <p><b>Sistema:</b> ${esc(meta.fullLabel)} · <b>Nodo:</b> ${esc(nodeEs)} · <b>Facción:</b> ${esc(f.enemy || 'Enemigos')}</p>
        <p class="small muted">${esc(isSp ? meta.spNote : meta.normalNote)}</p>
      </div>
      <div class="sb-timer-box">
        <span class="small muted">Tiempo restante:</span>
        <span class="countdown-large" data-expiry="${esc(f.expiry)}">${formatCountdown(f.expiry)}</span>
      </div>
    ${wrapEnd}`;
  }).join('')}</div>`;
}

// ============================================================================
// MOTOR DE FECHAS Y HORARIOS EXACTOS DE TWITCH DROPS PARA CHILE (America/Santiago)
// ============================================================================
export const CHILE_TZ = 'America/Santiago';
const DE_TZ = 'America/Toronto'; // Digital Extremes (Eastern Time: EST/EDT)

function capitalize(str = '') {
  return str ? str.charAt(0).toUpperCase() + str.slice(1) : '';
}

function getZonedDateParts(date, timeZone) {
  const parts = new Intl.DateTimeFormat('en-US', {
    timeZone,
    year: 'numeric', month: '2-digit', day: '2-digit',
    weekday: 'short',
    hour: '2-digit', minute: '2-digit', second: '2-digit',
    hourCycle: 'h23'
  }).formatToParts(date);
  const map = {};
  for (const p of parts) if (p.type !== 'literal') map[p.type] = p.value;
  const wdMap = { Sun: 0, Mon: 1, Tue: 2, Wed: 3, Thu: 4, Fri: 5, Sat: 6 };
  return {
    year: Number(map.year),
    month: Number(map.month),
    day: Number(map.day),
    weekday: wdMap[map.weekday],
    hour: Number(map.hour),
    minute: Number(map.minute),
    second: Number(map.second),
  };
}

function addCalendarDays(year, month, day, deltaDays) {
  const d = new Date(Date.UTC(year, month - 1, day + deltaDays));
  return { year: d.getUTCFullYear(), month: d.getUTCMonth() + 1, day: d.getUTCDate() };
}

function zonedTimeToUtc(year, month, day, hour, minute, timeZone = DE_TZ) {
  const utcGuess = Date.UTC(year, month - 1, day, hour, minute, 0);
  const partsOf = (ms) => {
    const p = getZonedDateParts(new Date(ms), timeZone);
    return Date.UTC(p.year, p.month - 1, p.day, p.hour, p.minute, p.second);
  };
  let ms = utcGuess - (partsOf(utcGuess) - utcGuess);
  ms = ms - (partsOf(ms) - utcGuess);
  return new Date(ms);
}

export function formatChileDateTime(isoOrDate, nowMs = Date.now()) {
  if (!isoOrDate) return null;
  const d = isoOrDate instanceof Date ? isoOrDate : new Date(isoOrDate);
  if (Number.isNaN(d.getTime())) return null;

  const weekday = capitalize(new Intl.DateTimeFormat('es-CL', { timeZone: CHILE_TZ, weekday: 'long' }).format(d));
  const weekdayShort = capitalize(new Intl.DateTimeFormat('es-CL', { timeZone: CHILE_TZ, weekday: 'short' }).format(d).replace(/\.$/, ''));
  const dayNum = new Intl.DateTimeFormat('es-CL', { timeZone: CHILE_TZ, day: 'numeric' }).format(d);
  const monthLong = new Intl.DateTimeFormat('es-CL', { timeZone: CHILE_TZ, month: 'long' }).format(d);
  const monthShort = new Intl.DateTimeFormat('es-CL', { timeZone: CHILE_TZ, month: 'short' }).format(d).replace(/\.$/, '');
  const year = new Intl.DateTimeFormat('es-CL', { timeZone: CHILE_TZ, year: 'numeric' }).format(d);
  const time24 = new Intl.DateTimeFormat('es-CL', {
    timeZone: CHILE_TZ,
    hour: '2-digit', minute: '2-digit',
    hourCycle: 'h23'
  }).format(d);

  const targetCL = getZonedDateParts(d, CHILE_TZ);
  const nowCL = getZonedDateParts(new Date(nowMs), CHILE_TZ);
  const tomorrowCL = addCalendarDays(nowCL.year, nowCL.month, nowCL.day, 1);

  let relativeDay = '';
  if (targetCL.year === nowCL.year && targetCL.month === nowCL.month && targetCL.day === nowCL.day) {
    relativeDay = 'HOY';
  } else if (targetCL.year === tomorrowCL.year && targetCL.month === tomorrowCL.month && targetCL.day === tomorrowCL.day) {
    relativeDay = 'MAÑANA';
  }

  return {
    weekday,
    weekdayShort,
    dateOnly: `${weekday} ${dayNum} de ${monthLong} de ${year}`,
    dateNoYear: `${weekday} ${dayNum} de ${monthLong}`,
    shortDate: `${weekdayShort} ${dayNum} ${monthShort}`,
    time24,
    timeStr: `${time24} hrs`,
    full: `${weekday} ${dayNum} de ${monthLong} de ${year} · ${time24} hrs (Chile)`,
    compact: `${weekdayShort} ${dayNum} ${monthShort} · ${time24} hrs`,
    relativeDay,
  };
}

export function formatChileTimeRange(startIso, endIso) {
  const s = formatChileDateTime(startIso);
  if (!s) return '';
  if (endIso) {
    const diffH = (new Date(endIso).getTime() - new Date(startIso).getTime()) / 3600000;
    if (diffH > 0 && diffH <= 8) {
      const e = formatChileDateTime(endIso);
      if (e) return `${s.time24} – ${e.time24} hrs (Hora de Chile)`;
    }
  }
  return `${s.time24} hrs (Hora de Chile)`;
}

function getNextWeeklyEtStream(targetWeekday, etHour, etMinute, durationHours, nowMs = Date.now()) {
  const torNow = getZonedDateParts(new Date(nowMs), DE_TZ);
  let diff = (targetWeekday - torNow.weekday + 7) % 7;
  let cal = addCalendarDays(torNow.year, torNow.month, torNow.day, diff);
  let start = zonedTimeToUtc(cal.year, cal.month, cal.day, etHour, etMinute, DE_TZ);
  let end = new Date(start.getTime() + durationHours * 3600000);
  if (end.getTime() <= nowMs) {
    cal = addCalendarDays(torNow.year, torNow.month, torNow.day, diff + 7);
    start = zonedTimeToUtc(cal.year, cal.month, cal.day, etHour, etMinute, DE_TZ);
    end = new Date(start.getTime() + durationHours * 3600000);
  }
  return {
    startIso: start.toISOString(),
    endIso: end.toISOString(),
    isLive: nowMs >= start.getTime() && nowMs < end.getTime(),
  };
}

function getNextLastFridayEtStream(etHour, etMinute, durationHours, nowMs = Date.now()) {
  const torNow = getZonedDateParts(new Date(nowMs), DE_TZ);
  const lastFriday = (y, m) => {
    const lastDay = new Date(Date.UTC(y, m, 0));
    const offset = (lastDay.getUTCDay() - 5 + 7) % 7;
    return { year: y, month: m, day: lastDay.getUTCDate() - offset };
  };
  let y = torNow.year;
  let m = torNow.month;
  let cal = lastFriday(y, m);
  let start = zonedTimeToUtc(cal.year, cal.month, cal.day, etHour, etMinute, DE_TZ);
  let end = new Date(start.getTime() + durationHours * 3600000);
  if (end.getTime() <= nowMs) {
    m = m === 12 ? 1 : m + 1;
    if (m === 1) y += 1;
    cal = lastFriday(y, m);
    start = zonedTimeToUtc(cal.year, cal.month, cal.day, etHour, etMinute, DE_TZ);
    end = new Date(start.getTime() + durationHours * 3600000);
  }
  return {
    startIso: start.toISOString(),
    endIso: end.toISOString(),
    isLive: nowMs >= start.getTime() && nowMs < end.getTime(),
  };
}

export function translateStreamTitle(msg) {
  if (!msg) return 'Transmisión Oficial de Warframe';
  let es = msg;
  es = es.replace(/Community Stream & Twitch Drop Schedule/i, 'Calendario de Directos Comunitarios y Twitch Drops');
  es = es.replace(/Community Stream Schedule/i, 'Calendario de Directos Comunitarios');
  es = es.replace(/Twitch Drop Schedule/i, 'Calendario de Recompensas de Twitch');
  es = es.replace(/Coming Soon:\s*/i, 'Próximamente: ');
  es = es.replace(/Devstream/i, 'Devstream');
  es = es.replace(/Prime Time/i, 'Prime Time');
  es = es.replace(/Tau Part Two/i, 'Tau (Parte 2)');
  es = es.replace(/Tau Part One/i, 'Tau (Parte 1)');
  es = es.replace(/Warframe: Tau Coming in December/i, 'Warframe: Tau llega en diciembre');
  return es;
}

export function getTwitchStreamAlerts(state) {
  if (!state || !state.news) return [];
  const now = Date.now();
  return (state.news || []).filter((n) => {
    const msg = n.message || '';
    const isRecap = /overview|recap|read now|resumen|leer ahora/i.test(msg);
    const isStream = n.stream === true ||
      /stream|twitch|drop|devstream|prime time|emisi[oó]n tenno/i.test(msg) ||
      /stream|twitch|drop/i.test(n.link || '');
    if (!isStream) return false;
    if (n.activation) {
      const endMs = n.expiry ? new Date(n.expiry).getTime() : new Date(n.activation).getTime() + 2 * 3600000;
      return endMs > now;
    }
    if (n.expiry) return new Date(n.expiry).getTime() > now;
    if (isRecap) return false;
    const pubDate = n.date ? new Date(n.date).getTime() : 0;
    return pubDate > 0 && (now - pubDate) < 3 * 86400000;
  });
}

// Construye el calendario unificado en Hora de Chile (API oficial + horario semanal fijo de DE)
export function getTwitchDropsSchedule(state, nowMs = Date.now()) {
  const alerts = getTwitchStreamAlerts(state);

  // Clasificar estrictamente qué es una TRANSMISIÓN REAL (<= 8h) vs una CAMPAÑA prolongada (ej. 14 días de badges/drops)
  const isRealLiveStreamAlert = (a) => {
    if (!a || !a.activation) return false;
    const msg = `${a.message || ''} ${a.translations?.es || ''} ${a.link || ''}`;
    const isCampaignText = /\b(campaign|campa[ñn]a|chat badge|badge|insignia|giveaway|sorteo|contest|concurso)\b/i.test(msg);
    const startMs = new Date(a.activation).getTime();
    const endMs = a.expiry ? new Date(a.expiry).getTime() : startMs + 2 * 3600000;
    const durationMs = endMs - startMs;
    // Una transmisión real dura como máximo ~8 horas (nunca días enteros)
    if (!Number.isFinite(startMs) || durationMs <= 0 || durationMs > 8 * 3600000) return false;
    if (a.stream === true) return true;
    if (isCampaignText) return false;
    return /\b(devstream|prime time|emisi[oó]n tenno|devshort|tennolive|livestream)\b/i.test(msg);
  };

  const apiStreamAlerts = alerts.filter(isRealLiveStreamAlert);
  const apiCampaigns = alerts.filter((a) => !isRealLiveStreamAlert(a) && (!a.expiry || new Date(a.expiry).getTime() > nowMs));
  const primaryCampaign = apiCampaigns[0] || alerts.find((a) => a.link) || null;
  const forumLink = primaryCampaign?.link || alerts.find((a) => a.link)?.link || '';

  const apiStreams = apiStreamAlerts
    .map((a) => {
      const startMs = new Date(a.activation).getTime();
      const endMs = a.expiry ? new Date(a.expiry).getTime() : startMs + 2 * 3600000;
      const title = a.translations?.es || translateStreamTitle(a.message);
      const isSpanish = /español|emisi[oó]n|international/i.test(title + ' ' + (a.message || ''));
      const isDevstream = /devstream/i.test(title + ' ' + (a.message || ''));
      const isPrimeTime = /prime time/i.test(title + ' ' + (a.message || ''));
      return {
        id: `api-${a.id || startMs}`,
        kind: isDevstream ? 'devstream' : isSpanish ? 'emision' : isPrimeTime ? 'primetime' : 'special',
        title,
        rawMessage: a.message || '',
        channelName: isSpanish ? 'Twitch Español (warframeinternational)' : 'Twitch Oficial (warframe)',
        channelUrl: isSpanish ? 'https://www.twitch.tv/warframeinternational' : 'https://www.twitch.tv/warframe',
        forumLink: a.link || forumLink,
        reward: isDevstream
          ? 'Recompensa especial de Devstream (Forma Umbra, Catalizador/Reactor Orokin, Riven o Warframe).'
          : isSpanish
            ? '1x Bolsa de Regalos de la Comunidad (ver 45 min).'
            : 'Drops de la Comunidad oficiales (hasta 3 recompensas según tiempo visto).',
        startIso: new Date(startMs).toISOString(),
        endIso: new Date(endMs).toISOString(),
        isLive: nowMs >= startMs && nowMs < endMs,
        confirmed: true,
        sourceLabel: 'Confirmado por Warframe',
      };
    })
    .filter((s) => new Date(s.endIso).getTime() > nowMs);

  // Horarios fijos semanales oficiales de Digital Extremes (convertidos automáticamente desde ET -> Chile)
  const emisionTiming = getNextWeeklyEtStream(3, 15, 0, 1, nowMs); // Miércoles 3:00 PM ET (1h)
  const primeTimeTiming = getNextWeeklyEtStream(4, 18, 0, 2, nowMs); // Jueves 6:00 PM ET (2h)
  const devstreamTiming = getNextLastFridayEtStream(14, 0, 1, nowMs); // Último Viernes 2:00 PM ET (1h)

  const emisionStream = {
    id: 'weekly-emision',
    kind: 'emision',
    title: 'Emisión Tenno (Español)',
    channelName: 'Twitch Español (warframeinternational)',
    channelUrl: 'https://www.twitch.tv/warframeinternational',
    forumLink,
    reward: '1x Bolsa de Regalos de la Comunidad por ver 45 minutos.',
    etLabel: 'Miércoles · 3:00 PM ET',
    ...emisionTiming,
    confirmed: false,
    sourceLabel: 'Horario Semanal Oficial',
  };

  const primeTimeStream = {
    id: 'weekly-primetime',
    kind: 'primetime',
    title: 'Prime Time (Oficial)',
    channelName: 'Twitch Oficial (warframe)',
    channelUrl: 'https://www.twitch.tv/warframe',
    forumLink,
    reward: 'Drops de la Comunidad (hasta 2-3 premios por ver 45–90 minutos).',
    etLabel: 'Jueves · 6:00 PM ET',
    ...primeTimeTiming,
    confirmed: false,
    sourceLabel: 'Horario Semanal Oficial',
  };

  const devstreamEstimate = {
    id: 'monthly-devstream',
    kind: 'devstream',
    title: 'Devstream Oficial (Desarrolladores)',
    channelName: 'Twitch Oficial (warframe)',
    channelUrl: 'https://www.twitch.tv/warframe',
    forumLink,
    reward: 'Forma Umbra, Catalizadores/Reactores Orokin, Rivens velados o Warframes.',
    etLabel: 'Último Viernes del Mes · 2:00 PM ET',
    ...devstreamTiming,
    confirmed: false,
    estimated: true,
    sourceLabel: 'Estimado Mensual (confirmar en foro)',
  };

  // Combinar API + semanal evitando duplicados (±6 horas en el mismo canal)
  const upcoming = [...apiStreams];
  for (const sched of [emisionStream, primeTimeStream]) {
    const schedMs = new Date(sched.startIso).getTime();
    const dup = upcoming.find((u) =>
      u.channelUrl === sched.channelUrl &&
      Math.abs(new Date(u.startIso).getTime() - schedMs) < 6 * 3600000
    );
    if (!dup) upcoming.push(sched);
  }

  // Ordenar: primero en vivo, luego por fecha de inicio más próxima
  upcoming.sort((a, b) => {
    if (a.isLive !== b.isLive) return a.isLive ? -1 : 1;
    return new Date(a.startIso).getTime() - new Date(b.startIso).getTime();
  });

  // Para la tarjeta de cada stream fijo, preferir el confirmado de la API si existe
  const emisionCard = upcoming.find((u) => u.kind === 'emision') || emisionStream;
  const primeTimeCard = upcoming.find((u) => u.kind === 'primetime') || primeTimeStream;
  const devstreamCard = apiStreams.find((u) => u.kind === 'devstream') || devstreamEstimate;

  return {
    alerts,
    apiCampaigns,
    primaryCampaign,
    forumLink,
    upcoming,
    nextStream: upcoming[0] || emisionStream,
    followingStream: upcoming[1] || null,
    cards: {
      emision: emisionCard,
      primetime: primeTimeCard,
      devstream: devstreamCard,
    },
  };
}

export function resolveClientArbitration(data) {
  if (!data) return data;
  if (!data.arbitration || data.arbitration.node === 'SolNode000' || data.arbitration.expired) {
    const nowSec = Math.floor(Date.now() / 1000);
    const hourSec = nowSec - (nowSec % 3600);
    const expirySec = hourSec + 3600;
    const match = D.arbySchedule ? D.arbySchedule[hourSec] : null;
    data.arbitration = {
      node: match?.node || 'Mapa Estelar',
      type: match?.type || 'Misión Infinita',
      enemy: match?.enemy || 'Enemigos',
      activation: new Date(hourSec * 1000).toISOString(),
      expiry: new Date(expirySec * 1000).toISOString(),
      expired: false,
      resolved: !!match,
    };
  }
  return data;
}

export async function fetchWorldState() {
  // 1. Intentar primero con el servidor local/backend
  try {
    const res = await fetch('/api/worldstate');
    if (res.ok) {
      const data = await res.json();
      if (data && (data.fissures || data.alerts || data.maintenance)) {
        return resolveClientArbitration(data);
      }
    }
  } catch (e) {
    console.warn('Backend worldstate fallo, intentando llamada directa...', e);
  }

  // 2. Fallback infalible: llamada directa con CORS desde el navegador del usuario si backend falló
  try {
    const r1 = await fetch('https://api.warframestat.us/pc?language=es', { mode: 'cors' });
    if (r1.ok) {
      const j = await r1.json();
      return resolveClientArbitration(j);
    }
  } catch (e) {
    // Falla directa esperada si api.warframestat.us está fuera de línea
  }

  try {
    const r2 = await fetch('https://api.warframestat.us/pc', { mode: 'cors' });
    if (r2.ok) {
      const j = await r2.json();
      return resolveClientArbitration(j);
    }
  } catch (e) {}

  // 3. Fallback seguro sin lanzar excepciones que interrumpan la UI
  return resolveClientArbitration({
    fissures: [],
    alerts: [],
    events: [],
    voidTrader: { active: false },
    arbitration: {},
    maintenance: true
  });
}

export function worldStateView(root) {
  root.innerHTML = `
    <section class="page-head">
      <h1>⚡ Estado del Mundo en Tiempo Real</h1>
      <p>Actualización en directo desde <b>Warframe Status API</b> con auto-recarga periódica y temporizadores segundo a segundo: Alertas, Regalos de Lotus, Cascada del Vacío SP, Arbitrajes, Fisuras, Baro Ki'Teer y Ciclos.</p>
    </section>

    <!-- ALERTA DESTACADA: CASCADA DEL VACÍO (STEEL PATH / OMNIA) -->
    <div id="cascade-highlight-box">
      <div class="featured-mission-card cascade-inactive" style="opacity:0.8">
        <div class="sb-icon">🌀</div>
        <div class="sb-info">
          <h3>Consultando estado de Cascada del Vacío en tiempo real…</h3>
          <p class="small muted">Verificando fisuras activas en Zariman y Camino de Acero...</p>
        </div>
      </div>
    </div>

    <!-- ALERTA DESTACADA: REGALO DE LOTUS / ALERTAS ESPECIALES -->
    <div id="lotus-highlight-box"></div>

    <!-- ALERTA DESTACADA: TRANSMISIONES Y TWITCH DROPS OFICIALES -->
    <div id="twitch-highlight-box"></div>

    <div class="toolbar">
      <div class="seg wrap" id="statusseg">
        <button data-v="fissures" class="on">🔥 Fisuras del Vacío</button>
        <button data-v="alerts">🎁 Alertas & Eventos</button>
        <button data-v="streams">🟣 Twitch Drops & Directos</button>
        <button data-v="cycles">🌍 Ciclos de Mundo</button>
        <button data-v="trader">🪙 Baro Ki'Teer</button>
        <button data-v="steelpath">⚔️ Camino de Acero & Caza de Arcontes</button>
      </div>
      <div class="sync-indicator">
        <span class="live-pulse"></span>
        <span class="muted small" id="sync-time">Sincronizando...</span>
      </div>
      <button class="btn ghost" id="ref-status">🔄 Actualizar ahora</button>
    </div>
    <div class="status-content"><div class="notice">Consultando estado del juego en tiempo real…</div></div>
  `;

  const hashQuery = location.hash.split('?')[1] || '';
  const initialTabParam = new URLSearchParams(hashQuery).get('tab');
  let tab = ['fissures', 'alerts', 'streams', 'cycles', 'trader', 'steelpath'].includes(initialTabParam)
    ? initialTabParam
    : 'fissures';
  if (tab !== 'fissures') {
    $$('#statusseg button', root).forEach((b) => b.classList.toggle('on', b.dataset.v === tab));
  }
  let state = null;
  let timerInterval = null;
  let autoFetchInterval = null;

  // Filtros de Fisuras del Vacío
  let fissureTier = 'all';
  let fissureType = 'all';
  let fissureFastOnly = false;
  let fissureMode = 'all';

  function isFissureFast(mType = '') {
    return /capture|captura|extermination|exterminate|exterminio/i.test(mType);
  }

  function isFissureDefense(mType = '') {
    return /defense|defensa/i.test(mType) && !/mobile/i.test(mType);
  }

  function translateMissionType(mType = '') {
    const low = (mType || '').toLowerCase();
    if (/capture/i.test(low)) return 'Captura';
    if (/extermination|exterminate/i.test(low)) return 'Exterminio';
    if (/mobile defense/i.test(low)) return 'Defensa Móvil';
    if (/defense/i.test(low)) return 'Defensa';
    if (/survival/i.test(low)) return 'Supervivencia';
    if (/interception/i.test(low)) return 'Intercepción';
    if (/spy/i.test(low)) return 'Espionaje';
    if (/rescue/i.test(low)) return 'Rescate';
    if (/sabotage/i.test(low)) return 'Sabotaje';
    if (/disruption/i.test(low)) return 'Interrupción';
    if (/excavation/i.test(low)) return 'Excavación';
    if (/skirmish/i.test(low)) return 'Escaramuza';
    if (/void cascade|cascade/i.test(low)) return 'Cascada del Vacío';
    if (/convoy/i.test(low)) return 'Defensa de Convoy';
    if (/void flood|flood/i.test(low)) return 'Inundación del Vacío';
    if (/void armageddon|armageddon/i.test(low)) return 'Armagedón del Vacío';
    if (/alchemy/i.test(low)) return 'Alquimia';
    if (/assault/i.test(low)) return 'Asalto';
    if (/hijack/i.test(low)) return 'Secuestro';
    return mType || 'Misión';
  }

  function translateFaction(enemy = '') {
    const low = (enemy || '').toLowerCase();
    if (/grineer/i.test(low)) return { name: 'Grineer', icon: '🔴', cls: 'grineer' };
    if (/corpus/i.test(low)) return { name: 'Corpus', icon: '🔵', cls: 'corpus' };
    if (/infested|infestation/i.test(low)) return { name: 'Infestados', icon: '🟢', cls: 'infested' };
    if (/corrupted|orokin/i.test(low)) return { name: 'Corruptos', icon: '🟡', cls: 'corrupted' };
    if (/murmur/i.test(low)) return { name: 'Murmullo', icon: '🟣', cls: 'murmur' };
    if (/crossfire/i.test(low)) return { name: 'Fuego Cruzado', icon: '⚔️', cls: 'crossfire' };
    if (/narmer/i.test(low)) return { name: 'Narmer', icon: '🟠', cls: 'narmer' };
    return { name: enemy || 'Desconocido', icon: '👾', cls: 'unknown' };
  }

  async function loadState(silent = false) {
    if (!silent) {
      $('.status-content', root).innerHTML = `<div class="notice">Cargando datos del servidor de Warframe…</div>`;
    }
    try {
      state = await fetchWorldState();
      const syncHourCL = new Intl.DateTimeFormat('es-CL', {
        timeZone: CHILE_TZ,
        hour: '2-digit', minute: '2-digit', second: '2-digit',
        hourCycle: 'h23'
      }).format(new Date());
      $('#sync-time', root).textContent = state.maintenance ? 'Reconectando con Warframe Status…' : `Actualizado: ${syncHourCL} hrs (Chile)`;
      drawBanners();
      draw();
    } catch (e) {
      if (!silent) {
        $('.status-content', root).innerHTML = `<div class="notice">No se pudo obtener el estado en vivo: ${esc(e.message)}</div>`;
      }
    }
  }

  function updateTimers() {
    const now = Date.now();
    $$('[data-expiry]', root).forEach((el) => {
      const exp = el.dataset.expiry;
      if (exp) {
        el.textContent = formatCountdown(exp, el.dataset.mode || 'end');
        const diff = new Date(exp).getTime() - now;
        const badge = el.closest('.countdown-badge');
        if (badge) {
          if (diff <= 10 * 60 * 1000 && diff > 0) {
            badge.classList.add('expiring-soon');
          } else {
            badge.classList.remove('expiring-soon');
          }
        }
      }
    });
  }

  function drawBanners() {
    let cascadeBox = $('#cascade-highlight-box', root);
    let lotusBox = $('#lotus-highlight-box', root);
    let twitchBox = $('#twitch-highlight-box', root);

    // Failsafe: Si no existen en root, los inyectamos automáticamente antes de toolbar
    if (!cascadeBox || !lotusBox || !twitchBox) {
      const toolbar = $('.toolbar', root);
      if (toolbar && toolbar.parentNode) {
        if (!cascadeBox) {
          cascadeBox = document.createElement('div');
          cascadeBox.id = 'cascade-highlight-box';
          toolbar.parentNode.insertBefore(cascadeBox, toolbar);
        }
        if (!lotusBox) {
          lotusBox = document.createElement('div');
          lotusBox.id = 'lotus-highlight-box';
          toolbar.parentNode.insertBefore(lotusBox, toolbar);
        }
        if (!twitchBox) {
          twitchBox = document.createElement('div');
          twitchBox.id = 'twitch-highlight-box';
          toolbar.parentNode.insertBefore(twitchBox, toolbar);
        }
      }
    }

    if (!state) return;
    const now = Date.now();

    // 1. Cascada del Vacío (Zariman vs Sistema Tau · Camino de Acero / Normal)
    cascadeBox.innerHTML = renderCascadeBannersHtml(state, { asLink: false });

    // 2. Regalo de Lotus / Alertas Especiales (solo activas y vigentes)
    lotusBox = $('#lotus-highlight-box', root) || lotusBox;
    const alerts = (state.alerts || []).filter((a) => a.expiry && new Date(a.expiry).getTime() > now);
    const lotusGifts = alerts.filter((a) => a.tag === 'LotusGift' || /lotus/i.test(a.mission?.description || '') || /tenno united/i.test(a.mission?.description || '') || /regalo/i.test(a.mission?.description || ''));

    if (lotusGifts.length > 0) {
      lotusBox.innerHTML = `
        <div class="featured-mission-card lotus-gift-highlight">
          <div class="sb-icon">🪷</div>
          <div class="sb-info">
            <div class="sb-tag-row">
              <span class="badge gold pulse-badge">🎁 ¡REGALO DE LOTUS ACTIVO! (${lotusGifts.length})</span>
            </div>
            <h2>Misión de Recompensa Especial de Lotus</h2>
            <div class="lotus-items-list">
              ${lotusGifts.map((lg) => {
                const rew = lg.mission?.reward;
                const itemsStr = (rew?.countedItems || []).map((ci) => `${ci.count}x ${t(ci.type, ci.type)}`).concat(rew?.items || []).join(', ') || 'Recompensa especial';
                return `<div class="lotus-item-pill">
                  <b>${esc(translateNode(lg.mission?.node || ''))}</b> (${esc(lg.mission?.type || '')}) → 
                  <span class="gold-text">${esc(itemsStr)}</span>
                  <span class="countdown-badge" data-expiry="${esc(lg.expiry)}">${formatCountdown(lg.expiry)}</span>
                </div>`;
              }).join('')}
            </div>
          </div>
        </div>
      `;
    } else {
      lotusBox.innerHTML = '';
    }

    // 3. Transmisiones y Twitch Drops oficiales (próximo directo exacto en Hora de Chile)
    twitchBox = $('#twitch-highlight-box', root) || twitchBox;
    if (twitchBox) {
      const sched = getTwitchDropsSchedule(state, now);
      const next = sched.nextStream;
      const following = sched.followingStream;
      const nextCL = formatChileDateTime(next.startIso, now);
      const nextRangeCL = formatChileTimeRange(next.startIso, next.endIso);
      const campaignExpCL = sched.primaryCampaign?.expiry ? formatChileDateTime(sched.primaryCampaign.expiry, now) : null;
      const timerIso = next.isLive ? next.endIso : next.startIso;
      const timerMode = next.isLive ? 'end' : 'start';
      const headerTitle = next.isLive
        ? `🔴 En vivo ahora: ${next.title}`
        : `Próximo directo con Drops: ${next.title}`;

      twitchBox.innerHTML = `
        <div class="featured-mission-card twitch-drops-highlight">
          <div class="sb-icon">${next.isLive ? '🔴' : '🟣'}</div>
          <div class="sb-info">
            <div class="sb-tag-row">
              ${next.isLive
                ? '<span class="badge vault pulse-badge" style="background:#dc2626; color:#fff; border-color:#fca5a5;">🔴 ¡EN VIVO AHORA CON TWITCH DROPS!</span>'
                : sched.alerts.length > 0
                  ? '<span class="badge vault pulse-badge" style="background:#9146ff; color:#fff; border-color:#c084fc;">🟣 ¡TWITCH DROPS ACTIVOS / PROGRAMADOS!</span>'
                  : '<span class="badge vault" style="background:#9146ff; color:#fff; border-color:#c084fc;">🟣 PRÓXIMO TWITCH DROP OFICIAL</span>'
              }
              <span class="badge" style="border-color:#a855f7; color:#e9d5ff;">🇨🇱 Hora de Chile</span>
              <span class="badge ${next.confirmed ? 'ok' : ''}" style="${next.confirmed ? '' : 'border-color:#c084fc88; color:#e9d5ff;'}">${next.confirmed ? '✅ Confirmado por Warframe' : '📅 ' + esc(next.sourceLabel)}</span>
            </div>
            <h2>${esc(headerTitle)}</h2>

            <div class="twitch-next-box">
              <div class="twitch-next-row">
                <span class="twitch-next-label">${next.isLive ? '🔴 Transmitiendo hoy:' : '📅 Próxima transmisión en vivo:'}</span>
                <span class="twitch-date-pill">
                  ${nextCL.relativeDay ? `<span class="twitch-day-badge">${nextCL.relativeDay}</span>` : ''}
                  <b>${esc(nextCL.dateOnly)}</b> · <span class="twitch-hour-strong">${esc(nextRangeCL)}</span>
                </span>
              </div>
              <div class="twitch-next-meta">
                <span>📺 <b>Canal:</b> ${esc(next.channelName)}</span>
                <span>🎁 <b>Recompensa:</b> ${esc(next.reward)}</span>
              </div>
              ${following ? (() => {
                const folCL = formatChileDateTime(following.startIso, now);
                const folRangeCL = formatChileTimeRange(following.startIso, following.endIso);
                return `<div class="twitch-sub-schedule">⏭️ <b>Siguiente directo:</b> ${esc(following.title)} — ${folCL.relativeDay ? `<b>${folCL.relativeDay}</b> · ` : ''}${esc(folCL.dateOnly)} · <b>${esc(folRangeCL)}</b></div>`;
              })() : ''}
              ${campaignExpCL ? `
                <div class="twitch-sub-schedule muted">
                  📋 Campaña semanal en curso (<i>${esc(sched.primaryCampaign.translations?.es || translateStreamTitle(sched.primaryCampaign.message))}</i>) vigente hasta el <b>${esc(campaignExpCL.full)}</b>.
                </div>
              ` : ''}
            </div>

            <div class="twitch-btn-group">
              <a href="${esc(next.channelUrl)}" target="_blank" rel="noopener" class="btn-twitch">
                ${next.isLive ? '🔴 Ver Directo en Vivo Ahora ↗' : '🟣 Abrir Canal del Próximo Directo ↗'}
              </a>
              <a href="https://www.twitch.tv/warframeinternational" target="_blank" rel="noopener" class="btn-twitch-secondary">
                🟣 Twitch Español ↗
              </a>
              <a href="https://www.twitch.tv/warframe" target="_blank" rel="noopener" class="btn-twitch-secondary">
                🟣 Twitch Oficial ↗
              </a>
              ${sched.forumLink ? `
                <a href="${esc(sched.forumLink)}" target="_blank" rel="noopener" class="btn-twitch-secondary">
                  📋 Recompensas en el Foro ↗
                </a>
              ` : ''}
              <a href="https://www.warframe.com/twitch/link" target="_blank" rel="noopener" class="btn-twitch-secondary">
                ⚙️ Vincular Cuenta ↗
              </a>
              <a href="https://www.twitch.tv/drops/inventory" target="_blank" rel="noopener" class="btn-twitch-secondary">
                🎁 Inventario de Drops ↗
              </a>
            </div>
          </div>
          <div class="sb-timer-box">
            <span class="small muted">${next.isLive ? 'En vivo · Termina en:' : 'Próximo directo en:'}</span>
            <span class="countdown-large" data-expiry="${esc(timerIso)}" data-mode="${timerMode}">${formatCountdown(timerIso, timerMode)}</span>
            <span class="sb-timer-date">📅 ${esc(nextCL.shortDate)} · ${esc(nextCL.timeStr)} (CL)</span>
            ${campaignExpCL ? `<span class="small muted sb-timer-sub">Campaña hasta: ${esc(campaignExpCL.compact)} CL</span>` : ''}
          </div>
        </div>
      `;
    }
  }

  function draw() {
    if (!state) return;
    const content = $('.status-content', root);

    if (tab === 'fissures') {
      const now = Date.now();
      const allFissures = (state.fissures || [])
        .filter((f) => f.expiry && new Date(f.expiry).getTime() > now)
        .sort((a, b) => (a.tierNum || 0) - (b.tierNum || 0));

      const filteredFissures = allFissures.filter((f) => {
        // 1. Filtro por Era / Tier de Reliquia
        if (fissureTier !== 'all' && f.tier !== fissureTier) return false;

        // 2. Filtro de Dificultad (Modo Normal vs Camino de Acero)
        if (fissureMode === 'normal' && f.isHard) return false;
        if (fissureMode === 'steelpath' && !f.isHard) return false;

        // 3. Filtro de misiones rápidas (Captura, Exterminio, Defensa)
        if (fissureFastOnly) {
          const fast = isFissureFast(f.missionType) || isFissureDefense(f.missionType);
          if (!fast) return false;
        }

        // 4. Filtro por Tipo de Misión
        if (fissureType !== 'all') {
          const mt = (f.missionType || '').toLowerCase();
          if (fissureType === 'capture' && !/capture|captura/i.test(mt)) return false;
          if (fissureType === 'extermination' && !/extermination|exterminate|exterminio/i.test(mt)) return false;
          if (fissureType === 'defense' && (!/defense|defensa/i.test(mt) || /mobile/i.test(mt))) return false;
          if (fissureType === 'survival' && !/survival|supervivencia/i.test(mt)) return false;
          if (fissureType === 'disruption' && !/disruption|interrupci|disrupci/i.test(mt)) return false;
          if (fissureType === 'spy' && !/spy|espionaje/i.test(mt)) return false;
          if (fissureType === 'rescue' && !/rescue|rescate/i.test(mt)) return false;
          if (fissureType === 'sabotage' && !/sabotage|sabotaje/i.test(mt)) return false;
          if (fissureType === 'mobile-defense' && !/mobile defense|defensa m/i.test(mt)) return false;
          if (fissureType === 'interception' && !/interception|intercepci/i.test(mt)) return false;
          if (fissureType === 'excavation' && !/excavation|excavaci/i.test(mt)) return false;
          if (fissureType === 'cascade' && !/cascade|cascada/i.test(mt)) return false;
        }

        return true;
      });

      const hasActiveFilters = fissureTier !== 'all' || fissureType !== 'all' || fissureFastOnly || fissureMode !== 'all';

      content.innerHTML = `
        <article class="card wide">
          <header class="fissure-filter-bar">
            <div class="fissure-filter-header">
              <div class="fissure-title-block">
                <h3>🔥 Fisuras del Vacío Activas (${filteredFissures.length}${hasActiveFilters ? ` de ${allFissures.length}` : ''})</h3>
                <p class="muted">Filtra por era o tipo de misión. Las misiones de <b>Captura</b>, <b>Exterminio</b> y <b>Defensa</b> están resaltadas con marco especial para abrir reliquias rápido.</p>
              </div>
              <div class="fissure-quick-actions">
                <button class="btn-fast-toggle ${fissureFastOnly ? 'active' : ''}" id="toggle-fast-only" title="Ver solo misiones rápidas de Captura, Exterminio o Defensa">
                  ⚡ ${fissureFastOnly ? 'Viendo solo Rápidas' : 'Solo Rápidas (Captura/Exterm/Def)'}
                </button>
              </div>
            </div>

            <div class="fissure-controls-row">
              <div class="fissure-tier-buttons" id="fissure-tier-filter">
                <span class="fc-label">Era:</span>
                <button class="tier-btn ${fissureTier === 'all' ? 'on' : ''}" data-tier="all">Todas</button>
                <button class="tier-btn Lith ${fissureTier === 'Lith' ? 'on' : ''}" data-tier="Lith">Lith</button>
                <button class="tier-btn Meso ${fissureTier === 'Meso' ? 'on' : ''}" data-tier="Meso">Meso</button>
                <button class="tier-btn Neo ${fissureTier === 'Neo' ? 'on' : ''}" data-tier="Neo">Neo</button>
                <button class="tier-btn Axi ${fissureTier === 'Axi' ? 'on' : ''}" data-tier="Axi">Axi</button>
                <button class="tier-btn Requiem ${fissureTier === 'Requiem' ? 'on' : ''}" data-tier="Requiem">Requiem</button>
                <button class="tier-btn Omnia ${fissureTier === 'Omnia' ? 'on' : ''}" data-tier="Omnia">Omnia</button>
              </div>

              <div class="fissure-selects-group">
                <div class="fissure-select-item">
                  <label for="fissure-type-select">Misión:</label>
                  <select id="fissure-type-select" class="f-select">
                    <option value="all" ${fissureType === 'all' ? 'selected' : ''}>Todas las misiones</option>
                    <option value="capture" ${fissureType === 'capture' ? 'selected' : ''}>⚡ Captura (Muy Rápida)</option>
                    <option value="extermination" ${fissureType === 'extermination' ? 'selected' : ''}>⚡ Exterminio (Muy Rápida)</option>
                    <option value="defense" ${fissureType === 'defense' ? 'selected' : ''}>🛡️ Defensa (Oleadas)</option>
                    <option value="survival" ${fissureType === 'survival' ? 'selected' : ''}>⏳ Supervivencia</option>
                    <option value="disruption" ${fissureType === 'disruption' ? 'selected' : ''}>🔑 Interrupción</option>
                    <option value="spy" ${fissureType === 'spy' ? 'selected' : ''}>🕵️ Espionaje</option>
                    <option value="rescue" ${fissureType === 'rescue' ? 'selected' : ''}>🏃 Rescate</option>
                    <option value="sabotage" ${fissureType === 'sabotage' ? 'selected' : ''}>💣 Sabotaje</option>
                    <option value="mobile-defense" ${fissureType === 'mobile-defense' ? 'selected' : ''}>📡 Defensa Móvil</option>
                    <option value="interception" ${fissureType === 'interception' ? 'selected' : ''}>📻 Intercepción</option>
                    <option value="excavation" ${fissureType === 'excavation' ? 'selected' : ''}>⛏️ Excavación</option>
                    <option value="cascade" ${fissureType === 'cascade' ? 'selected' : ''}>⭐ Cascada del Vacío</option>
                  </select>
                </div>

                <div class="fissure-select-item">
                  <label for="fissure-mode-select">Dificultad:</label>
                  <select id="fissure-mode-select" class="f-select">
                    <option value="all" ${fissureMode === 'all' ? 'selected' : ''}>Todos los modos</option>
                    <option value="normal" ${fissureMode === 'normal' ? 'selected' : ''}>🛡️ Solo Modo Normal</option>
                    <option value="steelpath" ${fissureMode === 'steelpath' ? 'selected' : ''}>⚔️ Solo Camino de Acero</option>
                  </select>
                </div>

                ${hasActiveFilters ? `<button class="btn ghost small reset-fissures-btn" id="reset-fissure-filters">↺ Quitar filtros</button>` : ''}
              </div>
            </div>
          </header>

          ${filteredFissures.length === 0 ? `
            <div class="notice center" style="padding: 34px 20px; margin: 15px 0;">
              <h3>${state.maintenance ? '⚠️ Servidores de datos de Warframe en mantenimiento temporal' : 'No hay fisuras que coincidan con estos filtros'}</h3>
              <p class="muted">${state.maintenance ? 'El servicio público de Warframe Status API está reiniciando sincronización. El sistema reconectará automáticamente.' : 'Prueba seleccionando otra era de reliquia o quitando los filtros activos para ver todas las disponibles.'}</p>
              ${state.maintenance ? '<button class="btn small" id="ref-status" style="margin-top: 10px;">🔄 Reintentar sincronización ahora</button>' : '<button class="btn small" id="reset-fissure-filters-empty" style="margin-top: 10px;">↺ Ver todas las fisuras activas</button>'}
            </div>
          ` : `
            <div class="fissure-grid">
              ${filteredFissures.map((f) => {
                const node = translateNode(f.node);
                const isFast = isFissureFast(f.missionType);
                const isDef = isFissureDefense(f.missionType);
                const typeEs = translateMissionType(f.missionType);
                const faction = translateFaction(f.enemy);

                let highlightClass = '';
                let highlightBadge = '';
                if (isFast) {
                  highlightClass = 'is-fast-mission';
                  highlightBadge = '<span class="badge-fissure-highlight fast">⚡ RÁPIDA</span>';
                } else if (isDef) {
                  highlightClass = 'is-defense-mission';
                  highlightBadge = '<span class="badge-fissure-highlight defense">🛡️ DEFENSA</span>';
                }

                const isHard = f.isHard ? '<span class="badge-fissure-sp">⚔️ Steel Path</span>' : '';
                const isStorm = f.isStorm ? '<span class="badge-fissure-storm">🌀 Tormenta Railjack</span>' : '';
                const isCasc = isVoidCascadeFissure(f);
                const isTau = isTauFissure(f);
                const tauBadge = isTau ? '<span class="badge-tau-zone sm">🌌 TAU</span>' : '';
                const isCascade = isCasc
                  ? `<span class="badge-fissure-cascade">⭐ Cascada · ${isTau ? '🌌 TAU' : '🚀 Zariman'}</span>`
                  : '';

                return `
                  <div class="fissure-card ${f.tier} ${highlightClass} ${f.isHard ? 'is-hard-card' : ''} ${isTau ? 'is-tau-fissure' : ''}">
                    <div class="fc-head">
                      <div class="fc-tier-box">
                        <span class="relic-badge ${f.tier}">${f.tier}</span>
                        ${tauBadge}
                        ${highlightBadge}
                      </div>
                      <span class="countdown-badge" title="Tiempo restante de esta fisura">
                        ⏳ <span data-expiry="${esc(f.expiry)}">${formatCountdown(f.expiry)}</span>
                      </span>
                    </div>

                    <div class="fc-body">
                      <div class="fc-node-title" title="${esc(node)}">${esc(node)}</div>
                      <div class="fc-mission-type">
                        <span class="fc-type-pill ${isFast ? 'fast' : isDef ? 'defense' : ''}">
                          ${isFast ? '⚡ ' : isDef ? '🛡️ ' : ''}${esc(typeEs)}
                        </span>
                      </div>
                    </div>

                    <div class="fc-footer">
                      <div class="fc-tags">
                        <span class="fissure-enemy-tag ${faction.cls}" title="Facción enemiga">
                          ${faction.icon} ${esc(faction.name)}
                        </span>
                        ${isHard}
                        ${isCascade}
                        ${isStorm}
                      </div>
                    </div>
                  </div>`;
              }).join('')}
            </div>
          `}
        </article>
      `;
    } else if (tab === 'alerts') {
      const alerts = state.alerts || [];
      const events = state.events || [];
      const arb = state.arbitration;

      content.innerHTML = `
        <div class="two">
          <!-- ALERTAS -->
          <article class="card">
            <header><div>
              <h3>📢 Alertas Activas (${alerts.length})</h3>
              <p class="muted">Misiones por tiempo limitado con recompensas fijas (Formas, Catalizadores, Cosméticos).</p>
            </div></header>
            <div class="alert-list">
              ${alerts.map((a) => {
                const rew = a.mission?.reward;
                const itemsStr = (rew?.countedItems || []).map((ci) => `${ci.count}x ${t(ci.type, ci.type)}`).concat(rew?.items || []).join(', ') || `${fmt(rew?.credits || 0)} créditos`;
                const isLotus = a.tag === 'LotusGift' ? '<span class="badge gold">🪷 Regalo de Lotus</span>' : '';
                return `
                  <div class="alert-item-box ${a.tag === 'LotusGift' ? 'lotus-border' : ''}">
                    <div class="alert-item-h">
                      <b>${esc(a.mission?.description || 'Alerta')}</b>
                      <span class="countdown-badge" data-expiry="${esc(a.expiry)}">${formatCountdown(a.expiry)}</span>
                    </div>
                    <div class="meta">
                      <span class="badge">${esc(translateNode(a.mission?.node || ''))}</span>
                      <span class="badge type">${esc(a.mission?.type || '')}</span>
                      <span class="badge ok">${esc(a.mission?.faction || '')}</span>
                      ${isLotus}
                    </div>
                    <div class="alert-reward-row">
                      <span>Recompensa:</span> <b>${esc(itemsStr)}</b>
                    </div>
                  </div>
                `;
              }).join('') || '<p class="muted">No hay alertas activas en este momento.</p>'}
            </div>
          </article>

          <!-- EVENTOS Y ARBITRAMIENTO -->
          <div class="column-gap">
            <!-- ARBITRAMIENTO -->
            <article class="card highlight-card">
              <header><div class="relic-ico Axi">⚖️</div><div>
                <h3>Arbitramiento (Misiones de Honor)</h3>
                <p class="muted">Nivel 60-80+, sin reanimación automática. Otorga Esencia Vitus y esculturas Ayatan.</p>
              </div></header>
              ${(() => {
                if (arb && arb.node && arb.node !== 'SolNode000') {
                  const nodeName = translateNode(arb.node);
                  const modeEs = MODE_ES[arb.type] || arb.type;
                  return `
                    <div class="notice arbit-notice">
                      <div class="arbit-header">
                        <div>
                          <span class="badge gold">⚡ MISIÓN ACTIVA AHORA</span>
                        </div>
                        <span class="countdown-badge" data-expiry="${esc(arb.expiry)}">${formatCountdown(arb.expiry)}</span>
                      </div>
                      <div class="arbit-main-info">
                        <h2 class="arbit-node-title">${esc(nodeName)}</h2>
                        <div class="meta" style="margin-top:6px">
                          <span class="badge type" style="font-size:.85rem;padding:4px 10px">🎯 Tipo: <b>${esc(modeEs)}</b></span>
                          <span class="badge ok" style="font-size:.85rem;padding:4px 10px">☠️ Facción: <b>${esc(arb.enemy || 'Enemigos')}</b></span>
                          <span class="badge" style="font-size:.85rem;padding:4px 10px">Rotación AABBCCCC...</span>
                        </div>
                      </div>
                      <p class="small muted" style="margin-top:8px">
                        ⏱️ Rota cada 60 minutos al inicio de la hora (:00). Recuerda equipar armas y Warframes con bonificación de +300% de fuerza si están disponibles en tu nave.
                      </p>
                    </div>`;
                }

                // Fallback de cuenta regresiva
                const now = new Date();
                const nextHour = new Date(now);
                nextHour.setUTCMinutes(0, 0, 0);
                nextHour.setUTCHours(nextHour.getUTCHours() + 1);
                const nextHourIso = nextHour.toISOString();

                return `
                  <div class="notice arbit-notice">
                    <div class="arbit-header">
                      <b>⏱️ Rotación horaria activa:</b>
                      <span class="countdown-badge" data-expiry="${esc(nextHourIso)}">${formatCountdown(nextHourIso)}</span>
                    </div>
                    <p class="small"><b>Tiempo restante para la siguiente misión:</b> Rota exactamente al cambiar la hora (:00).</p>
                    <div class="meta">
                      <span class="badge type">Supervivencia / Defensa / Intercepción / Excavación / Disrupción</span>
                    </div>
                  </div>`;
              })()}
            </article>

            <!-- EVENTOS ESPECIALES -->
            <article class="card">
              <header><div>
                <h3>🎪 Eventos del Juego (${events.length})</h3>
                <p class="muted">Fracturas de Termia, Purgas de Gules y operaciones comunitarias.</p>
              </div></header>
              <div class="alert-list">
                ${events.map((e) => `
                  <div class="alert-item-box">
                    <div class="alert-item-h">
                      <b>${esc(e.description || 'Evento')}</b>
                      <span class="countdown-badge" data-expiry="${esc(e.expiry)}">${formatCountdown(e.expiry)}</span>
                    </div>
                    <p class="small muted">${esc(e.tooltip || '')}</p>
                    ${e.node ? `<span class="badge">${esc(translateNode(e.node))}</span>` : ''}
                    ${e.health != null ? `<div class="bar"><span style="width:${e.health}%"></span></div><small class="muted">Progreso: ${e.health}%</small>` : ''}
                  </div>
                `).join('') || '<p class="muted">Sin eventos activos actualmente.</p>'}
              </div>
            </article>
          </div>
        </div>
      `;
    } else if (tab === 'streams') {
      const now = Date.now();
      const sched = getTwitchDropsSchedule(state, now);
      const streamAlerts = sched.alerts;
      const next = sched.nextStream;
      const nextCL = formatChileDateTime(next.startIso, now);
      const nextRangeCL = formatChileTimeRange(next.startIso, next.endIso);
      const emCL = formatChileDateTime(sched.cards.emision.startIso, now);
      const emRangeCL = formatChileTimeRange(sched.cards.emision.startIso, sched.cards.emision.endIso);
      const ptCL = formatChileDateTime(sched.cards.primetime.startIso, now);
      const ptRangeCL = formatChileTimeRange(sched.cards.primetime.startIso, sched.cards.primetime.endIso);
      const devCL = formatChileDateTime(sched.cards.devstream.startIso, now);
      const devRangeCL = formatChileTimeRange(sched.cards.devstream.startIso, sched.cards.devstream.endIso);

      content.innerHTML = `
        <div class="column-gap">
          <!-- SECCIÓN: PRÓXIMA TRANSMISIÓN EN VIVO EXACTA (HORA CHILE) -->
          <article class="card wide" style="border-color:#a855f7; background:linear-gradient(135deg, rgba(145,70,255,0.16), rgba(16,21,36,0.95));">
            <header>
              <div>
                <h3>🇨🇱 Próxima Transmisión en Vivo con Twitch Drops (Hora de Chile)</h3>
                <p class="muted">Fecha y hora exacta convertida automáticamente a la zona horaria oficial de Chile (<code>America/Santiago</code>, con ajuste automático de horario de verano/invierno).</p>
              </div>
            </header>
            <div class="twitch-upcoming-list">
              ${sched.upcoming.map((u, idx) => {
                const uCL = formatChileDateTime(u.startIso, now);
                const uRange = formatChileTimeRange(u.startIso, u.endIso);
                const tIso = u.isLive ? u.endIso : u.startIso;
                const tMode = u.isLive ? 'end' : 'start';
                return `
                  <div class="alert-item-box ${idx === 0 ? 'twitch-next-card-primary' : ''}" style="border-color:${u.isLive ? '#ef4444' : idx === 0 ? '#c084fc' : '#a855f755'}; background:${idx === 0 ? 'rgba(145,70,255,0.14)' : 'rgba(0,0,0,0.35)'};">
                    <div class="alert-item-h">
                      <div>
                        <div class="sb-tag-row" style="margin-bottom:6px;">
                          ${u.isLive
                            ? '<span class="badge vault pulse-badge" style="background:#dc2626; color:#fff; border-color:#fca5a5;">🔴 EN VIVO AHORA</span>'
                            : idx === 0
                              ? '<span class="badge vault" style="background:#9146ff; color:#fff; border-color:#c084fc;">⭐ PRÓXIMO DIRECTO</span>'
                              : '<span class="badge">⏭️ SIGUIENTE</span>'
                          }
                          ${uCL.relativeDay ? `<span class="twitch-day-badge">${uCL.relativeDay}</span>` : ''}
                          <span class="badge ${u.confirmed ? 'ok' : ''}">${u.confirmed ? '✅ Confirmado por Warframe' : '📅 ' + esc(u.sourceLabel)}</span>
                        </div>
                        <h4 style="margin:4px 0 4px 0; font-size:1.15rem; color:#f3e8ff;">🟣 ${esc(u.title)}</h4>
                        <div class="twitch-date-pill" style="margin:6px 0;">
                          📅 <b>${esc(uCL.dateOnly)}</b> · <span class="twitch-hour-strong">${esc(uRange)}</span>
                        </div>
                        <p class="small" style="margin:4px 0 0 0; color:#cbd5e1;">
                          📺 <b>Canal:</b> ${esc(u.channelName)} · 🎁 <b>Premio:</b> ${esc(u.reward)}
                        </p>
                      </div>
                      <div style="text-align:right; flex:none;">
                        <span class="small muted">${u.isLive ? 'Termina en:' : 'Comienza en:'}</span><br>
                        <span class="countdown-badge ${u.isLive || idx === 0 ? 'expiring-soon' : ''}" data-expiry="${esc(tIso)}" data-mode="${tMode}">${formatCountdown(tIso, tMode)}</span>
                      </div>
                    </div>
                    <div class="twitch-btn-group" style="margin-top:8px;">
                      <a href="${esc(u.channelUrl)}" target="_blank" rel="noopener" class="btn-twitch">
                        ${u.isLive ? '🔴 Ir al Directo Ahora ↗' : '🟣 Abrir Canal en Twitch ↗'}
                      </a>
                      ${u.forumLink ? `
                        <a href="${esc(u.forumLink)}" target="_blank" rel="noopener" class="btn-twitch-secondary">
                          📋 Ver Premios en el Foro Oficial ↗
                        </a>
                      ` : ''}
                    </div>
                  </div>
                `;
              }).join('')}
            </div>
          </article>

          <!-- SECCIÓN: CAMPAÑAS Y ANUNCIOS ACTIVOS DE LA API -->
          <article class="card wide">
            <header>
              <div>
                <h3>🟣 Campañas y Anuncios Oficiales en Warframe API (${streamAlerts.length})</h3>
                <p class="muted">Anuncios vigentes publicados directamente en el juego con fechas exactas en Hora de Chile.</p>
              </div>
            </header>
            ${streamAlerts.length > 0 ? `
              <div class="alert-list">
                ${streamAlerts.map((s) => {
                  const sTitle = s.translations?.es || translateStreamTitle(s.message);
                  const actCL = s.activation ? formatChileDateTime(s.activation, now) : null;
                  const expCL = s.expiry ? formatChileDateTime(s.expiry, now) : null;
                  const isUpcomingAct = s.activation && new Date(s.activation).getTime() > now;
                  const countIso = isUpcomingAct ? s.activation : s.expiry;
                  const countMode = isUpcomingAct ? 'start' : 'end';
                  return `
                    <div class="alert-item-box" style="border-color:#a855f7; background:linear-gradient(135deg, rgba(145,70,255,0.12), rgba(16,21,36,0.9));">
                      <div class="alert-item-h">
                        <div>
                          <span class="badge vault" style="background:#9146ff; color:#fff; border-color:#c084fc;">🟣 TWITCH DROP OFICIAL</span>
                          ${s.stream ? '<span class="badge ok">🔴 STREAM CON DROPS</span>' : ''}
                          <h4 style="margin:6px 0 2px 0; font-size:1.15rem; color:#f3e8ff;">${esc(sTitle)}</h4>
                          <span class="muted small">${esc(s.message)}</span>
                          <div class="small" style="margin-top:6px; color:#e2e8f0; display:flex; flex-direction:column; gap:3px;">
                            ${actCL ? `<span>🟢 <b>Inicio transmisión (Chile):</b> ${actCL.relativeDay ? `<b>${actCL.relativeDay}</b> · ` : ''}${esc(actCL.full)}</span>` : ''}
                            ${expCL ? `<span>🏁 <b>${actCL ? 'Fin transmisión (Chile)' : 'Campaña vigente hasta (Chile)'}:</b> ${expCL.relativeDay ? `<b>${expCL.relativeDay}</b> · ` : ''}${esc(expCL.full)}</span>` : ''}
                            ${!actCL ? `<span class="muted">⏰ Próximo directo de esta campaña: <b>${esc(next.title)}</b> — ${esc(nextCL.dateOnly)} · <b>${esc(nextRangeCL)}</b></span>` : ''}
                          </div>
                        </div>
                        ${countIso ? `
                          <div style="text-align:right; flex:none;">
                            <span class="small muted">${isUpcomingAct ? 'Comienza en:' : 'Finaliza en:'}</span><br>
                            <span class="countdown-badge expiring-soon" data-expiry="${esc(countIso)}" data-mode="${countMode}">${formatCountdown(countIso, countMode)}</span>
                          </div>
                        ` : ''}
                      </div>
                      <div class="twitch-btn-group" style="margin-top:8px;">
                        <a href="https://www.twitch.tv/warframeinternational" target="_blank" rel="noopener" class="btn-twitch">
                          🟣 Ver en Twitch Español ↗
                        </a>
                        <a href="https://www.twitch.tv/warframe" target="_blank" rel="noopener" class="btn-twitch">
                          🟣 Ver en Twitch Oficial ↗
                        </a>
                        ${s.link ? `
                          <a href="${esc(s.link)}" target="_blank" rel="noopener" class="btn-twitch-secondary">
                            📋 Recompensas y Horarios en el Foro Oficial ↗
                          </a>
                        ` : ''}
                        <a href="https://www.warframe.com/twitch/link" target="_blank" rel="noopener" class="btn-twitch-secondary">
                          ⚙️ Vincular Cuenta Warframe ↗
                        </a>
                        <a href="https://www.twitch.tv/drops/inventory" target="_blank" rel="noopener" class="btn-twitch-secondary">
                          🎁 Inventario de Drops ↗
                        </a>
                      </div>
                    </div>
                  `;
                }).join('')}
              </div>
            ` : `
              <div class="notice">
                <p>No hay una campaña especial anunciada en este momento en la API de Warframe. Arriba y a continuación puedes ver la fecha y hora exacta en Chile de las transmisiones semanales fijas.</p>
              </div>
            `}
          </article>

          <!-- SECCIÓN: HORARIO SEMANAL FIJO DE DIRECTOS CON DROPS (HORA CHILE) -->
          <article class="card wide">
            <header>
              <div>
                <h3>📅 Horario Fijo de Transmisiones Oficiales (Hora de Chile 🇨🇱)</h3>
                <p class="muted">Fechas y horarios exactos calculados automáticamente para Chile según el horario oficial de Digital Extremes (ET).</p>
              </div>
            </header>
            <div class="twitch-schedule-grid">
              <!-- EMISIÓN EN ESPAÑOL -->
              <div class="twitch-schedule-card featured">
                <div class="twitch-schedule-h">
                  <h4>🟣 Emisión en Español (WarframeInternational)</h4>
                  <span class="twitch-schedule-time">${esc(emCL.weekday)} · ${esc(emCL.timeStr)} CL</span>
                </div>
                <p class="small muted">Canal oficial de la comunidad hispanohablante con Fernanda y el equipo Tenno.</p>
                <div class="twitch-next-card-date">
                  <b>📅 Próxima emisión (Chile):</b><br>
                  ${emCL.relativeDay ? `<span class="twitch-day-badge">${emCL.relativeDay}</span> ` : ''}<b>${esc(emCL.dateOnly)}</b><br>
                  ⏰ ${esc(emRangeCL)} <span class="muted">(3:00 PM ET)</span><br>
                  ⏳ ${sched.cards.emision.isLive ? 'En vivo · Termina en' : 'Faltan'}: <b data-expiry="${esc(sched.cards.emision.isLive ? sched.cards.emision.endIso : sched.cards.emision.startIso)}" data-mode="${sched.cards.emision.isLive ? 'end' : 'start'}">${formatCountdown(sched.cards.emision.isLive ? sched.cards.emision.endIso : sched.cards.emision.startIso, sched.cards.emision.isLive ? 'end' : 'start')}</b>
                </div>
                <div class="twitch-schedule-reward">
                  <b>🎁 Recompensa habitual:</b> 1x Bolsa de Regalos de la Comunidad (recursos raros, reliquias, adaptadores exilus o cosméticos) por ver 45 minutos.
                </div>
                <a href="https://www.twitch.tv/warframeinternational" target="_blank" rel="noopener" class="btn-twitch" style="margin-top:auto;">
                  Ir al canal de Twitch en Español ↗
                </a>
              </div>

              <!-- PRIME TIME -->
              <div class="twitch-schedule-card">
                <div class="twitch-schedule-h">
                  <h4>🟣 ${esc(sched.cards.primetime.title)}</h4>
                  <span class="twitch-schedule-time">${esc(ptCL.weekday)} · ${esc(ptCL.timeStr)} CL</span>
                </div>
                <p class="small muted">Directo estelar semanal en inglés con Megan Everett, gameplay de la comunidad y drops acumulables.</p>
                <div class="twitch-next-card-date">
                  <b>📅 Próxima emisión (Chile):</b><br>
                  ${ptCL.relativeDay ? `<span class="twitch-day-badge">${ptCL.relativeDay}</span> ` : ''}<b>${esc(ptCL.dateOnly)}</b><br>
                  ⏰ ${esc(ptRangeCL)} <span class="muted">(6:00 PM ET)</span><br>
                  ⏳ ${sched.cards.primetime.isLive ? 'En vivo · Termina en' : 'Faltan'}: <b data-expiry="${esc(sched.cards.primetime.isLive ? sched.cards.primetime.endIso : sched.cards.primetime.startIso)}" data-mode="${sched.cards.primetime.isLive ? 'end' : 'start'}">${formatCountdown(sched.cards.primetime.isLive ? sched.cards.primetime.endIso : sched.cards.primetime.startIso, sched.cards.primetime.isLive ? 'end' : 'start')}</b>
                </div>
                <div class="twitch-schedule-reward">
                  <b>🎁 Recompensas habituales:</b> Hasta 2–3 Drops de la Comunidad por ver 45 a 90 minutos de transmisión.
                </div>
                <a href="https://www.twitch.tv/warframe" target="_blank" rel="noopener" class="btn-twitch" style="margin-top:auto;">
                  Ir al canal oficial de Warframe ↗
                </a>
              </div>

              <!-- DEVSTREAM -->
              <div class="twitch-schedule-card featured">
                <div class="twitch-schedule-h">
                  <h4>🟣 ${esc(sched.cards.devstream.title)}</h4>
                  <span class="twitch-schedule-time">${esc(devCL.weekday)} · ${esc(devCL.timeStr)} CL</span>
                </div>
                <p class="small muted">Directo mensual con Rebecca Ford y los directores principales mostrando próximos Warframes y expansiones.</p>
                <div class="twitch-next-card-date">
                  <b>📅 ${sched.cards.devstream.confirmed ? 'Fecha confirmada (Chile):' : 'Próxima fecha estimada (Chile):'}</b><br>
                  ${devCL.relativeDay ? `<span class="twitch-day-badge">${devCL.relativeDay}</span> ` : ''}<b>${esc(devCL.dateOnly)}</b><br>
                  ⏰ ${esc(devRangeCL)} <span class="muted">(2:00 PM ET${sched.cards.devstream.confirmed ? '' : ' · último viernes del mes'})</span><br>
                  ⏳ ${sched.cards.devstream.isLive ? 'En vivo · Termina en' : 'Faltan'}: <b data-expiry="${esc(sched.cards.devstream.isLive ? sched.cards.devstream.endIso : sched.cards.devstream.startIso)}" data-mode="${sched.cards.devstream.isLive ? 'end' : 'start'}">${formatCountdown(sched.cards.devstream.isLive ? sched.cards.devstream.endIso : sched.cards.devstream.startIso, sched.cards.devstream.isLive ? 'end' : 'start')}</b>
                </div>
                <div class="twitch-schedule-reward">
                  <b>🎁 Recompensas top:</b> ¡Forma Umbra, Catalizadores/Reactores Orokin, Riven Mods velados o Warframes completos garantizados!
                </div>
                <a href="https://www.twitch.tv/warframe" target="_blank" rel="noopener" class="btn-twitch" style="margin-top:auto;">
                  Ir al canal oficial para Devstream ↗
                </a>
              </div>
            </div>
          </article>

          <!-- SECCIÓN: CÓMO RECLAMAR LOS DROPS PASO A PASO -->
          <article class="card wide">
            <header>
              <div>
                <h3>💡 Guía Tenno: Cómo Recibir tus Twitch Drops sin fallas</h3>
                <p class="muted">Sigue estos sencillos pasos para que los premios lleguen directamente a tu inventario.</p>
              </div>
            </header>
            <div class="twitch-guide-steps">
              <div class="twitch-step">
                <b>1. Vincula tu Cuenta</b>
                Entra a <a href="https://www.warframe.com/twitch/link" target="_blank" rel="noopener" style="color:#c084fc;">warframe.com/twitch/link</a> e inicia sesión con tu cuenta de Warframe (PC, PlayStation, Xbox, Switch o iOS) y tu cuenta de Twitch.
              </div>
              <div class="twitch-step">
                <b>2. Mira la Transmisión</b>
                Abre el directo en Twitch. Comprueba que encima del chat aparezca el mensaje: <i>"Gana recompensas viendo este canal"</i>.
              </div>
              <div class="twitch-step">
                <b>3. Acumula el Tiempo</b>
                Visualiza el directo durante el tiempo requerido (normalmente 45 minutos para 1 drop). Puedes revisar tu progreso en la barra de Drops de tu perfil de Twitch.
              </div>
              <div class="twitch-step">
                <b>4. Reclama en tu Inventario</b>
                Cuando llegue al 100%, haz clic en el botón <b>"Reclamar"</b> en <a href="https://www.twitch.tv/drops/inventory" target="_blank" rel="noopener" style="color:#c084fc;">twitch.tv/drops/inventory</a> dentro de las 24 horas siguientes.
              </div>
              <div class="twitch-step">
                <b>5. Abre tu Buzón en el Juego</b>
                Inicia sesión en Warframe y recibirás un mensaje en la bandeja de entrada de tu Orbitador con todas las recompensas entregadas al instante.
              </div>
            </div>
          </article>
        </div>
      `;
    } else if (tab === 'cycles') {
      const cetus = state.cetusCycle || {};
      const vallis = state.vallisCycle || {};
      const zariman = state.zarimanCycle || {};
      const cambion = state.cambionCycle || {};

      content.innerHTML = `
        <div class="grid cards">
          <article class="card">
            <header><div class="ico">☀️</div><div><h3>Llanuras de Eidolon (Cetus)</h3><div class="meta"><span class="badge ${cetus.isDay ? 'ok' : 'vault'}">${cetus.isDay ? 'DÍA' : 'NOCHE (Caza de Eidolons)'}</span></div></div></header>
            <p><b>Tiempo restante:</b> <span class="countdown-badge" data-expiry="${esc(cetus.expiry)}">${formatCountdown(cetus.expiry)}</span></p>
            <p class="muted small">${cetus.isDay ? 'Los Eidolons están inactivos. Buen momento para pescar o minar.' : '¡Los Eidolons (Teralyst, Gantulyst, Hydrolyst) están despiertos!'}</p>
          </article>
          <article class="card">
            <header><div class="ico">❄️</div><div><h3>Valle del Orbe (Fortuna)</h3><div class="meta"><span class="badge ${vallis.isWarm ? 'ok' : 'type'}">${vallis.isWarm ? 'CÁLIDO' : 'FRÍO'}</span></div></div></header>
            <p><b>Tiempo restante:</b> <span class="countdown-badge" data-expiry="${esc(vallis.expiry)}">${formatCountdown(vallis.expiry)}</span></p>
            <p class="muted small">Afecta los peces térmicos que aparecen y el combate contra la Exploiter Orb y Profit-Taker.</p>
          </article>
          <article class="card">
            <header><div class="ico">🏛️</div><div><h3>Zariman Ten Zero</h3><div class="meta"><span class="badge ${zariman.state === 'corpus' ? 'type' : 'ok'}">${esc(zariman.state || '').toUpperCase()}</span></div></div></header>
            <p><b>Tiempo restante:</b> <span class="countdown-badge" data-expiry="${esc(zariman.expiry)}">${formatCountdown(zariman.expiry)}</span></p>
            <p class="muted small">Facción enemiga que controla actualmente los pasillos de la nave Zariman.</p>
          </article>
          <article class="card">
            <header><div class="ico">🩸</div><div><h3>Deriva Cambion (Deimos)</h3><div class="meta"><span class="badge ${cambion.active === 'fass' ? 'ok' : 'type'}">${esc(cambion.active || '').toUpperCase()}</span></div></div></header>
            <p><b>Tiempo restante:</b> <span class="countdown-badge" data-expiry="${esc(cambion.expiry)}">${formatCountdown(cambion.expiry)}</span></p>
            <p class="muted small">Ciclo de Fass y Vome. Afecta los Wyrms en combate y los peces de las cavernas.</p>
          </article>
        </div>
      `;
    } else if (tab === 'trader') {
      const b = state.voidTrader || {};
      const targetDate = b.active ? b.expiry : b.activation;
      const statusText = b.active ? '¡Baro Ki\'Teer está presente en el Repetidor!' : 'Baro Ki\'Teer está viajando por el Vacío.';
      const actionText = b.active ? 'Se marcha en' : 'Llega al repetidor en';

      content.innerHTML = `
        <article class="card wide">
          <header><div class="relic-ico Axi">🪙</div><div>
            <h3>${esc(b.character || "Baro Ki'Teer")}</h3>
            <p class="muted">Ubicación: <b>${esc(b.location || 'En camino por el Vacío')}</b></p>
          </div></header>
          <div class="notice">
            <b>${statusText}</b> ${actionText}: <span class="countdown-badge" data-expiry="${esc(targetDate)}">${formatCountdown(targetDate)}</span>
          </div>
          ${b.inventory?.length ? `
            <h4>Mercancía que ofrece (Ducados & Créditos):</h4>
            <table class="tbl big">
              <thead><tr><th>Ítem</th><th>Ducados</th><th>Créditos</th></tr></thead>
              <tbody>
                ${b.inventory.map((it) => `<tr>
                  <td><b>${esc(t(it.item, it.item))}</b></td>
                  <td><span class="duc">${it.ducats}</span></td>
                  <td>${fmt(it.credits)}</td>
                </tr>`).join('')}
              </tbody>
            </table>
          ` : '<p class="muted">El inventario se revelará automáticamente cuando Baro arribe al repetidor este viernes.</p>'}
        </article>
      `;
    } else if (tab === 'steelpath') {
      const sp = state.steelPath || {};
      const sortie = state.sortie || {};
      const archon = state.archonHunt || {};

      content.innerHTML = `
        <div class="two">
          <!-- CAZA DE ARCONTES -->
          <article class="card highlight-card">
            <header><div><h3>🪽 Caza de Arcontes Semanal</h3><p class="muted">Arconte: <b>${esc(archon.boss || 'Arconte')}</b> (${esc(archon.faction || 'Narmer')}) · Expira en: <span class="countdown-badge" data-expiry="${esc(archon.expiry)}">${formatCountdown(archon.expiry)}</span></p></div></header>
            <p class="small">Otorga un Fragmento de Arconte garantizado (Carmesí, Ámbar o Celeste). Sin consumibles ni reanimación aliada.</p>
            <ul class="srcs">
              ${(archon.missions || []).map((m, i) => `
                <li>
                  <span class="k">${i + 1}</span>
                  <span class="w"><b>${esc(translateNode(m.node))}</b> · ${esc(m.type)}</span>
                </li>
              `).join('')}
            </ul>
          </article>

          <!-- INCURSIÓN DIARIA -->
          <article class="card">
            <header><div><h3>⚔️ Incursión Diaria (Sortie)</h3><p class="muted">Jefe: <b>${esc(sortie.boss || '')}</b> (${esc(sortie.faction || '')}) · Termina en: <span class="countdown-badge" data-expiry="${esc(sortie.expiry)}">${formatCountdown(sortie.expiry)}</span></p></div></header>
            <ul class="srcs">
              ${(sortie.variants || []).map((v, i) => `
                <li>
                  <span class="k">${i + 1}</span>
                  <span class="w"><b>${esc(translateNode(v.node))}</b> · ${esc(v.missionType)}<small>${esc(v.modifier)}: ${esc(v.modifierDescription)}</small></span>
                </li>
              `).join('')}
            </ul>
          </article>

          <!-- TESHIN STEEL PATH -->
          <article class="card wide">
            <header><div><h3>🔥 Camino de Acero (Teshin)</h3><p class="muted">Recompensa rotativa de esta semana con Esencia de Acero:</p></div></header>
            <div class="notice">
              <h3>${esc(t(sp.currentReward?.name, sp.currentReward?.name || 'Recompensa semanal'))}</h3>
              <p>Costo: <b>${sp.currentReward?.cost || 150} Esencias de Acero</b></p>
              <p class="small muted">Expira en: <span class="countdown-badge" data-expiry="${esc(sp.expiry)}">${formatCountdown(sp.expiry)}</span></p>
            </div>
            <h4>Próximas rotaciones semanales de Teshin:</h4>
            <div class="chips">
              ${(sp.rotation || []).map((r) => `<span class="badge">${esc(t(r.name, r.name))} (${r.cost} 💠)</span>`).join('')}
            </div>
          </article>
        </div>
      `;
    }
  }

  // Actualización de temporizadores cada segundo
  if (timerInterval) clearInterval(timerInterval);
  timerInterval = setInterval(updateTimers, 1000);

  // Auto-recarga de datos cada 60 segundos
  if (autoFetchInterval) clearInterval(autoFetchInterval);
  autoFetchInterval = setInterval(() => {
    if (!document.hidden) {
      loadState(true);
    }
  }, 60000);

  root.addEventListener('click', (e) => {
    const sb = e.target.closest('#statusseg button');
    if (sb) {
      tab = sb.dataset.v;
      $$('#statusseg button', root).forEach((x) => x.classList.toggle('on', x === sb));
      draw();
      return;
    }
    if (e.target.closest('#ref-status')) {
      loadState();
      return;
    }
    if (e.target.closest('#toggle-fast-only')) {
      fissureFastOnly = !fissureFastOnly;
      draw();
      return;
    }
    const tb = e.target.closest('#fissure-tier-filter button');
    if (tb) {
      fissureTier = tb.dataset.tier;
      draw();
      return;
    }
    if (e.target.closest('#reset-fissure-filters') || e.target.closest('#reset-fissure-filters-empty')) {
      fissureTier = 'all';
      fissureType = 'all';
      fissureFastOnly = false;
      fissureMode = 'all';
      draw();
      return;
    }
  });

  root.addEventListener('change', (e) => {
    if (e.target.id === 'fissure-type-select') {
      fissureType = e.target.value;
      draw();
    } else if (e.target.id === 'fissure-mode-select') {
      fissureMode = e.target.value;
      draw();
    }
  });

  loadState();
}
