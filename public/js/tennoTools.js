import { $, $$, esc, D, P, img, imgM, imgC, fmt, plat, platBtn, price, chance, rar, slugImg, modImg, debounce, norm, t } from './util.js';
import { formatCountdown, isVoidCascadeFissure, getCascadeZoneMeta } from './viewStatus.js?v=28.7';

// ============================================================================
// 1. SISTEMA DE NOTIFICACIONES WEB (SONIDO EXCLUSIVO PARA CASCADA DEL VACÍO SP)
// ============================================================================
const NOTIF_STORAGE_KEY = 'wf_utility_notif_settings';
const NOTIF_SENT_KEY = 'wf_utility_notif_sent';

function getNotifSettings() {
  try {
    return JSON.parse(localStorage.getItem(NOTIF_STORAGE_KEY)) || {
      enabled: false,
      cascadeSp: true,
      lotusGift: false,
      twitchDrops: false,
      baroKiTeer: false,
      sound: true
    };
  } catch (e) {
    return { enabled: false, cascadeSp: true, lotusGift: false, twitchDrops: false, baroKiTeer: false, sound: true };
  }
}

function saveNotifSettings(cfg) {
  localStorage.setItem(NOTIF_STORAGE_KEY, JSON.stringify(cfg));
}

// Generador de sonido de campana Tenno con Web Audio API (AudioContext reutilizable + desbloqueo automático)
let sharedAudioCtx = null;

function getUnlockedAudioCtx() {
  const AudioCtx = window.AudioContext || window.webkitAudioContext;
  if (!AudioCtx) return null;
  if (!sharedAudioCtx || sharedAudioCtx.state === 'closed') {
    sharedAudioCtx = new AudioCtx();
  }
  if (sharedAudioCtx.state === 'suspended') {
    sharedAudioCtx.resume().catch(() => {});
  }
  return sharedAudioCtx;
}

// Desbloquear el AudioContext en la primera interacción para que las alertas en segundo plano puedan sonar
if (typeof document !== 'undefined') {
  const unlockOnce = () => { try { getUnlockedAudioCtx(); } catch {} };
  document.addEventListener('pointerdown', unlockOnce, { once: true, passive: true });
  document.addEventListener('keydown', unlockOnce, { once: true, passive: true });
}

function scheduleBellChime(ctx) {
  const now = ctx.currentTime + 0.02;
  const notes = [
    { freq: 587.33, start: 0.00, dur: 0.55, vol: 0.36 }, // D5
    { freq: 880.00, start: 0.14, dur: 0.65, vol: 0.40 }, // A5
    { freq: 1174.66, start: 0.28, dur: 0.85, vol: 0.32 }, // D6 (brillo de campana)
  ];

  for (const n of notes) {
    // Tono fundamental (sine)
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(n.freq, now + n.start);
    gain.gain.setValueAtTime(0.0001, now + n.start);
    gain.gain.linearRampToValueAtTime(n.vol, now + n.start + 0.015);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + n.start + n.dur);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now + n.start);
    osc.stop(now + n.start + n.dur + 0.03);

    // Armónico metálico sutil (triangle a 2x frecuencia)
    const over = ctx.createOscillator();
    const overGain = ctx.createGain();
    over.type = 'triangle';
    over.frequency.setValueAtTime(n.freq * 2, now + n.start);
    overGain.gain.setValueAtTime(0.0001, now + n.start);
    overGain.gain.linearRampToValueAtTime(n.vol * 0.22, now + n.start + 0.01);
    overGain.gain.exponentialRampToValueAtTime(0.0001, now + n.start + n.dur * 0.55);
    over.connect(overGain);
    overGain.connect(ctx.destination);
    over.start(now + n.start);
    over.stop(now + n.start + n.dur * 0.6);
  }
}

function playTennoChime() {
  try {
    const ctx = getUnlockedAudioCtx();
    if (!ctx) return false;
    if (ctx.state === 'suspended') {
      ctx.resume().then(() => scheduleBellChime(ctx)).catch(() => {});
    } else {
      scheduleBellChime(ctx);
    }
    return true;
  } catch (e) {
    return false;
  }
}

// Toast visual en pantalla (funciona siempre, incluso si Windows tiene "No molestar" activo)
function showInAppToast(title, body, { onClick } = {}) {
  let stack = document.getElementById('wf-toast-stack');
  if (!stack) {
    stack = document.createElement('div');
    stack.id = 'wf-toast-stack';
    stack.className = 'wf-toast-stack';
    document.body.appendChild(stack);
  }
  const el = document.createElement('div');
  el.className = 'wf-toast';
  el.innerHTML = `
    <div class="wf-toast-ico">💠</div>
    <div class="wf-toast-body">
      <b>${esc(title)}</b>
      <p>${esc(body)}</p>
    </div>
    <button class="wf-toast-close" aria-label="Cerrar">✕</button>
  `;
  const dismiss = () => {
    el.classList.add('out');
    setTimeout(() => el.remove(), 220);
  };
  el.querySelector('.wf-toast-close')?.addEventListener('click', (ev) => {
    ev.stopPropagation();
    dismiss();
  });
  el.addEventListener('click', () => {
    if (onClick) onClick();
    dismiss();
  });
  stack.appendChild(el);
  setTimeout(dismiss, 7000);
}

export function triggerSystemNotification(title, body, tag = 'wf-notif', { playSound = false, dedupeMs = 6 * 60 * 60 * 1000, force = false } = {}) {
  const cfg = getNotifSettings();
  if (!force && !cfg.enabled) return { sent: false, reason: 'disabled' };

  // Evitar notificaciones repetidas para la misma fisura/evento (persiste entre recargas)
  let sentMap = {};
  try { sentMap = JSON.parse(localStorage.getItem(NOTIF_SENT_KEY)) || {}; } catch (e) {}
  if (!force && sentMap[tag] && (Date.now() - sentMap[tag] < dedupeMs)) return { sent: false, reason: 'deduped' };

  if (!force) {
    // Limpiar entradas antiguas (> 24h)
    const cutoff = Date.now() - 24 * 60 * 60 * 1000;
    for (const k of Object.keys(sentMap)) {
      if (sentMap[k] < cutoff) delete sentMap[k];
    }
    sentMap[tag] = Date.now();
    try { localStorage.setItem(NOTIF_SENT_KEY, JSON.stringify(sentMap)); } catch (e) {}
  }

  // El sonido de campana suena EXCLUSIVAMENTE cuando playSound es true (Cascada del Vacío SP / prueba manual)
  const shouldRing = !!(cfg.sound && playSound);
  if (shouldRing) playTennoChime();

  // Mostrar siempre toast visual dentro de la app
  showInAppToast(title, body, {
    onClick: () => { location.hash = '#/status'; }
  });

  // Notificación nativa del sistema si el navegador tiene permiso
  let desktopSent = false;
  let desktopError = null;
  if ('Notification' in window && Notification.permission === 'granted') {
    try {
      const notif = new Notification(title, {
        body: body,
        icon: 'data:image/svg+xml,<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><text y=".9em" font-size="90">💠</text></svg>',
        tag: force ? `${tag}-${Date.now()}` : tag,
        silent: !shouldRing
      });
      notif.onclick = () => {
        window.focus();
        location.hash = '#/status';
        notif.close();
      };
      desktopSent = true;
    } catch (e) {
      desktopError = e?.message || 'Error al crear notificación nativa';
    }
  }
  return { sent: true, desktopSent, soundPlayed: shouldRing, desktopError };
}

export function checkBackgroundNotifications(ws) {
  if (!ws) return;
  const cfg = getNotifSettings();
  if (!cfg.enabled) return;
  const now = Date.now();

  // 1. Cascada del Vacío en Camino de Acero (ÚNICA alerta con sonido de campana — distingue Zariman vs Sistema Tau)
  if (cfg.cascadeSp && ws.fissures) {
    const spCascades = ws.fissures.filter(f =>
      f.isHard &&
      isVoidCascadeFissure(f) &&
      f.expiry && new Date(f.expiry).getTime() > now
    );
    for (const spCascade of spCascades) {
      const meta = getCascadeZoneMeta(spCascade);
      const title = meta.isTau
        ? '🌌🔥 ¡Cascada del Vacío de TAU (Camino de Acero)!'
        : '🚀🔥 ¡Cascada del Vacío en Zariman (Camino de Acero)!';
      triggerSystemNotification(
        title,
        `Fisura activa en ${spCascade.node} · ${meta.fullLabel} (${spCascade.tier}). ¡Abre reliquias y acumula Esencia de Acero!`,
        `cascade-sp-${meta.zoneKey}-${spCascade.id || spCascade.expiry || spCascade.node}`,
        { playSound: true, dedupeMs: 3 * 60 * 60 * 1000 }
      );
    }
  }

  // 2. Regalos de Lotus (silenciosa, sin sonido de campana)
  if (cfg.lotusGift && ws.alerts) {
    const lotusGifts = ws.alerts.filter(a =>
      (a.tag === 'LotusGift' || /lotus|regalo/i.test(a.mission?.description || '')) &&
      a.expiry && new Date(a.expiry).getTime() > now
    );
    if (lotusGifts.length > 0) {
      const g = lotusGifts[0];
      const rew = g.mission?.reward?.items?.join(', ') || 'Recompensa especial';
      triggerSystemNotification(
        '🎁 ¡Alerta de Regalo de Lotus Activa!',
        `Misión en ${g.mission?.node || 'Sistema Solar'}: ${rew}. Termina en ${formatCountdown(g.expiry)}.`,
        `lotus-gift-${g.id}`,
        { playSound: false }
      );
    }
  }

  // 3. Twitch Drops (silenciosa, sin sonido de campana)
  if (cfg.twitchDrops && ws.news) {
    const streamAlert = ws.news.find(n =>
      (n.stream === true || /twitch|drop|devstream|prime time/i.test(n.message || '')) &&
      n.expiry && new Date(n.expiry).getTime() > now
    );
    if (streamAlert) {
      triggerSystemNotification(
        '🟣 ¡Transmisión Oficial con Twitch Drops!',
        `${streamAlert.message}. Mira los canales oficiales de Twitch para recibir recompensas en tu cuenta.`,
        `twitch-${streamAlert.id}`,
        { playSound: false }
      );
    }
  }

  // 4. Baro Ki'Teer (silenciosa, sin sonido de campana)
  if (cfg.baroKiTeer && ws.voidTrader) {
    const b = ws.voidTrader;
    if (b.active && b.expiry && new Date(b.expiry).getTime() > now) {
      triggerSystemNotification(
        '🪙 ¡Baro Ki’Teer ha llegado!',
        `El Comerciante del Vacío está en ${b.location || 'el Repetidor'}. Revisa su inventario de mods y cosméticos.`,
        `baro-${b.id || b.location}`,
        { playSound: false }
      );
    }
  }
}

// ============================================================================
// 2. BUSCADOR GLOBAL OMNIPRESENTE (CTRL + K / TECLA /)
// ============================================================================
export function initGlobalSearch() {
  if ($('#global-search-modal')) return;

  const modal = document.createElement('div');
  modal.id = 'global-search-modal';
  modal.className = 'global-search-modal-backdrop';
  modal.style.display = 'none';

  modal.innerHTML = `
    <div class="global-search-box" role="dialog" aria-modal="true">
      <div class="global-search-input-wrap">
        <span class="search-icon">🔍</span>
        <input type="text" id="global-search-input" placeholder="Buscar en toda la web: Warframe, arma, reliquia, mod, recurso, build..." autocomplete="off">
        <kbd class="esc-kbd">ESC</kbd>
      </div>
      <div class="global-search-results" id="global-search-results">
        <div class="search-hint-empty">Escribe para buscar al instante entre más de 4,000 elementos de Warframe...</div>
      </div>
      <div class="global-search-footer">
        <span><b>↑ ↓</b> para navegar</span>
        <span><b>ENTER</b> para seleccionar</span>
        <span><b>ESC</b> para cerrar</span>
      </div>
    </div>
  `;

  document.body.appendChild(modal);

  const input = $('#global-search-input', modal);
  const resultsBox = $('#global-search-results', modal);

  function openSearch() {
    modal.style.display = 'flex';
    document.body.classList.add('noscroll');
    input.value = '';
    renderResults('');
    setTimeout(() => input.focus(), 50);
  }

  function closeSearch() {
    modal.style.display = 'none';
    document.body.classList.remove('noscroll');
  }

  modal.addEventListener('click', (e) => {
    if (e.target === modal) closeSearch();
  });

  document.addEventListener('keydown', (e) => {
    // Atajos Ctrl+K, Cmd+K o / cuando no se está escribiendo en un input
    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
      e.preventDefault();
      modal.style.display === 'flex' ? closeSearch() : openSearch();
    } else if (e.key === '/' && !['INPUT', 'TEXTAREA'].includes(document.activeElement?.tagName) && modal.style.display !== 'flex') {
      e.preventDefault();
      openSearch();
    } else if (e.key === 'Escape' && modal.style.display === 'flex') {
      closeSearch();
    }
  });

  const doSearch = debounce((q) => {
    renderResults(q);
  }, 100);

  input.addEventListener('input', () => doSearch(input.value.trim()));

  input.addEventListener('keydown', (e) => {
    const items = $$('.search-result-item', resultsBox);
    if (!items.length) return;
    const activeIndex = items.findIndex(el => el.classList.contains('selected'));

    if (e.key === 'ArrowDown') {
      e.preventDefault();
      const next = activeIndex < items.length - 1 ? activeIndex + 1 : 0;
      items.forEach((el, idx) => el.classList.toggle('selected', idx === next));
      items[next]?.scrollIntoView({ block: 'nearest' });
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      const prev = activeIndex > 0 ? activeIndex - 1 : items.length - 1;
      items.forEach((el, idx) => el.classList.toggle('selected', idx === prev));
      items[prev]?.scrollIntoView({ block: 'nearest' });
    } else if (e.key === 'Enter') {
      e.preventDefault();
      const selected = items[activeIndex >= 0 ? activeIndex : 0];
      if (selected) {
        selected.click();
      }
    }
  });

  function renderResults(q) {
    if (!q) {
      resultsBox.innerHTML = `
        <div class="search-hint-empty">
          <p>⚡ <b>Accesos directos rápidos:</b></p>
          <div class="quick-nav-pills">
            <a href="#/primes" class="pill" onclick="document.getElementById('global-search-modal').style.display='none'">💎 Sets Prime</a>
            <a href="#/status" class="pill" onclick="document.getElementById('global-search-modal').style.display='none'">⚡ Estado en Vivo</a>
            <a href="#/builds" class="pill" onclick="document.getElementById('global-search-modal').style.display='none'">🛠️ Builds</a>
            <a href="#/farm" class="pill" onclick="document.getElementById('global-search-modal').style.display='none'">📍 Dónde Farmear</a>
            <a href="#/duviri" class="pill" onclick="document.getElementById('global-search-modal').style.display='none'">🐉 Mapa de Duviri</a>
            <a href="#/arcanes" class="pill" onclick="document.getElementById('global-search-modal').style.display='none'">🔮 Arcanos</a>
            <a href="#/rivens" class="pill" onclick="document.getElementById('global-search-modal').style.display='none'">🌀 Rivens</a>
            <a href="#/plat" class="pill" onclick="document.getElementById('global-search-modal').style.display='none'">💰 Guía Platino</a>
          </div>
        </div>
      `;
      return;
    }

    const nq = norm(q);
    const matches = [];

    // 1. Sets Prime (D.primes)
    (D.primes || []).forEach(p => {
      if (norm(p.set).includes(nq)) {
        const pr = p.slug ? price(p.slug) : null;
        matches.push({
          type: 'Prime Set',
          badge: '💎 PRIME',
          title: p.set,
          desc: `${p.vaulted ? 'Vaulted · ' : ''}${p.parts?.length || 0} partes · ${p.type || 'Equipamiento'}`,
          img: slugImg(p.slug) || (p.img ? imgC(p.img) : ''),
          url: `#/primes`,
          meta: pr != null ? `${pr} pl` : ''
        });
      }
    });

    // 2. Builds (Warframes y Armas)
    Object.keys(D.cat || {}).forEach(name => {
      if (norm(name).includes(nq)) {
        const item = D.cat[name];
        matches.push({
          type: 'Build / Catálogo',
          badge: '🛠️ BUILD',
          title: name,
          desc: `${item.type || 'Arma/Warframe'} · Maestría: MR ${item.mr || 0}`,
          img: imgC(item.img),
          url: `#/builds`,
          meta: 'Ver Build'
        });
      }
    });

    // 3. Arcanos (D.arcanes)
    (D.arcanes || []).forEach(a => {
      if (norm(a.name).includes(nq) || (a.slug && norm(a.slug).includes(nq))) {
        const pr = a.slug ? price(a.slug) : null;
        matches.push({
          type: 'Arcano',
          badge: '🔮 ARCANO',
          title: t(a.name, a.name),
          desc: `Fuente: ${a.source || 'Jefes / Misiones'}`,
          img: slugImg(a.slug) || imgC(a.img),
          url: `#/arcanes`,
          meta: pr != null ? `${pr} pl` : ''
        });
      }
    });

    // 4. Mods Valiosos (D.mods)
    (D.mods || []).forEach(m => {
      if (norm(m.name).includes(nq) || (m.slug && norm(m.slug).includes(nq))) {
        const pr = m.slug ? price(m.slug) : null;
        matches.push({
          type: 'Mod',
          badge: '🪙 MOD',
          title: t(m.name, m.name),
          desc: `Categoría: ${m.type || 'Mod Valioso'}`,
          img: slugImg(m.slug) || imgC(m.img),
          url: `#/mods`,
          meta: pr != null ? `${pr} pl` : ''
        });
      }
    });

    // 5. Recursos de Farmeo
    const resourcesList = [
      { name: 'Célula Orokin', loc: 'Saturno / Ceres / Deimos (Gabii +35%)' },
      { name: 'Galio', loc: 'Marte / Urano (Ophelia)' },
      { name: 'Plástidos', loc: 'Saturno / Urano (Assur +25%)' },
      { name: 'Módulo de Control', loc: 'Vacío / Neptuno / Europa' },
      { name: 'Sensor Neuronal', loc: 'Júpiter (Camenae / Elara)' },
      { name: 'Telurio', loc: 'Urano (Ophelia Sumergible)' },
      { name: 'Endo', loc: 'Arena Yam/Vodyanoi (Sedna) / Arbitrajes' },
      { name: 'Estela', loc: 'Laboratorios de Albrecht (Deimos)' }
    ];
    resourcesList.forEach(r => {
      if (norm(r.name).includes(nq)) {
        matches.push({
          type: 'Recurso',
          badge: '📍 RECURSO',
          title: r.name,
          desc: `Mejor punto: ${r.loc}`,
          img: '',
          url: `#/farm`,
          meta: 'Guía de Farmeo'
        });
      }
    });

    // 5. Agrietados / Rivens / Estrategia
    if ('agrietados'.includes(nq) || 'rivens'.includes(nq) || 'god roll'.includes(nq) || 'kuva'.includes(nq)) {
      matches.push({
        type: 'Herramienta',
        badge: '🌀 AGRIETADOS',
        title: 'Estrategia God Roll & Calculadora Riven',
        desc: 'Topes máximos, economía de Kuva, empalme/transmutador y mejores estadísticas',
        img: '',
        url: '#/rivens',
        meta: 'Calculadora Riven'
      });
    }

    // Limitar a los mejores 12 resultados
    const top = matches.slice(0, 12);

    if (!top.length) {
      resultsBox.innerHTML = `<div class="search-hint-empty">No se encontraron resultados para <b>"${esc(q)}"</b>. Prueba buscando en inglés o español.</div>`;
      return;
    }

    resultsBox.innerHTML = top.map((item, idx) => `
      <a href="${item.url}" class="search-result-item ${idx === 0 ? 'selected' : ''}" onclick="document.getElementById('global-search-modal').style.display='none'">
        <div class="result-img-wrap">
          ${item.img ? `<img src="${item.img}" alt="" loading="lazy">` : `<span class="result-fallback-ico">${item.badge.split(' ')[0]}</span>`}
        </div>
        <div class="result-text-wrap">
          <div class="result-title-row">
            <span class="result-title">${esc(item.title)}</span>
            <span class="badge ${item.badge.toLowerCase().includes('prime') ? 'vault' : ''}">${item.badge}</span>
          </div>
          <span class="result-desc">${esc(item.desc)}</span>
        </div>
        ${item.meta ? `<div class="result-meta-pill">${esc(item.meta)}</div>` : ''}
      </a>
    `).join('');
  }

  // Vincular botón en el header
  document.addEventListener('click', (e) => {
    if (e.target.closest('#open-global-search') || e.target.closest('.search-trigger-btn')) {
      openSearch();
    }
  });
}

// ============================================================================
// 3. CONFIGURACIÓN DE NOTIFICACIONES PUSH DEL SISTEMA
// ============================================================================
export function renderNotificationSettings(container) {
  const cfg = getNotifSettings();
  const perm = 'Notification' in window ? Notification.permission : 'unsupported';

  container.innerHTML = `
    <div class="notif-settings-view">
      <header>
        <h2>🔔 Notificaciones del Sistema en Tiempo Real</h2>
        <p class="muted">
          Recibe alertas nativas en tu pantalla (incluso cuando tengas el juego abierto o la pestaña en segundo plano) cuando ocurran eventos críticos en Warframe.
        </p>
      </header>

      <div class="notif-perm-card ${perm === 'granted' ? 'granted' : ''}">
        <div class="notif-perm-icon">${perm === 'granted' ? '✅' : '🔔'}</div>
        <div class="notif-perm-info">
          <h3>Estado del Permiso del Navegador: <span class="badge ${perm === 'granted' ? 'ok' : 'vault'}">${perm.toUpperCase()}</span></h3>
          <p class="small muted">
            ${perm === 'granted' 
              ? 'Las notificaciones están autorizadas en este navegador.' 
              : 'Haz clic en el botón de abajo para autorizar a Warframe Utility a enviarte notificaciones de escritorio.'}
          </p>
        </div>
        ${perm !== 'granted' ? '<button class="btn" id="request-notif-perm">Activar Notificaciones</button>' : ''}
      </div>

      <div class="notif-toggles-grid">
        <label class="notif-toggle-item">
          <div>
            <b>Activar Sistema de Notificaciones</b>
            <p class="small muted">Habilita o pausa todas las alertas del sitio.</p>
          </div>
          <input type="checkbox" id="toggle-notif-enabled" ${cfg.enabled ? 'checked' : ''}>
        </label>

        <label class="notif-toggle-item">
          <div>
            <b>🔥 Cascada del Vacío en Camino de Acero (Zariman / Tau)</b>
            <p class="small muted">Avisar con sonido de campana cuando inicie Cascada SP, indicando claramente si es en Zariman o en el Sistema Tau (Fornax).</p>
          </div>
          <input type="checkbox" id="toggle-notif-cascade" ${cfg.cascadeSp ? 'checked' : ''}>
        </label>

        <label class="notif-toggle-item">
          <div>
            <b>🎁 Regalos de Lotus y Alertas Especiales</b>
            <p class="small muted">Avisar cuando haya misiones de Reactores/Catalizadores Orokin o Formas.</p>
          </div>
          <input type="checkbox" id="toggle-notif-lotus" ${cfg.lotusGift ? 'checked' : ''}>
        </label>

        <label class="notif-toggle-item">
          <div>
            <b>🟣 Transmisiones de Twitch y Twitch Drops</b>
            <p class="small muted">Avisar cuando haya directos comunitarios o Devstreams con recompensas activas.</p>
          </div>
          <input type="checkbox" id="toggle-notif-twitch" ${cfg.twitchDrops ? 'checked' : ''}>
        </label>

        <label class="notif-toggle-item">
          <div>
            <b>🪙 Llegada de Baro Ki'Teer</b>
            <p class="small muted">Avisar los viernes en cuanto Baro arribe al Repetidor con su inventario.</p>
          </div>
          <input type="checkbox" id="toggle-notif-baro" ${cfg.baroKiTeer ? 'checked' : ''}>
        </label>

        <label class="notif-toggle-item">
          <div>
            <b>🔊 Sonido de Campana (Solo Cascada del Vacío SP)</b>
            <p class="small muted">Reproduce el timbre armónico exclusivamente cuando aparezca una fisura de Cascada del Vacío en Camino de Acero.</p>
          </div>
          <input type="checkbox" id="toggle-notif-sound" ${cfg.sound ? 'checked' : ''}>
        </label>
      </div>

      <div class="notif-test-row" style="margin-top:16px;">
        <button class="btn ghost" id="test-notif-btn">🔔 Probar Notificación de Ejemplo</button>
        <span class="small muted" id="test-notif-feedback"></span>
      </div>
    </div>
  `;

  $('#request-notif-perm', container)?.addEventListener('click', async () => {
    if ('Notification' in window) {
      const p = await Notification.requestPermission();
      if (p === 'granted') {
        cfg.enabled = true;
        saveNotifSettings(cfg);
      }
      renderNotificationSettings(container);
    }
  });

  function bindToggle(id, key) {
    $(`#${id}`, container)?.addEventListener('change', (e) => {
      cfg[key] = e.target.checked;
      saveNotifSettings(cfg);
    });
  }

  bindToggle('toggle-notif-enabled', 'enabled');
  bindToggle('toggle-notif-cascade', 'cascadeSp');
  bindToggle('toggle-notif-lotus', 'lotusGift');
  bindToggle('toggle-notif-twitch', 'twitchDrops');
  bindToggle('toggle-notif-baro', 'baroKiTeer');
  bindToggle('toggle-notif-sound', 'sound');

  $('#test-notif-btn', container)?.addEventListener('click', async () => {
    // Desbloquear audio inmediatamente dentro del gesto directo del clic (antes de cualquier await)
    getUnlockedAudioCtx();

    const fb = $('#test-notif-feedback', container);
    if ('Notification' in window && Notification.permission === 'default') {
      try {
        const p = await Notification.requestPermission();
        if (p === 'granted') {
          cfg.enabled = true;
          saveNotifSettings(cfg);
          const chk = $('#toggle-notif-enabled', container);
          if (chk) chk.checked = true;
        }
      } catch {}
    }

    const res = triggerSystemNotification(
      '🔥 Prueba: ¡Cascada del Vacío en Camino de Acero!',
      'Así sonará y se verá la alerta cuando aparezca una Cascada del Vacío en Camino de Acero.',
      'wf-test-cascade-sp',
      { playSound: true, force: true }
    );

    if (fb) {
      const soundNote = res.soundPlayed
        ? '🔊 Con sonido de campana.'
        : '🔇 Sin sonido (activa "Sonido de Campana" arriba si quieres escucharlo).';
      if (res.desktopSent) {
        fb.textContent = cfg.enabled
          ? `✅ Notificación enviada (escritorio + pantalla). ${soundNote}`
          : `✅ Prueba enviada. ${soundNote} Recuerda activar "Activar Sistema de Notificaciones" para alertas automáticas.`;
      } else if ('Notification' in window && Notification.permission === 'denied') {
        fb.textContent = `⚠️ Aviso en pantalla enviado. ${soundNote} (Las notificaciones de escritorio están bloqueadas en el candado del navegador).`;
      } else {
        fb.textContent = `✅ Aviso en pantalla enviado. ${soundNote}`;
      }
    }
  });
}

// ============================================================================
// 4. VISTA DEDICADA DE NOTIFICACIONES EN TIEMPO REAL (#/alerts)
// ============================================================================
export function notificationsView(root) {
  root.innerHTML = `<div id="alerts-content-area" class="tools-container"></div>`;
  renderNotificationSettings($('#alerts-content-area', root));
}
