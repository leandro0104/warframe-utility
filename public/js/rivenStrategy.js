import { $, $$, esc, D, img, imgM, plat, debounce, norm, t } from './util.js';

// ============================================================================
// 1. ARMAS META MÁS POPULARES PARA RIVENS EN EL META ACTUAL
// ============================================================================
export const POPULAR_RIVEN_WEAPONS = [
  { slug: 'torid', name: 'Torid', type: 'Incarnon Meta', tier: 'S+' },
  { slug: 'dual_toxocyst', name: 'Dual Toxocyst', type: 'Incarnon Meta', tier: 'S+' },
  { slug: 'magistar', name: 'Magistar', type: 'Stat-Stick / Incarnon', tier: 'S+' },
  { slug: 'burston', name: 'Burston', type: 'Incarnon Rifle', tier: 'S' },
  { slug: 'latron', name: 'Latron', type: 'Incarnon Rifle', tier: 'S+' },
  { slug: 'furis', name: 'Furis', type: 'Incarnon Secundaria', tier: 'S' },
  { slug: 'hate', name: 'Hate', type: 'Incarnon Melee', tier: 'S+' },
  { slug: 'glaive', name: 'Glaive', type: 'Slash Proc Heavy', tier: 'S' },
  { slug: 'felarx', name: 'Felarx', type: 'Devastating Attrition', tier: 'S' },
  { slug: 'lex', name: 'Lex', type: 'Pocket Sniper Incarnon', tier: 'S' },
  { slug: 'ocucor', name: 'Ocucor', type: 'Sentient Surge Beam', tier: 'S' },
  { slug: 'boar', name: 'Boar', type: 'Incarnon Shotgun', tier: 'S' },
  { slug: 'strun', name: 'Strun', type: 'Incarnon Shotgun', tier: 'S' },
  { slug: 'ceramic_dagger', name: 'Ceramic Dagger', type: 'Stat-Stick Meta', tier: 'S' },
  { slug: 'dual_ichor', name: 'Dual Ichor', type: 'Nube Tóxica Incarnon', tier: 'S' }
];

// ============================================================================
// 2. ESTADÍSTICAS BASE OFICIALES DE AGRIETADOS POR CLASE DE ARMA (A DISPOSICIÓN 1.0)
//    Fuente: Wiki oficial de Warframe (Riven Mods) + api.warframe.market/v2/riven/attributes
//    positiveOnly: true -> en Warframe estos atributos NUNCA pueden salir como negativo.
// ============================================================================
export const BASE_RIVEN_STATS = {
  rifle: {
    multishot: { name: 'Multidisparo', base: 90, unit: '%', isMetaPos: true, tier: 'god', note: 'Top 1 Multiplicador de Proyectiles' },
    critical_damage: { name: 'Daño Crítico', base: 120, unit: '%', isMetaPos: true, tier: 'god', note: 'Top 1 Daño Crítico' },
    critical_chance: { name: 'Probabilidad Crítica', base: 150, unit: '%', isMetaPos: true, tier: 'meta', note: 'Críticos Naranjas y Rojos' },
    damage: { name: 'Daño', base: 165, unit: '%', isMetaPos: true, tier: 'meta', note: 'Daño Base Global' },
    fire_rate: { name: 'Cadencia de Fuego', base: 60, unit: '%', isMetaPos: true, tier: 'meta', note: 'DPS y Estado Rápido' },
    status_chance: { name: 'Probabilidad de Estado', base: 90, unit: '%', isMetaPos: true, tier: 'meta', note: 'Procs de Estado' },
    toxin: { name: 'Toxina', base: 90, unit: '%', isMetaPos: true, positiveOnly: true, tier: 'meta', note: 'Crea Viral / Corrosivo (Solo positivo)' },
    heat: { name: 'Calor', base: 90, unit: '%', isMetaPos: true, positiveOnly: true, tier: 'meta', note: 'Reduce Armadura -50% (Solo positivo)' },
    cold: { name: 'Frío', base: 90, unit: '%', isMetaPos: false, positiveOnly: true, tier: 'good', note: 'Viral / Explosivo (Solo positivo)' },
    electricity: { name: 'Electricidad', base: 90, unit: '%', isMetaPos: false, positiveOnly: true, tier: 'good', note: 'Corrosivo / Radiación (Solo positivo)' },
    slash: { name: 'Daño Cortante', base: 120, unit: '%', isMetaPos: false, tier: 'good', note: 'Aumenta sesgo hacia Sangrado' },
    puncture: { name: 'Daño de Perforación', base: 120, unit: '%', isMetaPos: false, tier: 'good', note: 'Daño de perforación' },
    impact: { name: 'Daño de Impacto', base: 120, unit: '%', isMetaPos: false, tier: 'good', note: 'Daño de impacto' },
    status_duration: { name: 'Duración de Estado', base: 100, unit: '%', isMetaPos: false, tier: 'good', note: 'Alarga duración de sangrado y fuego' },
    punch_through: { name: 'Atravesar', base: 2.7, unit: 'm', isMetaPos: false, positiveOnly: true, tier: 'good', note: 'Perfora multitudes (Solo positivo)' },
    reload_speed: { name: 'Velocidad de Recarga', base: 50, unit: '%', isMetaPos: false, tier: 'good', note: 'Comodidad en combate' },
    magazine_capacity: { name: 'Capacidad de Cargador', base: 50, unit: '%', isMetaPos: false, tier: 'good', note: 'Cargador Extendido' },
    ammo_maximum: { name: 'Munición Máxima', base: 50, unit: '%', isMetaPos: false, tier: 'good', note: 'Reserva de munición' },
    projectile_speed: { name: 'Velocidad de Proyectil', base: 90, unit: '%', isMetaPos: false, tier: 'good', note: 'Velocidad de viaje y caída' },
    recoil: { name: 'Retroceso', base: 90, unit: '%', isMetaPos: false, tier: 'good', note: 'Estabilidad de disparo' },
    zoom: { name: 'Zoom', base: 60, unit: '%', isMetaPos: false, tier: 'good', note: 'Aumento visual de mira' },
    damage_vs_grineer: { name: 'Daño vs Grineer', base: 45, unit: '%', isMetaPos: false, tier: 'good', note: 'Multiplicador de facción Grineer' },
    damage_vs_corpus: { name: 'Daño vs Corpus', base: 45, unit: '%', isMetaPos: false, tier: 'good', note: 'Multiplicador de facción Corpus' },
    damage_vs_infested: { name: 'Daño vs Infestados', base: 45, unit: '%', isMetaPos: false, tier: 'good', note: 'Multiplicador de facción Infestados' }
  },
  pistol: {
    multishot: { name: 'Multidisparo', base: 120, unit: '%', isMetaPos: true, tier: 'god', note: 'Top 1 Multiplicador de Balas' },
    critical_damage: { name: 'Daño Crítico', base: 90, unit: '%', isMetaPos: true, tier: 'god', note: 'Top 1 Daño Crítico' },
    critical_chance: { name: 'Probabilidad Crítica', base: 150, unit: '%', isMetaPos: true, tier: 'meta', note: 'Críticos Naranjas y Rojos' },
    fire_rate: { name: 'Cadencia de Fuego', base: 75, unit: '%', isMetaPos: true, tier: 'meta', note: 'Disparo Ultrarrápido' },
    damage: { name: 'Daño', base: 220, unit: '%', isMetaPos: true, tier: 'meta', note: 'Daño Base Secundario' },
    status_chance: { name: 'Probabilidad de Estado', base: 90, unit: '%', isMetaPos: true, tier: 'meta', note: 'Procs' },
    toxin: { name: 'Toxina', base: 90, unit: '%', isMetaPos: true, positiveOnly: true, tier: 'meta', note: 'Viral Elemental (Solo positivo)' },
    heat: { name: 'Calor', base: 90, unit: '%', isMetaPos: true, positiveOnly: true, tier: 'meta', note: 'Reduce Armadura (Solo positivo)' },
    cold: { name: 'Frío', base: 90, unit: '%', isMetaPos: false, positiveOnly: true, tier: 'good', note: 'Frío Elemental (Solo positivo)' },
    electricity: { name: 'Electricidad', base: 90, unit: '%', isMetaPos: false, positiveOnly: true, tier: 'good', note: 'Corrosivo (Solo positivo)' },
    slash: { name: 'Daño Cortante', base: 120, unit: '%', isMetaPos: false, tier: 'good', note: 'Sesgo Cortante' },
    puncture: { name: 'Daño de Perforación', base: 120, unit: '%', isMetaPos: false, tier: 'good', note: 'Perforación' },
    impact: { name: 'Daño de Impacto', base: 120, unit: '%', isMetaPos: false, tier: 'good', note: 'Impacto' },
    status_duration: { name: 'Duración de Estado', base: 100, unit: '%', isMetaPos: false, tier: 'good', note: 'Duración de procs' },
    punch_through: { name: 'Atravesar', base: 2.7, unit: 'm', isMetaPos: false, positiveOnly: true, tier: 'good', note: 'Atraviesa (Solo positivo)' },
    reload_speed: { name: 'Velocidad de Recarga', base: 50, unit: '%', isMetaPos: false, tier: 'good', note: 'Recarga' },
    magazine_capacity: { name: 'Capacidad de Cargador', base: 50, unit: '%', isMetaPos: false, tier: 'good', note: 'Cargador' },
    ammo_maximum: { name: 'Munición Máxima', base: 50, unit: '%', isMetaPos: false, tier: 'good', note: 'Munición' },
    projectile_speed: { name: 'Velocidad de Proyectil', base: 90, unit: '%', isMetaPos: false, tier: 'good', note: 'Velocidad Proyectil' },
    recoil: { name: 'Retroceso', base: 90, unit: '%', isMetaPos: false, tier: 'good', note: 'Estabilidad' },
    zoom: { name: 'Zoom', base: 60, unit: '%', isMetaPos: false, tier: 'good', note: 'Zoom' },
    damage_vs_grineer: { name: 'Daño vs Grineer', base: 45, unit: '%', isMetaPos: false, tier: 'good', note: 'Multiplicador Grineer' },
    damage_vs_corpus: { name: 'Daño vs Corpus', base: 45, unit: '%', isMetaPos: false, tier: 'good', note: 'Multiplicador Corpus' },
    damage_vs_infested: { name: 'Daño vs Infestados', base: 45, unit: '%', isMetaPos: false, tier: 'good', note: 'Multiplicador Infestados' }
  },
  shotgun: {
    multishot: { name: 'Multidisparo', base: 120, unit: '%', isMetaPos: true, tier: 'god', note: 'Multiplica perdigones brutos' },
    critical_damage: { name: 'Daño Crítico', base: 90, unit: '%', isMetaPos: true, tier: 'god', note: 'Top 1 Daño Crítico' },
    critical_chance: { name: 'Probabilidad Crítica', base: 90, unit: '%', isMetaPos: true, tier: 'meta', note: 'Críticos Consistentes' },
    damage: { name: 'Daño', base: 165, unit: '%', isMetaPos: true, tier: 'meta', note: 'Daño Base' },
    fire_rate: { name: 'Cadencia de Fuego', base: 90, unit: '%', isMetaPos: true, tier: 'meta', note: 'Cadencia Brutal' },
    status_chance: { name: 'Probabilidad de Estado', base: 90, unit: '%', isMetaPos: true, tier: 'meta', note: 'Lluvia de Estados' },
    toxin: { name: 'Toxina', base: 90, unit: '%', isMetaPos: true, positiveOnly: true, tier: 'meta', note: 'Viral (Solo positivo)' },
    heat: { name: 'Calor', base: 90, unit: '%', isMetaPos: true, positiveOnly: true, tier: 'meta', note: 'Calor (Solo positivo)' },
    cold: { name: 'Frío', base: 90, unit: '%', isMetaPos: false, positiveOnly: true, tier: 'good', note: 'Frío (Solo positivo)' },
    electricity: { name: 'Electricidad', base: 90, unit: '%', isMetaPos: false, positiveOnly: true, tier: 'good', note: 'Electricidad (Solo positivo)' },
    slash: { name: 'Daño Cortante', base: 120, unit: '%', isMetaPos: false, tier: 'good', note: 'Sesgo Cortante' },
    puncture: { name: 'Daño de Perforación', base: 120, unit: '%', isMetaPos: false, tier: 'good', note: 'Perforación' },
    impact: { name: 'Daño de Impacto', base: 120, unit: '%', isMetaPos: false, tier: 'good', note: 'Impacto' },
    status_duration: { name: 'Duración de Estado', base: 100, unit: '%', isMetaPos: false, tier: 'good', note: 'Duración' },
    punch_through: { name: 'Atravesar', base: 2.7, unit: 'm', isMetaPos: false, positiveOnly: true, tier: 'good', note: 'Atraviesa grupos (Solo positivo)' },
    reload_speed: { name: 'Velocidad de Recarga', base: 50, unit: '%', isMetaPos: false, tier: 'good', note: 'Recarga Rápida' },
    magazine_capacity: { name: 'Capacidad de Cargador', base: 50, unit: '%', isMetaPos: false, tier: 'good', note: 'Cargador' },
    ammo_maximum: { name: 'Munición Máxima', base: 90, unit: '%', isMetaPos: false, tier: 'good', note: 'Reserva' },
    projectile_speed: { name: 'Velocidad de Proyectil', base: 90, unit: '%', isMetaPos: false, tier: 'good', note: 'Velocidad perdigones' },
    recoil: { name: 'Retroceso', base: 90, unit: '%', isMetaPos: false, tier: 'good', note: 'Menor patada' },
    zoom: { name: 'Zoom', base: 60, unit: '%', isMetaPos: false, tier: 'good', note: 'Zoom' },
    damage_vs_grineer: { name: 'Daño vs Grineer', base: 45, unit: '%', isMetaPos: false, tier: 'good', note: 'Grineer' },
    damage_vs_corpus: { name: 'Daño vs Corpus', base: 45, unit: '%', isMetaPos: false, tier: 'good', note: 'Corpus' },
    damage_vs_infested: { name: 'Daño vs Infestados', base: 45, unit: '%', isMetaPos: false, tier: 'good', note: 'Infestados' }
  },
  melee: {
    critical_damage: { name: 'Daño Crítico', base: 90, unit: '%', isMetaPos: true, tier: 'god', note: 'Multiplicador Crítico Rey' },
    critical_chance: { name: 'Probabilidad Crítica', base: 180, unit: '%', isMetaPos: true, tier: 'god', note: 'Críticos Rojos (x2 en Ataque Pesado)' },
    range: { name: 'Alcance', base: 1.95, unit: 'm', isMetaPos: true, tier: 'god', note: 'Alcance real en metros' },
    attack_speed: { name: 'Velocidad de Ataque', base: 55, unit: '%', isMetaPos: true, tier: 'god', note: 'Fluidez y Animaciones' },
    initial_combo: { name: 'Combo Inicial', base: 24.5, unit: '', isMetaPos: true, positiveOnly: true, tier: 'god', note: 'Ataque Pesado / Stat-Stick (Solo positivo)' },
    damage: { name: 'Daño Cuerpo a Cuerpo', base: 165, unit: '%', isMetaPos: true, tier: 'meta', note: 'Daño Base' },
    status_chance: { name: 'Probabilidad de Estado', base: 90, unit: '%', isMetaPos: true, tier: 'meta', note: 'Procs' },
    toxin: { name: 'Toxina', base: 90, unit: '%', isMetaPos: true, positiveOnly: true, tier: 'meta', note: 'Viral (Solo positivo)' },
    heat: { name: 'Calor', base: 90, unit: '%', isMetaPos: true, positiveOnly: true, tier: 'meta', note: 'Reducción de Armadura (Solo positivo)' },
    cold: { name: 'Frío', base: 90, unit: '%', isMetaPos: false, positiveOnly: true, tier: 'good', note: 'Frío (Solo positivo)' },
    electricity: { name: 'Electricidad', base: 90, unit: '%', isMetaPos: false, positiveOnly: true, tier: 'good', note: 'Influencia Melee (Solo positivo)' },
    slash: { name: 'Daño Cortante', base: 120, unit: '%', isMetaPos: false, tier: 'good', note: 'Sesgo Cortante' },
    puncture: { name: 'Daño de Perforación', base: 120, unit: '%', isMetaPos: false, tier: 'good', note: 'Perforación' },
    impact: { name: 'Daño de Impacto', base: 120, unit: '%', isMetaPos: false, tier: 'good', note: 'Impacto' },
    status_duration: { name: 'Duración de Estado', base: 100, unit: '%', isMetaPos: false, tier: 'good', note: 'Sangrados más largos' },
    heavy_attack_efficiency: { name: 'Eficiencia Ataque Pesado', base: 75, unit: '%', isMetaPos: false, positiveOnly: true, tier: 'good', note: 'Ataques Pesados (Solo positivo)' },
    combo_duration: { name: 'Duración de Combo', base: 8.1, unit: 's', isMetaPos: false, tier: 'good', note: 'Mantiene Combo' },
    combo_count_chance: { name: 'Prob. Conteo de Combo Adicional', base: 105, unit: '%', isMetaPos: false, positiveOnly: true, tier: 'good', note: 'Combo Rápido (Solo positivo)' },
    finisher_damage: { name: 'Daño de Remate', base: 120, unit: '%', isMetaPos: false, tier: 'good', note: 'Remates (negativo inocuo ideal)' },
    slide_attack_critical_chance: { name: 'Crítico al Deslizar', base: 120, unit: '%', isMetaPos: false, tier: 'good', note: 'Ataque Deslizante (negativo inocuo)' },
    damage_vs_grineer: { name: 'Daño vs Grineer', base: 45, unit: '%', isMetaPos: false, tier: 'good', note: 'Grineer' },
    damage_vs_corpus: { name: 'Daño vs Corpus', base: 45, unit: '%', isMetaPos: false, tier: 'good', note: 'Corpus' },
    damage_vs_infested: { name: 'Daño vs Infestados', base: 45, unit: '%', isMetaPos: false, tier: 'good', note: 'Infestados' }
  },
  archgun: {
    multishot: { name: 'Multidisparo', base: 60, unit: '%', isMetaPos: true, tier: 'god', note: 'Proyectiles' },
    critical_damage: { name: 'Daño Crítico', base: 80, unit: '%', isMetaPos: true, tier: 'god', note: 'Crítico' },
    critical_chance: { name: 'Probabilidad Crítica', base: 100, unit: '%', isMetaPos: true, tier: 'meta', note: 'Prob. Crítica' },
    damage: { name: 'Daño', base: 100, unit: '%', isMetaPos: true, tier: 'meta', note: 'Daño Base' },
    fire_rate: { name: 'Cadencia de Fuego', base: 60, unit: '%', isMetaPos: true, tier: 'meta', note: 'Cadencia' },
    status_chance: { name: 'Probabilidad de Estado', base: 60, unit: '%', isMetaPos: true, tier: 'meta', note: 'Procs' },
    toxin: { name: 'Toxina', base: 120, unit: '%', isMetaPos: true, positiveOnly: true, tier: 'meta', note: 'Viral (Solo positivo)' },
    heat: { name: 'Calor', base: 120, unit: '%', isMetaPos: true, positiveOnly: true, tier: 'meta', note: 'Calor (Solo positivo)' },
    cold: { name: 'Frío', base: 120, unit: '%', isMetaPos: false, positiveOnly: true, tier: 'good', note: 'Frío (Solo positivo)' },
    electricity: { name: 'Electricidad', base: 120, unit: '%', isMetaPos: false, positiveOnly: true, tier: 'good', note: 'Electricidad (Solo positivo)' },
    slash: { name: 'Daño Cortante', base: 90, unit: '%', isMetaPos: false, tier: 'good', note: 'Cortante' },
    puncture: { name: 'Daño de Perforación', base: 90, unit: '%', isMetaPos: false, tier: 'good', note: 'Perforación' },
    impact: { name: 'Daño de Impacto', base: 90, unit: '%', isMetaPos: false, tier: 'good', note: 'Impacto' },
    status_duration: { name: 'Duración de Estado', base: 100, unit: '%', isMetaPos: false, tier: 'good', note: 'Duración' },
    punch_through: { name: 'Atravesar', base: 2.7, unit: 'm', isMetaPos: false, positiveOnly: true, tier: 'good', note: 'Atraviesa (Solo positivo)' },
    reload_speed: { name: 'Velocidad de Recarga', base: 100, unit: '%', isMetaPos: false, tier: 'good', note: 'Recarga' },
    magazine_capacity: { name: 'Capacidad de Cargador', base: 60, unit: '%', isMetaPos: false, tier: 'good', note: 'Cargador' },
    ammo_maximum: { name: 'Munición Máxima', base: 100, unit: '%', isMetaPos: false, tier: 'good', note: 'Munición' },
    recoil: { name: 'Retroceso', base: 90, unit: '%', isMetaPos: false, tier: 'good', note: 'Retroceso' },
    zoom: { name: 'Zoom', base: 60, unit: '%', isMetaPos: false, tier: 'good', note: 'Zoom' },
    damage_vs_grineer: { name: 'Daño vs Grineer', base: 45, unit: '%', isMetaPos: false, tier: 'good', note: 'Grineer' },
    damage_vs_corpus: { name: 'Daño vs Corpus', base: 45, unit: '%', isMetaPos: false, tier: 'good', note: 'Corpus' },
    damage_vs_infested: { name: 'Daño vs Infestados', base: 45, unit: '%', isMetaPos: false, tier: 'good', note: 'Infestados' }
  }
};

// ============================================================================
// 3. PREFIJOS Y SUFIJOS DE NOMBRES DE AGRIETADOS EN WARFRAME
// ============================================================================
const RIVEN_AFFIXES = {
  multishot: { pre: 'Sati', suf: 'can' },
  critical_chance: { pre: 'Crita', suf: 'cron' },
  critical_damage: { pre: 'Acri', suf: 'tis' },
  damage: { pre: 'Visi', suf: 'ata' },
  fire_rate: { pre: 'Croni', suf: 'dra' },
  attack_speed: { pre: 'Croni', suf: 'dra' },
  toxin: { pre: 'Toxi', suf: 'tox' },
  heat: { pre: 'Magna', suf: 'ton' },
  cold: { pre: 'Geli', suf: 'do' },
  electricity: { pre: 'Vexi', suf: 'tio' },
  status_chance: { pre: 'Hera', suf: 'nak' },
  status_duration: { pre: 'Deci', suf: 'des' },
  slash: { pre: 'Sci', suf: 'cton' },
  puncture: { pre: 'Conci', suf: 'nak' },
  impact: { pre: 'Cronti', suf: 'mag' },
  range: { pre: 'Locti', suf: 'tor' },
  punch_through: { pre: 'Feha', suf: 'con' },
  initial_combo: { pre: 'Manti', suf: 'dex' },
  reload_speed: { pre: 'Feva', suf: 'drak' },
  magazine_capacity: { pre: 'Arma', suf: 'tin' },
  ammo_maximum: { pre: 'Amphi', suf: 'bin' },
  projectile_speed: { pre: 'Flight', suf: 'dra' },
  recoil: { pre: 'Zeti', suf: 'vis' },
  zoom: { pre: 'Hera', suf: 'lis' },
  heavy_attack_efficiency: { pre: 'Forti', suf: 'lex' },
  combo_duration: { pre: 'Tempi', suf: 'nem' },
  combo_count_chance: { pre: 'Visi', suf: 'dex' },
  finisher_damage: { pre: 'Puni', suf: 'tor' },
  slide_attack_critical_chance: { pre: 'Plexi', suf: 'nent' },
  damage_vs_grineer: { pre: 'Manti', suf: 'cor' },
  damage_vs_corpus: { pre: 'Argi', suf: 'bin' },
  damage_vs_infested: { pre: 'Puri', suf: 'tox' },
  damage_vs_corrupted: { pre: 'Bane', suf: 'bane' }
};

export function generateRivenName(weaponName, statKeys) {
  if (!statKeys || !statKeys.length) return `${weaponName} Riven Mod`;
  const first = RIVEN_AFFIXES[statKeys[0]]?.pre || 'Crita';
  const last = (statKeys.length > 1 && RIVEN_AFFIXES[statKeys[1]]?.suf) || RIVEN_AFFIXES[statKeys[0]]?.suf || 'can';
  if (statKeys.length >= 3 && RIVEN_AFFIXES[statKeys[1]]) {
    const mid = RIVEN_AFFIXES[statKeys[1]].pre.toLowerCase();
    return `${weaponName} ${first}-${mid}${last}`;
  }
  return `${weaponName} ${first}${last}`;
}

// ============================================================================
// 4. MOTOR DE CÁLCULO DE ESTADÍSTICAS Y TOPES MÁXIMOS
// ============================================================================
export function calculateRivenStatRange(weaponType, disposition, statKey, configType, isNeg = false) {
  const table = BASE_RIVEN_STATS[weaponType] || BASE_RIVEN_STATS.rifle;
  let effectiveKey = statKey;
  if (statKey === 'fatal_crit') effectiveKey = 'critical_damage';
  else if (statKey === 'fatal_multi') effectiveKey = 'multishot';
  else if (statKey === 'fatal_dmg') effectiveKey = 'damage';
  else if (statKey === 'fatal_fire_rate') effectiveKey = 'fire_rate';

  const statInfo = table[effectiveKey] || Object.values(table)[0];
  const disp = disposition || 1.0;

  // Multiplicadores exactos oficiales de Warframe (Wiki oficial de Riven Mods)
  const cfgMultipliers = {
    '2pos_1neg': isNeg ? 0.495 : 1.2375, // Negativo ~49.5% de base, Positivos +23.75%
    '3pos_1neg': isNeg ? 0.75 : 0.9375,  // Negativo 75% de base, Positivos 93.75%
    '2pos_0neg': 0.99,
    '3pos_0neg': 0.75
  };
  const mult = cfgMultipliers[configType] || (isNeg ? 0.495 : 1.2375);

  const minVal = statInfo.base * disp * mult * 0.90;
  const avgVal = statInfo.base * disp * mult * 1.00;
  const maxVal = statInfo.base * disp * mult * 1.10;

  return {
    name: statInfo.name,
    unit: statInfo.unit,
    base: statInfo.base,
    disp,
    mult,
    min: minVal,
    avg: avgVal,
    max: maxVal
  };
}

// ============================================================================
// 5. ESTIMADOR DE PRECIOS SEGÚN DEMANDA Y POPULARIDAD DEL ARMA
// ============================================================================
export function estimateRivenMarketPrices(weapon) {
  const slug = weapon.slug.toLowerCase();
  const pop = POPULAR_RIVEN_WEAPONS.find(p => p.slug === slug);
  const disp = weapon.dis || 1.0;

  let unrolledMin = 40, unrolledMax = 120;
  let decentMin = 150, decentMax = 350;
  let godMin = 700, godMax = 1600;

  if (pop) {
    if (pop.tier === 'S+') {
      unrolledMin = 450; unrolledMax = 700;
      decentMin = 600; decentMax = 1200;
      godMin = 2200; godMax = 5500;
    } else if (pop.tier === 'S') {
      unrolledMin = 250; unrolledMax = 450;
      decentMin = 400; decentMax = 800;
      godMin = 1400; godMax = 3000;
    }
  } else if (disp >= 1.30) {
    unrolledMin = 60; unrolledMax = 150;
    decentMin = 180; decentMax = 400;
    godMin = 800; godMax = 1800;
  } else if (disp <= 0.70) {
    unrolledMin = 20; unrolledMax = 60;
    decentMin = 80; decentMax = 200;
    godMin = 400; godMax = 900;
  }

  return { unrolledMin, unrolledMax, decentMin, decentMax, godMin, godMax };
}

// ============================================================================
// 6. RENDERIZADOR COMPLETO DE LA VISTA DE ESTRATEGIA DE AGRIETADOS
// ============================================================================
let rivenMetaLiveCache = null;
let rivenMetaPromise = null;

function normRivenWeaponKey(name = '') {
  return String(name)
    .toLowerCase()
    .replace(/^(mk1|kuva|tenet|coda|prisma|sancti|rakta|secura|synoid|telos|vaykor|mara|dex|carmine)\s+/g, '')
    .replace(/\s+(prime|wraith|vandal|umbra)$/g, '')
    .replace(/['’]/g, '')
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();
}

// Conversión oficial de Disposición multiplicadora (0.50x–1.55x) a círculos del juego (1 a 5)
function getDispositionPips(dis = 1.0) {
  const d = Number(dis) || 1.0;
  if (d < 0.70) return 1;
  if (d < 0.90) return 2;
  if (d <= 1.10) return 3;
  if (d <= 1.30) return 4;
  return 5;
}

function formatDispositionStars(dis = 1.0) {
  const pips = getDispositionPips(dis);
  return { pips, stars: '●'.repeat(pips) + '○'.repeat(5 - pips) };
}

async function fetchRivenMetaLive(force = false) {
  if (!force && rivenMetaLiveCache) return rivenMetaLiveCache;
  if (force) rivenMetaPromise = null;
  if (!rivenMetaPromise) {
    rivenMetaPromise = fetch('/api/riven-meta' + (force ? '?refresh=1' : ''))
      .then((r) => (r.ok ? r.json() : null))
      .then((j) => {
        if (j?.weeklyByKey) rivenMetaLiveCache = j;
        return rivenMetaLiveCache;
      })
      .catch(() => rivenMetaLiveCache);
  }
  return rivenMetaPromise;
}

function resolveLiveRivenPricing(weapon, weeklyByKey) {
  const fallback = estimateRivenMarketPrices(weapon);
  const hit = weeklyByKey ? weeklyByKey[normRivenWeaponKey(weapon.n)] : null;
  if (!hit || (!hit.unrolled && !hit.rerolled)) {
    return {
      isLive: false,
      uLow: fallback.unrolledMin,
      uHigh: fallback.unrolledMax,
      rLow: fallback.decentMin,
      rHigh: fallback.decentMax,
      sLow: Math.round(fallback.decentMax * 1.25),
      sHigh: Math.round(fallback.godMin * 0.9),
      godLow: fallback.godMin,
      maxReal: fallback.godMax,
      unrolledRange: `${fallback.unrolledMin} – ${fallback.unrolledMax}`,
      unrolledSub: 'Estimado · sin ventas DE esta semana',
      decentRange: `${fallback.decentMin} – ${fallback.decentMax}`,
      decentSub: 'Estimado · 2 positivos útiles',
      godRange: `${fallback.godMin.toLocaleString()} – ${fallback.godMax.toLocaleString()}+`,
      godSub: 'Estimado · God Roll',
      pop: 0,
    };
  }

  const u = hit.unrolled;
  const r = hit.rerolled || hit.unrolled;
  // Usar mediana y promedio reales (evitando outliers de 2p por regalos entre amigos en `min`)
  const uBaseLow = u ? Math.min(u.median || u.avg, u.avg || u.median) : Math.round((r.median || r.avg) * 0.65);
  const uBaseHigh = u ? Math.max(u.median || u.avg, u.avg || u.median) : (r.median || r.avg);
  const uLow = Math.max(5, Math.round(uBaseLow * 0.85));
  const uHigh = Math.max(uLow, uBaseHigh);

  const rLow = Math.max(uLow, Math.min(r.median || r.avg, r.avg || r.median));
  const rHigh = Math.max(rLow, Math.max(r.median || r.avg, r.avg || r.median));
  const maxReal = Math.max(rHigh, r.max || Math.round(rHigh * 2));
  const sLow = rHigh;
  const sHigh = Math.max(sLow, Math.round(rHigh + (maxReal - rHigh) * 0.45));
  const godLow = Math.max(rHigh, Math.round(rHigh + (maxReal - rHigh) * 0.35));
  const pop = Math.max(r?.pop || 0, u?.pop || 0);

  return {
    isLive: true,
    uLow,
    uHigh,
    rLow,
    rHigh,
    sLow,
    sHigh,
    godLow,
    maxReal,
    unrolledRange: `${uLow.toLocaleString()} – ${uHigh.toLocaleString()}`,
    unrolledSub: u ? `DE esta semana · Mediana ${u.median}p (Pop ${u.pop})` : 'Basado en ventas DE esta semana',
    decentRange: `${rLow.toLocaleString()} – ${rHigh.toLocaleString()}`,
    decentSub: `DE esta semana · Prom. rolado ${r.avg}p`,
    godRange: `${rHigh.toLocaleString()} – ${maxReal.toLocaleString()}`,
    godSub: `DE esta semana · Máximo real ${maxReal.toLocaleString()}p`,
    pop,
    avg: r.avg,
    med: r.median,
  };
}

export function renderRivenStrategyView(root, initialSlug = 'torid') {
  let weapons = (rivenMetaLiveCache?.weapons?.length ? rivenMetaLiveCache.weapons : D.rivens?.weapons) || [];
  let currentWeapon = weapons.find(w => w.slug === initialSlug) || weapons[0] || {
    slug: 'torid',
    n: 'Torid',
    i: 'items/images/en/thumbs/torid.44456f26160f4ece65656c524c4692fe.128x128.png',
    g: 'primary',
    rt: 'rifle',
    dis: 1.30,
    mr: 4
  };

  let activeTab = 'calculator'; // 'calculator' | 'market' | 'strategy'

  function getWeaponCategoryKey(rt) {
    if (rt === 'shotgun') return 'shotgun';
    if (rt === 'pistol' || rt === 'kitgun') return 'pistol';
    if (rt === 'melee' || rt === 'zaw') return 'melee';
    if (rt === 'archgun') return 'archgun';
    return 'rifle';
  }

  function renderView() {
    const w = currentWeapon;
    const catKey = getWeaponCategoryKey(w.rt);
    const livePricing = resolveLiveRivenPricing(w, rivenMetaLiveCache?.weeklyByKey);
    const weaponNameEs = t(w.n, w.n);

    // Círculos oficiales de disposición (0.50x–1.55x -> 1 a 5)
    const { pips: disPips, stars: disStars } = formatDispositionStars(w.dis);

    // Barra de armas más buscadas: en vivo desde DE weeklyRivensPC.json o fallback
    const quickList = (rivenMetaLiveCache?.topWeekly?.length)
      ? rivenMetaLiveCache.topWeekly.map((x) => ({ slug: x.slug, name: x.name, tag: `~${x.avg}p` }))
      : POPULAR_RIVEN_WEAPONS.map((p) => ({ slug: p.slug, name: p.name, tag: p.tier }));

    root.innerHTML = `
      <section class="page-head">
        <div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:12px;">
          <div>
            <h1>🌀 Simulador Holográfico & Calculadora de Rivens</h1>
            <p>Calculadora oficial por disposición con atributos válidos en juego, precios reales semanales de <b>Digital Extremes</b> (<i>Sin Rollear</i> y <i>Rolado</i>) y subastas activas en <b>warframe.market</b>.</p>
          </div>
          <div style="display:flex;gap:8px;align-items:center;flex-wrap:wrap;">
            ${rivenMetaLiveCache?.meta?.live ? '<span class="badge ok">🟢 Oficial DE + Disposiciones en vivo</span>' : '<span class="badge">⏳ Sincronizando datos DE…</span>'}
            <button class="btn ghost" id="btn-quick-market" style="border-color:#38bdf8;color:#38bdf8;">🛒 Ver Subastas en Vivo</button>
          </div>
        </div>
      </section>

      <!-- BARRA DE ACCESO RÁPIDO A ARMAS MÁS BUSCADAS ESTA SEMANA (DE OFICIAL) -->
      <div class="riven-quick-pills-wrap">
        <span class="quick-pill-label">${rivenMetaLiveCache?.topWeekly?.length ? '🔥 Top 15 Rivens Más Populares Esta Semana (DE):' : '🔥 Armas Más Buscadas:'}</span>
        <div class="quick-nav-pills">
          ${quickList.map(p => `
            <button class="pill ${p.slug === w.slug ? 'on active-pill' : ''}" data-slug="${esc(p.slug)}">
              ${esc(p.name)} <small style="color:var(--gold);font-weight:900;">${esc(p.tag)}</small>
            </button>
          `).join('')}
        </div>
      </div>

      <!-- BUSCADOR DE ARMA -->
      <div class="toolbar" style="margin-top:12px;position:relative;">
        <div style="position:relative;flex:1;min-width:280px;">
          <input type="search" id="riven-weapon-search" placeholder="🔍 Escribe para buscar arma (ej. Torid, Boar, Burston, Dual Toxocyst, Magistar, Latron, Felarx…)" value="" autocomplete="off">
          <div id="riven-search-dropdown" class="riven-search-dropdown hidden"></div>
        </div>
        <div class="seg" id="riven-view-tabs">
          <button data-tab="calculator" class="${activeTab === 'calculator' ? 'on' : ''}">🧮 Calculadora & Simulador God Roll</button>
          <button data-tab="market" class="${activeTab === 'market' ? 'on' : ''}">🛒 Subastas en Vivo</button>
          <button data-tab="strategy" class="${activeTab === 'strategy' ? 'on' : ''}">💠 Guía Transmutador & Kuva</button>
        </div>
      </div>

      <!-- TARJETA CABECERA DEL ARMA SELECCIONADA -->
      <article class="card wide riven-weapon-hero">
        <div class="riven-hero-grid">
          <div class="riven-hero-left">
            <div class="riven-avatar-box">
              ${img(imgM(w.i), 'riven-avatar-img', w.n)}
            </div>
            <div class="riven-hero-details">
              <h2>${esc(weaponNameEs)} <small style="color:#93c5fd;font-size:1rem;font-weight:500;">(${esc(w.n)})</small></h2>
              <div class="meta" style="margin-top:6px;">
                <span class="badge type">${esc(w.rt.toUpperCase())}</span>
                <span class="badge">Maestría ${w.mr}</span>
                <span class="badge ok" title="Multiplicador oficial de stats del Riven (escala 0.50x a 1.55x)">Disposición: ${w.dis.toFixed(2)}x (${disStars} · ${disPips}/5)</span>
                ${livePricing.isLive ? `<span class="badge gold" title="Índice de popularidad semanal oficial en intercambios de PC (Digital Extremes)">🔥 Pop DE Semana: ${livePricing.pop}</span>` : ''}
              </div>
            </div>
          </div>

          <!-- PRECIOS REALES SEMANALES OFICIALES (DIGITAL EXTREMES) -->
          <div class="riven-hero-pricing">
            <div class="pricing-badge-row">
              <div class="pricing-pill unrolled">
                <span class="pill-title">${livePricing.isLive ? '🟢 Sin Rollear (0 Rerolls)' : 'Sin Rollear (Estimado)'}</span>
                <span class="pill-price"><b>${livePricing.unrolledRange}</b> <span class="coin"></span></span>
                <small>${esc(livePricing.unrolledSub)}</small>
              </div>
              <div class="pricing-pill decent">
                <span class="pill-title">${livePricing.isLive ? '🟢 Rolado Promedio (DE)' : 'Tirada Jugable (Estimado)'}</span>
                <span class="pill-price"><b>${livePricing.decentRange}</b> <span class="coin"></span></span>
                <small>${esc(livePricing.decentSub)}</small>
              </div>
              <div class="pricing-pill godroll">
                <span class="pill-title">${livePricing.isLive ? '🟢 Tope / God Roll (DE)' : 'God Roll (Estimado)'}</span>
                <span class="pill-price"><b>${livePricing.godRange}</b> <span class="coin"></span></span>
                <small>${esc(livePricing.godSub)}</small>
              </div>
            </div>
          </div>
        </div>
      </article>

      <!-- ÁREA DINÁMICA SEGÚN PESTAÑA -->
      <div id="riven-tab-content" style="margin-top:16px;"></div>
    `;

    renderTabContent();
    attachGlobalEvents();
  }

  function renderTabContent() {
    const area = $('#riven-tab-content', root);
    if (!area) return;

    if (activeTab === 'calculator') {
      renderCalculatorTab(area);
    } else if (activeTab === 'market') {
      renderMarketTab(area);
    } else if (activeTab === 'strategy') {
      renderStrategyTab(area);
    }
  }

  // ==========================================================================
  // PESTAÑA 1: ESTRATEGIA GOD ROLL PASO A PASO
  // ==========================================================================
  function renderStrategyTab(container) {
    const w = currentWeapon;
    const weaponNameEs = t(w.n, w.n);
    const catKey = getWeaponCategoryKey(w.rt);
    const table = BASE_RIVEN_STATS[catKey] || BASE_RIVEN_STATS.rifle;

    // Obtener positivos y negativos
    const metaPositives = Object.entries(table).filter(([k, v]) => v.isMetaPos);
    const harmlessNegatives = Object.entries(table).filter(([k, v]) => HARMLESS_NEG_KEYS.includes(k));

    container.innerHTML = `
      <div class="grid cards" style="grid-template-columns:repeat(auto-fit,minmax(330px,1fr));gap:16px;">
        <!-- PASO 1: BLOQUEO DE STAT (TRAIT LOCKING) & COSTE DE KUVA -->
        <div class="card riven-strategy-card">
          <div class="step-num-badge">PASO 1</div>
          <h3>🔒 Bloqueo de Atributo (Trait Locking) & Kuva</h3>
          <p class="muted small">Cómo congelar tu mejor estadística mientras buscas el resto con Kuva.</p>
          <div class="strategy-alert-box info">
            <b>Mecánica Oficial de Bloqueo (Riven Trait Locking):</b>
            <p>En el menú de mods de Warframe <b>SÍ es posible bloquear 1 atributo</b> haciendo clic en el candado junto al stat. Ese atributo conservará tanto su tipo de efecto como su valor numérico exacto.</p>
          </div>
          <ul class="strategy-check-list">
            <li><b>Coste de Kuva Duplicado:</b> Al tener 1 stat bloqueado, cada reroll cuesta <b>el doble de Kuva</b>. Si tu Riven ya alcanzó el tope de 3.500 Kuva, <b>rolear con stat bloqueado costará 7.000 Kuva por tirada</b>.</li>
            <li><b>Estructura Congelada:</b> Bloquear un stat también congela la estructura de la carta (por ejemplo, si ya tiene negativo, se preservará la disposición con negativo).</li>
            <li><b>¿Cuándo usar el Bloqueo?:</b> Si te sale un stat S+ (como Multidisparo >135% o Daño Crítico alto con negativo inocuo), <b>bloquéalo</b> para buscar el segundo positivo sin arriesgarte a perder el stat estrella.</li>
            <li><b>¡Atención al Menú!:</b> El bloqueo es por sesión en la interfaz. Si sales por completo del menú de mods, verifica que el candado siga activo antes de volver a tirar para no perder tu stat por error.</li>
          </ul>
        </div>

        <!-- PASO 2: EMPALME Y TRANSMUTADOR -->
        <div class="card riven-strategy-card">
          <div class="step-num-badge">PASO 2</div>
          <h3>💠 Empalme & Transmutador de Agrietados</h3>
          <p class="muted small">¿Cuándo usar el Transmutador de Agrietados y los Fragmentos de Agrietado?</p>
          <div class="strategy-alert-box info">
            <b>¿Cómo funciona el Transmutador?</b>
            <p>Se obtiene al derrotar al <b>Hydrolyst en las Llanuras de Eidolon</b>. Permite fusionar <b>4 Rivens no deseados</b> para convertirlos en <b>1 Riven velado nuevo</b>.</p>
          </div>
          <ul class="strategy-check-list">
            <li><b>Cuándo Transmutar:</b> Úsalo cuando acumules Rivens de armas inservibles o sin mercado (como Fang, Stug, Kestrel, Cronus) o cuando llegues al límite máximo de ranuras de Rivens.</li>
            <li><b>¡Cuidado!:</b> NUNCA transmutes Rivens de armas que tengan versión Incarnon, Kuva o Tenet.</li>
            <li><b>Fragmentos de Agrietado (Riven Slivers):</b> Visita semanal obligatoria a <b>Palladino en Iron Wake (Tierra)</b> cada lunes: canjea 10 fragmentos por 2 Rivens velados + 35.000 Kuva gratis.</li>
            <li><b>Descodificador de Agrietados:</b> Si el desafío es molesto (ej. matar pilotos en el aire), usa un Descodificador de Teshin por 20 Esencias de Acero.</li>
          </ul>
        </div>

        <!-- PASO 3: LA FÓRMULA DEL GOD ROLL -->
        <div class="card riven-strategy-card">
          <div class="step-num-badge">PASO 3</div>
          <h3>🧬 La Fórmula Matemática del God Roll (2+ 1-)</h3>
          <p class="muted small">¿Por qué tener un stat negativo es el secreto para alcanzar los números más altos?</p>
          <div class="strategy-alert-box success">
            <b>El Multiplicador Oculto:</b>
            <p>Un Riven con <b>2 Positivos + 1 Negativo inocuo</b> activa un multiplicador oculto de <b>+25% en los stats positivos</b>. Sin el negativo, los stats positivos son hasta un 35% más bajos.</p>
          </div>
          <div class="godroll-comparison-box">
            <div class="godroll-row highlight">
              <span class="combo-tag s-tier">👑 2 Positivos + 1 Negativo</span>
              <span class="combo-desc"><b>+25% bono de potencia:</b> Alcanza los porcentajes más altos posibles en el juego (Tier S+).</span>
            </div>
            <div class="godroll-row">
              <span class="combo-tag a-tier">⚔️ 3 Positivos + 1 Negativo</span>
              <span class="combo-desc"><b>+20% bono:</b> Muy versátil con 3 estadísticas útiles, pero sus valores individuales son ~20% menores.</span>
            </div>
            <div class="godroll-row">
              <span class="combo-tag c-tier">⚠️ Sin Negativo (2+0 o 3+0)</span>
              <span class="combo-desc"><b>Sin bono:</b> Los valores son bajos y nunca alcanzarán los topes máximos de mercado.</span>
            </div>
          </div>
        </div>
      </div>

      <!-- MEJORES POSITIVOS Y NEGATIVOS PARA EL ARMA SELECCIONADA -->
      <article class="card wide" style="margin-top:20px;">
        <header>
          <div>
            <h3>🎯 Estadísticas Ideales para ${esc(weaponNameEs)}</h3>
            <p class="muted small">Prioridad de búsqueda al tirar con Kuva para esta arma específica.</p>
          </div>
        </header>

        <div class="two" style="gap:20px;margin-top:12px;">
          <!-- POSITIVOS META -->
          <div class="stat-category-panel">
            <h4 style="color:#4ade80;display:flex;align-items:center;gap:8px;">
              <span>✅</span> Mejores Atributos Positivos (Prioridad Alta)
            </h4>
            <div class="stat-pills-list">
              ${metaPositives.map(([k, s]) => `
                <div class="stat-meta-item">
                  <span class="attr pos">${esc(s.name)}</span>
                  <span class="stat-note">${getStatExplanation(k, catKey)}</span>
                </div>
              `).join('')}
            </div>
          </div>

          <!-- NEGATIVOS INOCUOS Y PELIGROSOS -->
          <div class="stat-category-panel">
            <h4 style="color:#38bdf8;display:flex;align-items:center;gap:8px;">
              <span>🛡️</span> Negativos Inocuos (Los que potencian el Riven sin penalizar)
            </h4>
            <div class="stat-pills-list">
              ${harmlessNegatives.map(([k, s]) => `
                <div class="stat-meta-item">
                  <span class="attr neg">${esc(s.name)}</span>
                  <span class="stat-note">${getNegativeExplanation(k, catKey)}</span>
                </div>
              `).join('')}
            </div>

            <h4 style="color:#f87171;margin-top:16px;display:flex;align-items:center;gap:8px;">
              <span>☠️</span> Negativos Destructores (¡Arruinan el Riven al Instante!)
            </h4>
            <div class="stat-meta-item fatal">
              <span class="attr neg" style="background:rgba(239,68,68,.2);border-color:#ef4444;color:#fca5a5;">-Daño Crítico o -Prob. Crítica</span>
              <span class="stat-note">Anula por completo el daño crítico del arma. Reroll obligatorio.</span>
            </div>
            <div class="stat-meta-item fatal">
              <span class="attr neg" style="background:rgba(239,68,68,.2);border-color:#ef4444;color:#fca5a5;">-Multidisparo</span>
              <span class="stat-note">Reduce los proyectiles a cero o la mitad. Totalmente inservible.</span>
            </div>
            <div class="stat-meta-item fatal">
              <span class="attr neg" style="background:rgba(239,68,68,.2);border-color:#ef4444;color:#fca5a5;">-Daño Total o -Cadencia Extrema</span>
              <span class="stat-note">Destruye el DPS y la agilidad del arma.</span>
            </div>
          </div>
        </div>
      </article>
    `;
  }

  const HARMLESS_NEG_KEYS = [
    'zoom', 'recoil', 'impact', 'puncture', 'damage_vs_infested',
    'ammo_maximum', 'finisher_damage', 'slide_attack_critical_chance'
  ];
  const FATAL_NEG_KEYS = [
    'critical_damage', 'critical_chance', 'multishot', 'damage',
    'fire_rate', 'attack_speed', 'status_chance', 'slash', 'range',
    'fatal_crit', 'fatal_multi', 'fatal_dmg', 'fatal_fire_rate'
  ];

  // Helper para generar opciones agrupadas y destacadas con estrellas (filtrando negativos imposibles)
  function renderStatSelectOptions(table, isNeg, selectedKey) {
    if (isNeg) {
      const negEntries = Object.entries(table).filter(([, v]) => !v.positiveOnly);
      const harmless = negEntries.filter(([k]) => HARMLESS_NEG_KEYS.includes(k));
      const fatal = negEntries.filter(([k]) => FATAL_NEG_KEYS.includes(k));
      const situational = negEntries.filter(([k]) => !HARMLESS_NEG_KEYS.includes(k) && !FATAL_NEG_KEYS.includes(k));

      return `
        <optgroup label="🛡️ NEGATIVOS INOCUOS / TOP ROLL (Bono +23.75% · Mínima Penalización)">
          ${harmless.map(([k, s]) => `
            <option value="${k}" ${k === selectedKey ? 'selected' : ''}>
              ⭐ - ${s.name} ${s.note ? `(${s.note})` : ''}
            </option>
          `).join('')}
        </optgroup>
        <optgroup label="⚠️ NEGATIVOS MODERADOS / SITUACIONALES (Válidos en juego)">
          ${situational.map(([k, s]) => `
            <option value="${k}" ${k === selectedKey ? 'selected' : ''}>
              🔹 - ${s.name} ${s.note ? `(${s.note})` : ''}
            </option>
          `).join('')}
        </optgroup>
        <optgroup label="☠️ NEGATIVOS FATALES / DESTRUCTORES (¡Arruinan la build!)">
          ${fatal.map(([k, s]) => `
            <option value="${k}" ${k === selectedKey ? 'selected' : ''}>
              ☠️ - ${s.name} (Fatal: destruye el daño/viabilidad)
            </option>
          `).join('')}
        </optgroup>
      `;
    }

    const godStats = Object.entries(table).filter(([k, v]) => v.tier === 'god');
    const metaStats = Object.entries(table).filter(([k, v]) => v.tier === 'meta');
    
    // Físicos y Elementales:
    const elemPhysicalKeys = ['slash', 'puncture', 'impact', 'cold', 'electricity'];
    const elemPhysicalStats = Object.entries(table).filter(([k, v]) => elemPhysicalKeys.includes(k));
    
    // Utilidad y Estado:
    const utilityKeys = ['status_duration', 'punch_through', 'reload_speed', 'magazine_capacity', 'projectile_speed', 'heavy_attack_efficiency', 'combo_duration', 'combo_count_chance', 'ammo_maximum'];
    const utilityStats = Object.entries(table).filter(([k, v]) => utilityKeys.includes(k));
    
    // Facciones:
    const factionKeys = ['damage_vs_grineer', 'damage_vs_corpus', 'damage_vs_corrupted', 'damage_vs_infested'];
    const factionStats = Object.entries(table).filter(([k, v]) => factionKeys.includes(k));

    // Otros:
    const otherKeys = ['zoom', 'recoil', 'finisher_damage', 'slide_attack_critical_chance'];
    const otherStats = Object.entries(table).filter(([k, v]) => otherKeys.includes(k));

    return `
      <optgroup label="👑 ATRIBUTOS TOP GOD ROLL (Tier S+ · Máxima Prioridad)">
        ${godStats.map(([k, s]) => `
          <option value="${k}" ${k === selectedKey ? 'selected' : ''}>
            ⭐ + ${s.name} ${s.note ? `— ${s.note}` : ''}
          </option>
        `).join('')}
      </optgroup>
      <optgroup label="✨ ATRIBUTOS META PRINCIPALES (Tier S)">
        ${metaStats.map(([k, s]) => `
          <option value="${k}" ${k === selectedKey ? 'selected' : ''}>
            ✨ + ${s.name} ${s.note ? `— ${s.note}` : ''}
          </option>
        `).join('')}
      </optgroup>
      ${elemPhysicalStats.length > 0 ? `
        <optgroup label="⚔️ DAÑO ELEMENTAL Y FÍSICO">
          ${elemPhysicalStats.map(([k, s]) => `
            <option value="${k}" ${k === selectedKey ? 'selected' : ''}>
              ⚔️ + ${s.name} ${s.note ? `— ${s.note}` : ''}
            </option>
          `).join('')}
        </optgroup>
      ` : ''}
      ${utilityStats.length > 0 ? `
        <optgroup label="💠 UTILIDAD Y ESTADO">
          ${utilityStats.map(([k, s]) => `
            <option value="${k}" ${k === selectedKey ? 'selected' : ''}>
              🔹 + ${s.name} ${s.note ? `— ${s.note}` : ''}
            </option>
          `).join('')}
        </optgroup>
      ` : ''}
      ${factionStats.length > 0 ? `
        <optgroup label="🎯 DAÑO A FACCIONES">
          ${factionStats.map(([k, s]) => `
            <option value="${k}" ${k === selectedKey ? 'selected' : ''}>
              🎯 + ${s.name} ${s.note ? `— ${s.note}` : ''}
            </option>
          `).join('')}
        </optgroup>
      ` : ''}
      ${otherStats.length > 0 ? `
        <optgroup label="⚖️ OTROS ATRIBUTOS">
          ${otherStats.map(([k, s]) => `
            <option value="${k}" ${k === selectedKey ? 'selected' : ''}>
              ⚖️ + ${s.name} ${s.note ? `— ${s.note}` : ''}
            </option>
          `).join('')}
        </optgroup>
      ` : ''}
    `;
  }

  // ==========================================================================
  // PESTAÑA 2: CALCULADORA & SIMULADOR HOLOGRÁFICO GOD ROLL
  // ==========================================================================
  function renderCalculatorTab(container) {
    const w = currentWeapon;
    const weaponNameEs = t(w.n, w.n);
    const catKey = getWeaponCategoryKey(w.rt);
    const table = BASE_RIVEN_STATS[catKey] || BASE_RIVEN_STATS.rifle;

    const RIVEN_SPLICES = {
      none: { label: 'Ninguno (Riven Estándar)', name: 'Ninguno', base: 0, unit: '', note: 'Sin bonificación de empalme' },
      ammo_eff: { label: '💠 Eficiencia de Munición (Empalme)', name: 'Eficiencia de Munición', base: 35.0, unit: '%', prefix: '+', tier: 'god', note: 'Disparos sin gastar munición del cargador (receta: Cargador + Recarga o Retroceso + Munición Máxima)' },
      reload_spd: { label: '💠 Velocidad de Recarga (Empalme)', name: 'Velocidad de Recarga', base: 35.0, unit: '%', prefix: '+', tier: 'meta', note: 'Acelera notablemente la recarga del arma' },
      recoil_red: { label: '💠 Reducción de Retroceso (Empalme)', name: 'Reducción de Retroceso', base: 40.0, unit: '%', prefix: '-', tier: 'good', note: 'Disparos mucho más estables y agrupados' },
      mag_cap: { label: '💠 Capacidad de Cargador (Empalme)', name: 'Capacidad de Cargador', base: 35.0, unit: '%', prefix: '+', tier: 'good', note: 'Incrementa los proyectiles por tambor o cargador' },
      proj_spd: { label: '💠 Velocidad de Proyectil (Empalme)', name: 'Velocidad de Proyectil', base: 45.0, unit: '%', prefix: '+', tier: 'good', note: 'Aumenta velocidad de viaje y alcance efectivo' },
      punch_through: { label: '💠 Atravesar / Penetración (Empalme)', name: 'Atravesar', base: 1.5, unit: 'm', prefix: '+', tier: 'good', note: 'Perfora enemigos en fila y coberturas' },
      holster_spd: { label: '💠 Velocidad de Cambio (Empalme)', name: 'Velocidad de Cambio', base: 40.0, unit: '%', prefix: '+', tier: 'good', note: 'Permite cambiar instantáneamente entre armas' }
    };

    let currentCfg = '3pos_1neg';
    let currentSplice = 'none';
    let currentSpliceVal = null;
    let lockedSlotIdx = -1; // -1 = sin candado

    // Slots iniciales adaptados a la clase de arma (Melee vs Armas de fuego)
    const defaultPos = catKey === 'melee'
      ? ['critical_damage', 'range', 'attack_speed']
      : ['multishot', 'critical_damage', 'critical_chance'];
    const defaultNeg = catKey === 'melee' ? 'finisher_damage' : 'zoom';

    let slots = [
      { id: 0, type: 'pos', stat: defaultPos[0], val: null },
      { id: 1, type: 'pos', stat: defaultPos[1], val: null },
      { id: 2, type: 'pos', stat: defaultPos[2], val: null },
      { id: 3, type: 'neg', stat: defaultNeg, val: null }
    ];

    function calculateSpliceRange(spliceKey, disposition, configType) {
      const info = RIVEN_SPLICES[spliceKey];
      if (!info || info.base === 0) return null;
      const disp = disposition || 1.0;
      const cfgMultipliers = {
        '2pos_1neg': 1.25,
        '3pos_1neg': 0.94,
        '2pos_0neg': 1.00,
        '3pos_0neg': 0.75
      };
      const mult = cfgMultipliers[configType] || 1.25;

      const minVal = info.base * disp * mult * 0.90;
      const avgVal = info.base * disp * mult * 1.00;
      const maxVal = info.base * disp * mult * 1.10;

      return {
        name: info.name,
        unit: info.unit,
        prefix: info.prefix || '+',
        base: info.base,
        disp,
        mult,
        min: minVal,
        avg: avgVal,
        max: maxVal
      };
    }

    function getSpliceEvaluation(val, range) {
      const rawPct = range.max > 0 ? (val / range.max) * 100 : 0;
      const clampedPct = Math.min(100, Math.max(0, rawPct));

      let verdictClass = 'verdict-mid';
      let verdictBadge = 'RANGO MEDIO / JUGABLE';
      let adviceText = '';

      if (rawPct > 100.5) {
        verdictClass = 'verdict-god';
        verdictBadge = '🌟 SUPERA TOPE ESTÁNDAR (100%+)';
        adviceText = `¡Empalme extraordinario! Tu valor de <b>${range.prefix}${val}${range.unit}</b> supera el tope teórico base (${range.prefix}${range.max.toFixed(1)}${range.unit}). Ocurre por combinaciones de armas Coda/Kuva o disposiciones heredadas.`;
      } else if (clampedPct >= 93) {
        verdictClass = 'verdict-god';
        verdictBadge = '🌟 TIRO PERFECTO DE FÁBRICA (95%+)';
        adviceText = `¡Empalme perfecto! Tu <b>${range.prefix}${val}${range.unit}</b> roza el tope absoluto teórico de <b>${range.prefix}${range.max.toFixed(1)}${range.unit}</b>. Máxima optimización para tu build.`;
      } else if (clampedPct >= 82) {
        verdictClass = 'verdict-great';
        verdictBadge = '🔥 EXCELENTE (TIER S / A+)';
        adviceText = `Muy alto: tienes el <b>${clampedPct.toFixed(1)}% del tope teórico</b> (máximo: ${range.prefix}${range.max.toFixed(1)}${range.unit}). Rendimiento formidable en Camino de Acero.`;
      } else if (clampedPct >= 68) {
        verdictClass = 'verdict-mid';
        verdictBadge = '⚖️ RANGO MEDIO / JUGABLE';
        adviceText = `Tu valor de <b>${range.prefix}${val}${range.unit}</b> es jugable pero está algo lejos del tope de <b>${range.prefix}${range.max.toFixed(1)}${range.unit}</b> (promedio: ${range.prefix}${range.avg.toFixed(1)}${range.unit}).`;
      } else {
        verdictClass = 'verdict-low';
        verdictBadge = '📉 EMPALME BAJO';
        adviceText = `Tu valor de <b>${range.prefix}${val}${range.unit}</b> está en la franja baja (tope potencial: ${range.prefix}${range.max.toFixed(1)}${range.unit}).`;
      }

      return { rawPct, clampedPct, verdictClass, verdictBadge, adviceText };
    }

    function syncSlotsForCfg(cfg) {
      const validNeg = (s) => s && s.type === 'neg' && table[s.stat] && !table[s.stat].positiveOnly;
      const validPos = (s, fallback) => (s && s.type === 'pos' && table[s.stat]) ? s : { id: 0, type: 'pos', stat: fallback, val: null };
      const existingNeg = slots.find(validNeg) || { id: 3, type: 'neg', stat: defaultNeg, val: null };
      const p1 = validPos(slots[0], defaultPos[0]);
      const p2 = validPos(slots[1], defaultPos[1]);
      const p3 = validPos(slots[2], defaultPos[2]);

      if (cfg === '2pos_1neg') {
        slots = [p1, p2, existingNeg];
      } else if (cfg === '3pos_1neg') {
        slots = [p1, p2, p3, existingNeg];
      } else if (cfg === '2pos_0neg') {
        slots = [p1, p2];
      } else if (cfg === '3pos_0neg') {
        slots = [p1, p2, p3];
      }
      if (lockedSlotIdx >= slots.length) lockedSlotIdx = -1;
    }

    container.innerHTML = `
      <!-- CARD DESTACADO: FÓRMULA MATEMÁTICA DEL GOD ROLL -->
      <div class="riven-formula-highlight">
        <div class="rfh-left">
          <span class="rfh-icon">🧬</span>
          <div>
            <h4>Fórmula Matemática del God Roll: ¿Por qué el Negativo Inocuo activa el Multiplicador +25%?</h4>
            <p>
              Un Riven sin negativo sufre una penalización oculta de hasta <b>-35%</b> en sus valores. Para alcanzar el <b>tope máximo del juego</b>, el Riven debe tener un <b>Negativo Inocuo</b> (como <i>-Zoom</i> o <i>-Retroceso</i>). Con el <b>Candado 🔒 (Trait Locking)</b> aseguras tu mejor stat por <b>7.000 Kuva por ciclo</b>, y con el <b>Empalme de Agrietado 💠</b> agregas un bono utilitario permanente.
            </p>
          </div>
        </div>
        <div class="rfh-badges">
          <span class="rfh-pill s-tier">👑 2+ 1- : +25% Bono Máximo</span>
          <span class="rfh-pill a-tier">⚔️ 3+ 1- : +20% Bono Versátil</span>
          <span class="rfh-pill kuva-pill">🔒 Candado: 7.000 Kuva / ciclo</span>
        </div>
      </div>

      <!-- ESTRUCTURA SPLIT EN 2 COLUMNAS (Aprovecha todo el ancho) -->
      <div class="riven-calc-split-container">
        <!-- COLUMNA IZQUIERDA: CARTA HOLOGRÁFICA GRANDE Y EN VIVO -->
        <div class="riven-calc-card-col">
          <div id="calc-hologram-card-box" class="sticky-card"></div>
        </div>

        <!-- COLUMNA DERECHA: CONFIGURACIÓN Y CASILLAS HACIA ABAJO -->
        <div class="riven-calc-controls-col">
          <div class="calc-cfg-header-card">
            <div class="calc-input-group" style="flex:1.2;min-width:240px;">
              <label>1. Tipo de Tirada en el Riven (Estructura de Atributos):</label>
              <select id="calc-cfg-select" class="calc-select" style="font-size:0.95rem;font-weight:700;">
                <option value="3pos_1neg" ${currentCfg === '3pos_1neg' ? 'selected' : ''}>⚔️ 3 Positivos + 1 Negativo (Bono +20% · 4 Estadísticas)</option>
                <option value="2pos_1neg" ${currentCfg === '2pos_1neg' ? 'selected' : ''}>👑 2 Positivos + 1 Negativo (God Roll Puro · Bono +25% · 3 Estadísticas)</option>
                <option value="2pos_0neg" ${currentCfg === '2pos_0neg' ? 'selected' : ''}>⚖️ 2 Positivos sin Negativo (2 Estadísticas)</option>
                <option value="3pos_0neg" ${currentCfg === '3pos_0neg' ? 'selected' : ''}>📉 3 Positivos sin Negativo (Valores Bajos · 3 Estadísticas)</option>
              </select>
            </div>
            <div class="calc-input-group" style="flex:1.1;min-width:230px;">
              <label>2. Empalme de Agrietado (Riven Splice):</label>
              <select id="calc-splice-select" class="calc-select" style="font-size:0.95rem;font-weight:700;">
                ${Object.entries(RIVEN_SPLICES).map(([k, sp]) => `
                  <option value="${k}" ${k === currentSplice ? 'selected' : ''}>${sp.label}</option>
                `).join('')}
              </select>
            </div>
            <div class="calc-input-group" style="text-align:right;flex:none;">
              <label style="color:#94a3b8;">Disposición:</label>
              <span class="badge ok" style="font-size:0.95rem;padding:6px 14px;">${w.dis.toFixed(2)}x</span>
            </div>
          </div>

          <!-- CONTENEDOR DE SLOTS APILADOS -->
          <div id="calc-slots-wrapper" class="calc-slots-container"></div>
        </div>
      </div>
    `;

    function getSlotEvaluation(slot, range) {
      const isFatalNeg = FATAL_NEG_KEYS.includes(slot.stat) || slot.stat.startsWith('fatal_');
      const isHarmlessNeg = HARMLESS_NEG_KEYS.includes(slot.stat);
      const rawPct = range.max > 0 ? (slot.val / range.max) * 100 : 0;
      const clampedPct = Math.min(100, Math.max(0, rawPct));

      let verdictClass = 'verdict-mid';
      let verdictBadge = 'RANGO MEDIO / JUGABLE';
      let adviceText = '';

      if (slot.type === 'neg') {
        if (isFatalNeg) {
          verdictClass = 'verdict-low';
          verdictBadge = '☠️ NEGATIVO FATAL';
          adviceText = `Este negativo (-${range.name}) destruye el DPS o la viabilidad del arma. Reroll obligatorio.`;
        } else if (isHarmlessNeg) {
          verdictClass = 'verdict-god';
          verdictBadge = '🛡️ NEGATIVO INOCUO (TOP GOD ROLL)';
          adviceText = `¡Negativo perfecto! <b>-${slot.val}${range.unit} ${range.name}</b> apenas penaliza en combate real y activa el <b>multiplicador oculto +25% de potencia</b> en los atributos positivos.`;
        } else {
          verdictClass = 'verdict-mid';
          verdictBadge = '⚠️ NEGATIVO SITUACIONAL';
          adviceText = `Este negativo (-${range.name}) activa el bono +25%, pero reduce una estadística útil. Comprueba si tu build puede compensarlo.`;
        }
        return { rawPct, clampedPct, verdictClass, verdictBadge, adviceText };
      }

      if (rawPct > 100.5) {
        verdictClass = 'verdict-god';
        verdictBadge = '🌟 SUPERA TOPE ESTÁNDAR (100%+)';
        adviceText = `¡Valor extraordinario! Tu <b>${slot.val}${range.unit}</b> supera el tope teórico base (<b>${range.max.toFixed(1)}${range.unit}</b>). Esto sucede al combinar <b>Empalme de Agrietado</b>, variantes Coda/Kuva o disposiciones heredadas de balance previo.`;
      } else if (clampedPct >= 93) {
        verdictClass = 'verdict-god';
        verdictBadge = '🌟 TIRO PERFECTO DE FÁBRICA (95%+)';
        adviceText = `¡Tirada perfecta! Tu <b>${slot.val}${range.unit}</b> roza el tope absoluto teórico de <b>${range.max.toFixed(1)}${range.unit}</b>. La probabilidad de mejorar este stat con más rerolls es menor al 1.5%.`;
      } else if (clampedPct >= 82) {
        verdictClass = 'verdict-great';
        verdictBadge = '🔥 EXCELENTE (RANGO S / A+)';
        adviceText = `Muy alto: tienes el <b>${clampedPct.toFixed(1)}% del tope teórico</b> (máximo: ${range.max.toFixed(1)}${range.unit}). Rendimiento formidable en Camino de Acero.`;
      } else if (clampedPct >= 68) {
        verdictClass = 'verdict-mid';
        verdictBadge = '⚖️ RANGO MEDIO / JUGABLE';
        adviceText = `Tu valor de <b>${slot.val}${range.unit}</b> es aceptable pero está algo lejos del tope de <b>${range.max.toFixed(1)}${range.unit}</b>. Si tienes Kuva de sobra, puedes buscar un valor más cercano al promedio de ${range.avg.toFixed(1)}${range.unit}.`;
      } else {
        verdictClass = 'verdict-low';
        verdictBadge = '📉 ROLL BAJO O RESTRINGIDO';
        adviceText = `Tu valor de <b>${slot.val}${range.unit}</b> está en la franja baja (tope potencial: ${range.max.toFixed(1)}${range.unit}). Conviene rollear si buscas potenciar el arma al máximo.`;
      }

      return { rawPct, clampedPct, verdictClass, verdictBadge, adviceText };
    }

    function updateHologramCard() {
      const cardBox = $('#calc-hologram-card-box', container);
      if (!cardBox) return;

      let totalPct = 0;
      let slotCount = slots.length;
      const computedSlotData = [];

      slots.forEach((slot, idx) => {
        const isNeg = slot.type === 'neg';
        const range = calculateRivenStatRange(catKey, w.dis, slot.stat, currentCfg, isNeg);
        if (slot.val === null || isNaN(slot.val)) {
          slot.val = Math.round(range.avg * 10) / 10;
        }
        const evalData = getSlotEvaluation(slot, range);
        totalPct += evalData.clampedPct;
        computedSlotData.push({
          slot,
          range,
          isNeg,
          isLocked: lockedSlotIdx === idx,
          val: slot.val
        });
      });

      const avgQuality = slotCount > 0 ? (totalPct / slotCount) : 0;
      const lp = resolveLiveRivenPricing(w, rivenMetaLiveCache?.weeklyByKey);
      const posSlots = slots.filter(s => s.type === 'pos');
      const negSlot = slots.find(s => s.type === 'neg');
      const metaPosCount = posSlots.filter(s => table[s.stat]?.isMetaPos).length;
      const hasHarmlessNeg = negSlot && HARMLESS_NEG_KEYS.includes(negSlot.stat);
      const hasFatal = slots.some(s => s.stat.startsWith('fatal_') || (s.type === 'neg' && FATAL_NEG_KEYS.includes(s.stat)));

      let globalTier = '⚖️ TIER B (JUGABLE / BASE)';
      let globalColor = '#94a3b8';
      let priceEst = `${lp.uLow.toLocaleString()} – ${lp.rLow.toLocaleString()} PL`;

      if (hasFatal) {
        globalTier = '☠️ TIER F (NEGATIVO FATAL)';
        globalColor = '#ef4444';
        priceEst = `Valor base / Unrolled (${lp.uLow.toLocaleString()} – ${lp.uHigh.toLocaleString()} PL)`;
      } else if (avgQuality >= 88 && metaPosCount >= 2 && (hasHarmlessNeg || !negSlot)) {
        globalTier = '👑 TIER S+ (GOD ROLL SUPREMO)';
        globalColor = 'var(--gold)';
        priceEst = `${lp.godLow.toLocaleString()} – ${lp.maxReal.toLocaleString()} PL`;
      } else if (avgQuality >= 78 && metaPosCount >= 2) {
        globalTier = '🔥 TIER S (EXCELENTE META)';
        globalColor = '#a855f7';
        priceEst = `${lp.sLow.toLocaleString()} – ${lp.sHigh.toLocaleString()} PL`;
      } else if (avgQuality >= 65 && metaPosCount >= 1) {
        globalTier = '⚔️ TIER A (JUGABLE / SÓLIDO)';
        globalColor = '#38bdf8';
        priceEst = `${lp.rLow.toLocaleString()} – ${lp.rHigh.toLocaleString()} PL`;
      }

      const posStatKeys = posSlots.map(s => s.stat);
      const rivenName = generateRivenName(w.n, posStatKeys);
      const isAnyLocked = lockedSlotIdx !== -1;
      const { stars: disStars } = formatDispositionStars(w.dis);
      const hasSplice = currentSplice !== 'none';
      const sRange = hasSplice ? calculateSpliceRange(currentSplice, w.dis, currentCfg) : null;
      if (hasSplice && sRange && (currentSpliceVal === null || isNaN(currentSpliceVal))) {
        currentSpliceVal = Math.round(sRange.avg * 10) / 10;
      }
      const sEval = (hasSplice && sRange) ? getSpliceEvaluation(currentSpliceVal, sRange) : null;

      cardBox.innerHTML = `
        <div class="hologram-riven-card large-riven-card">
          <div class="riven-card-glow"></div>
          <div class="riven-card-inner">
            <div class="riven-card-top">
              <span class="riven-icon-symbol">🌀</span>
              <span class="riven-card-title">${esc(rivenName)}</span>
              <span class="riven-card-pol">🗲</span>
            </div>

            <div class="riven-card-stats-list">
              ${computedSlotData.map(d => {
                if (d.isNeg) {
                  return `
                    <div class="riven-card-stat-line neg ${d.isLocked ? 'is-locked-stat' : ''}">
                      ${d.isLocked ? '<span class="lock-indicator" title="Atributo Bloqueado">🔒</span> ' : ''}-${d.val}${d.range.unit} ${d.range.name}
                    </div>
                  `;
                }
                return `
                  <div class="riven-card-stat-line pos ${d.isLocked ? 'is-locked-stat' : ''}">
                    ${d.isLocked ? '<span class="lock-indicator" title="Atributo Bloqueado">🔒</span> ' : ''}+${d.val}${d.range.unit} ${d.range.name}
                  </div>
                `;
              }).join('')}

              ${hasSplice && sRange ? `
                <div class="riven-card-stat-line splice-line">
                  <span class="splice-ico">💠</span> ${sRange.prefix}${currentSpliceVal}${sRange.unit} ${sRange.name} <span class="splice-tag">Empalme</span>
                </div>
              ` : ''}
            </div>

            <div class="riven-card-bottom">
              <span>MR ${w.mr}</span>
              <span>${disStars}</span>
              <span>${isAnyLocked ? '🔒 7.000 Kuva / ciclo' : '3.500 Kuva / ciclo'}</span>
            </div>
          </div>
        </div>

        <div class="builder-verdict-summary" style="margin-top:14px;width:100%;">
          <div class="verdict-tier-badge" style="border-color:${globalColor};color:${globalColor};">
            ${globalTier}
          </div>
          <div class="verdict-price-row">
            <span class="muted small">${lp.isLive ? '🟢 Valor Mercado Real (DE esta semana):' : 'Valor Estimado en Mercado:'}</span>
            <span class="verdict-price-value">${priceEst}</span>
          </div>
          <p class="builder-advice-text" style="font-size:0.85rem;margin:4px 0 0;">
            Promedio de Perfección: <b>${avgQuality.toFixed(1)}%</b> del tope teórico.
          </p>
          ${hasSplice && sRange ? `
            <div class="splice-info-note">
              💠 <b>Empalme Activo:</b> ${sRange.prefix}${currentSpliceVal}${sRange.unit} ${sRange.name} (${sEval.rawPct.toFixed(1)}% del tope teórico de ${sRange.prefix}${sRange.max.toFixed(1)}${sRange.unit}). No altera el coste de Kuva ni la disposición.
            </div>
          ` : ''}
          <div style="margin-top:8px;padding-top:8px;border-top:1px solid rgba(255,255,255,0.1);font-size:0.78rem;color:#94a3b8;">
            ${isAnyLocked ? `
              <b style="color:#fde047;">🔒 Candado Activo en ${table[slots[lockedSlotIdx]?.stat]?.name || 'atributo'}:</b><br>
              5 tiradas = 35.000 Kuva · 10 tiradas = 70.000 Kuva.
            ` : `
              Coste normal sin candado: 3.500 Kuva por ciclo.
            `}
          </div>
        </div>
      `;
    }

    function updateSpliceLive() {
      if (currentSplice === 'none') return;
      const sRange = calculateSpliceRange(currentSplice, w.dis, currentCfg);
      if (!sRange) return;
      const sEval = getSpliceEvaluation(currentSpliceVal, sRange);

      const card = $('#slot-card-splice', container);
      if (card) {
        const fill = $('.stat-gauge-fill', card);
        if (fill) {
          fill.style.width = `${sEval.clampedPct.toFixed(1)}%`;
          fill.className = `stat-gauge-fill ${sEval.verdictClass}`;
        }
        const marker = $('.stat-gauge-marker', card);
        if (marker) {
          marker.style.left = `${sEval.clampedPct.toFixed(1)}%`;
        }
        const bubble = $('.marker-bubble', card);
        if (bubble) {
          bubble.textContent = `${sRange.prefix}${currentSpliceVal}${sRange.unit} (${sEval.rawPct.toFixed(1)}%)`;
        }
        const badge = $('.calc-verdict-badge', card);
        if (badge) {
          badge.className = `calc-verdict-badge ${sEval.verdictClass}`;
          badge.textContent = sEval.verdictBadge;
        }
        const vBox = $('.calc-verdict-box', card);
        if (vBox) {
          vBox.className = `calc-verdict-box ${sEval.verdictClass}`;
          const p = $('p', vBox);
          if (p) p.innerHTML = sEval.adviceText;
        }
      }

      updateHologramCard();
    }

    function updateSlotLive(idx) {
      const slot = slots[idx];
      if (!slot) return;
      const isNeg = slot.type === 'neg';
      const range = calculateRivenStatRange(catKey, w.dis, slot.stat, currentCfg, isNeg);
      const evalData = getSlotEvaluation(slot, range);

      const slotCard = $(`#slot-card-${idx}`, container);
      if (slotCard) {
        const fill = $('.stat-gauge-fill', slotCard);
        if (fill) {
          fill.style.width = `${evalData.clampedPct.toFixed(1)}%`;
          fill.className = `stat-gauge-fill ${evalData.verdictClass}`;
        }
        const marker = $('.stat-gauge-marker', slotCard);
        if (marker) {
          marker.style.left = `${evalData.clampedPct.toFixed(1)}%`;
        }
        const bubble = $('.marker-bubble', slotCard);
        if (bubble) {
          bubble.textContent = `${slot.val}${range.unit} (${evalData.rawPct.toFixed(1)}%)`;
        }
        const badge = $('.calc-verdict-badge', slotCard);
        if (badge) {
          badge.className = `calc-verdict-badge ${evalData.verdictClass}`;
          badge.textContent = evalData.verdictBadge;
        }
        const vBox = $('.calc-verdict-box', slotCard);
        if (vBox) {
          vBox.className = `calc-verdict-box ${evalData.verdictClass}`;
          const p = $('p', vBox);
          if (p) p.innerHTML = evalData.adviceText;
        }
      }

      updateHologramCard();
    }

    function renderSlots() {
      syncSlotsForCfg(currentCfg);
      const wrapper = $('#calc-slots-wrapper', container);
      if (!wrapper) return;

      let html = slots.map((slot, idx) => {
        const isNeg = slot.type === 'neg';
        const range = calculateRivenStatRange(catKey, w.dis, slot.stat, currentCfg, isNeg);

        if (slot.val === null || isNaN(slot.val)) {
          slot.val = Math.round(range.avg * 10) / 10;
        }

        const isLocked = lockedSlotIdx === idx;
        const evalData = getSlotEvaluation(slot, range);

        return `
          <div class="calc-slot-card ${isLocked ? 'is-locked' : ''}" id="slot-card-${idx}">
            <div class="calc-slot-top-bar">
              <div class="calc-slot-title-wrap">
                <span class="calc-slot-badge ${isNeg ? 'neg' : 'pos'}">
                  ${isNeg ? '🛡️ NEGATIVO' : `+ POSITIVO #${idx + 1}`}
                </span>
                <span class="calc-slot-stat-name">
                  ${range.name} en ${esc(weaponNameEs)}
                </span>
                ${isLocked ? '<span class="badge" style="border-color:#fde047;color:#fde047;font-weight:700;">🔒 CANDADO ACTIVO</span>' : ''}
              </div>

              <div class="calc-slot-actions">
                <button type="button" class="btn-riven-lock ${isLocked ? 'locked' : ''}" data-slot-lock="${idx}">
                  <span>${isLocked ? '🔒 Bloqueado (7.000 Kuva)' : '🔓 Bloquear Atributo'}</span>
                </button>
                <span class="calc-verdict-badge ${evalData.verdictClass}">${evalData.verdictBadge}</span>
              </div>
            </div>

            <div class="calc-slot-controls-row">
              <div class="calc-field-col">
                <label class="calc-mini-label">Selecciona el Atributo (Con ⭐ los mejores del juego):</label>
                <select class="calc-select calc-slot-stat" data-slot-idx="${idx}">
                  ${renderStatSelectOptions(table, isNeg, slot.stat)}
                </select>
              </div>

              <div class="calc-field-col" style="max-width:220px;">
                <label class="calc-mini-label">Tu Porcentaje en el Riven:</label>
                <div class="calc-input-addon">
                  <input type="number" class="calc-num-input calc-slot-val" data-slot-idx="${idx}" value="${slot.val}" step="0.1">
                  <span class="calc-addon-unit">${range.unit}</span>
                </div>
              </div>
            </div>

            <!-- MEDIDOR VISUAL HOLOGRÁFICO CON ESPACIO DESPEJADO -->
            <div class="stat-gauge-wrapper">
              <div class="gauge-labels-row">
                <span>Mínimo: <b>${range.min.toFixed(1)}${range.unit}</b></span>
                <span>Promedio: <b style="color:#38bdf8;">${range.avg.toFixed(1)}${range.unit}</b></span>
                <span>Tope Máximo Teórico: <b style="color:#4ade80;">${range.max.toFixed(1)}${range.unit}</b></span>
              </div>

              <div class="stat-gauge-track">
                <div class="stat-gauge-fill ${evalData.verdictClass}" style="width:${evalData.clampedPct.toFixed(1)}%;"></div>
                <div class="stat-gauge-marker" style="left:${evalData.clampedPct.toFixed(1)}%;">
                  <span class="marker-bubble">${slot.val}${range.unit} (${evalData.rawPct.toFixed(1)}%)</span>
                </div>
              </div>
            </div>

            <!-- TEXTO DE DETALLE Y VEREDICTO EXPERTO -->
            <div class="calc-verdict-box ${evalData.verdictClass}">
              <div class="verdict-icon-symbol">${isLocked ? '🔒' : '💠'}</div>
              <div class="verdict-text-content">
                <p>${evalData.adviceText}</p>
              </div>
            </div>
          </div>
        `;
      }).join('');

      if (currentSplice !== 'none') {
        const sRange = calculateSpliceRange(currentSplice, w.dis, currentCfg);
        if (sRange) {
          if (currentSpliceVal === null || isNaN(currentSpliceVal)) {
            currentSpliceVal = Math.round(sRange.avg * 10) / 10;
          }
          const sEval = getSpliceEvaluation(currentSpliceVal, sRange);

          html += `
            <div class="calc-slot-card splice-slot-card" id="slot-card-splice">
              <div class="calc-slot-top-bar">
                <div class="calc-slot-title-wrap">
                  <span class="calc-slot-badge splice-badge">
                    💠 EMPALME DE AGRIETADO
                  </span>
                  <span class="calc-slot-stat-name">
                    ${sRange.name} en ${esc(weaponNameEs)}
                  </span>
                  <span class="badge" style="border-color:#34d399;color:#34d399;font-weight:700;">INJERTO PERMANENTE</span>
                </div>

                <div class="calc-slot-actions">
                  <span class="calc-verdict-badge ${sEval.verdictClass}">${sEval.verdictBadge}</span>
                </div>
              </div>

              <div class="calc-slot-controls-row">
                <div class="calc-field-col">
                  <label class="calc-mini-label">Atributo Injertado (Riven Splicer):</label>
                  <div class="splice-desc-box">
                    <b>${sRange.name}:</b> ${RIVEN_SPLICES[currentSplice].note}
                  </div>
                </div>

                <div class="calc-field-col" style="max-width:220px;">
                  <label class="calc-mini-label">Tu Porcentaje en el Empalme:</label>
                  <div class="calc-input-addon">
                    <input type="number" class="calc-num-input calc-splice-val" id="calc-splice-val-input" value="${currentSpliceVal}" step="0.1">
                    <span class="calc-addon-unit">${sRange.unit}</span>
                  </div>
                </div>
              </div>

              <!-- MEDIDOR VISUAL HOLOGRÁFICO CON ESPACIO DESPEJADO -->
              <div class="stat-gauge-wrapper">
                <div class="gauge-labels-row">
                  <span>Mínimo: <b>${sRange.prefix}${sRange.min.toFixed(1)}${sRange.unit}</b></span>
                  <span>Promedio: <b style="color:#38bdf8;">${sRange.prefix}${sRange.avg.toFixed(1)}${sRange.unit}</b></span>
                  <span>Tope Máximo Teórico: <b style="color:#34d399;">${sRange.prefix}${sRange.max.toFixed(1)}${sRange.unit}</b></span>
                </div>

                <div class="stat-gauge-track">
                  <div class="stat-gauge-fill ${sEval.verdictClass}" style="width:${sEval.clampedPct.toFixed(1)}%;"></div>
                  <div class="stat-gauge-marker" style="left:${sEval.clampedPct.toFixed(1)}%;">
                    <span class="marker-bubble">${sRange.prefix}${currentSpliceVal}${sRange.unit} (${sEval.rawPct.toFixed(1)}%)</span>
                  </div>
                </div>
              </div>

              <!-- TEXTO DE DETALLE Y VEREDICTO EXPERTO -->
              <div class="calc-verdict-box ${sEval.verdictClass}">
                <div class="verdict-icon-symbol">💠</div>
                <div class="verdict-text-content">
                  <p>${sEval.adviceText}</p>
                </div>
              </div>
            </div>
          `;
        }
      }

      wrapper.innerHTML = html;
      updateHologramCard();
    }

    container.addEventListener('change', (e) => {
      if (e.target.id === 'calc-cfg-select') {
        currentCfg = e.target.value;
        renderSlots();
      } else if (e.target.id === 'calc-splice-select') {
        currentSplice = e.target.value;
        currentSpliceVal = null; // reset to default avg
        renderSlots();
      } else if (e.target.classList.contains('calc-slot-stat')) {
        const idx = parseInt(e.target.dataset.slotIdx, 10);
        if (slots[idx]) {
          slots[idx].stat = e.target.value;
          slots[idx].val = null; // reset to new average
          renderSlots();
        }
      }
    });

    container.addEventListener('input', (e) => {
      if (e.target.id === 'calc-splice-val-input' || e.target.classList.contains('calc-splice-val')) {
        const val = parseFloat(e.target.value);
        currentSpliceVal = isNaN(val) ? 0 : val;
        updateSpliceLive();
      } else if (e.target.classList.contains('calc-slot-val')) {
        const idx = parseInt(e.target.dataset.slotIdx, 10);
        if (slots[idx]) {
          const val = parseFloat(e.target.value);
          slots[idx].val = isNaN(val) ? 0 : val;
          updateSlotLive(idx);
        }
      }
    });

    container.addEventListener('click', (e) => {
      const lockBtn = e.target.closest('[data-slot-lock]');
      if (lockBtn) {
        const idx = parseInt(lockBtn.dataset.slotLock, 10);
        lockedSlotIdx = (lockedSlotIdx === idx) ? -1 : idx; // toggle
        renderSlots();
      }
    });

    renderSlots();
  }

  // ==========================================================================
  // PESTAÑA 3: INSPECTOR Y CALIFICADOR VISUAL DE AGRIETADOS
  // ==========================================================================
  function renderBuilderTab(container) {
    const w = currentWeapon;
    const weaponNameEs = t(w.n, w.n);
    const catKey = getWeaponCategoryKey(w.rt);
    const table = BASE_RIVEN_STATS[catKey] || BASE_RIVEN_STATS.rifle;

    container.innerHTML = `
      <article class="card wide">
        <header>
          <div>
            <h3>🔬 Inspector y Calificador de Tirada para ${esc(weaponNameEs)}</h3>
            <p class="muted small">Selecciona los atributos de tu Riven para generar su carta visual holográfica, calcular su puntuación de Tier, simular bloqueo con candado (7.000 Kuva) y estimar su precio en platino.</p>
          </div>
        </header>

        <div class="builder-split-grid">
          <!-- PANEL IZQUIERDO: SELECTORES -->
          <div class="builder-controls-panel">
            <div class="calc-input-group">
              <label>Primer Atributo Positivo (+):</label>
              <select id="builder-pos1" class="calc-select">
                ${renderStatSelectOptions(table, false, 'multishot')}
              </select>
            </div>

            <div class="calc-input-group">
              <label>Segundo Atributo Positivo (+):</label>
              <select id="builder-pos2" class="calc-select">
                ${renderStatSelectOptions(table, false, 'critical_damage')}
              </select>
            </div>

            <div class="calc-input-group">
              <label>Tercer Atributo Positivo (Opcional):</label>
              <select id="builder-pos3" class="calc-select">
                <option value="none" selected>— Ninguno (Configuración 2 Positivos) —</option>
                ${renderStatSelectOptions(table, false, '')}
              </select>
            </div>

            <div class="calc-input-group">
              <label>Atributo Negativo (-):</label>
              <select id="builder-neg" class="calc-select">
                <option value="none">— Sin Negativo —</option>
                ${renderStatSelectOptions(table, true, 'zoom')}
              </select>
            </div>

            <div class="calc-input-group" style="background:rgba(234, 179, 8, 0.08); border:1px solid rgba(234, 179, 8, 0.25); border-radius:8px; padding:12px; margin-top:10px;">
              <label style="color:#fde047; font-weight:700; display:flex; align-items:center; justify-content:space-between;">
                <span>🔒 Candado de Atributo:</span>
                <span style="font-size:0.75rem; color:#fde047; font-weight:600;">Coste: 7.000 Kuva / Roll</span>
              </label>
              <select id="builder-lock-select" class="calc-select" style="margin-top:6px;">
                <option value="none">🔓 Sin candado (Coste estándar: 3.500 Kuva)</option>
                <option value="pos1">🔒 Bloquear Primer Positivo (+)</option>
                <option value="pos2">🔒 Bloquear Segundo Positivo (+)</option>
                <option value="pos3">🔒 Bloquear Tercer Positivo (+)</option>
                <option value="neg">🔒 Bloquear Negativo (-)</option>
              </select>
              <p class="small muted" style="margin-top:6px; margin-bottom:0; font-size:0.8rem; line-height:1.4;">
                Fija la estadística exacta para que no cambie al rollear. Duplica el coste de Kuva a <b>7.000 por intento</b>.
              </p>
            </div>
          </div>

          <!-- PANEL DERECHO: TARJETA VISUAL HOLOGRÁFICA & ESTIMADOR -->
          <div class="builder-preview-panel" id="builder-output-box"></div>
        </div>
      </article>
    `;

    function updateBuilder() {
      const pos1 = $('#builder-pos1', container).value;
      const pos2 = $('#builder-pos2', container).value;
      const pos3 = $('#builder-pos3', container).value;
      const neg = $('#builder-neg', container).value;
      const lock = $('#builder-lock-select', container)?.value || 'none';

      const hasPos3 = pos3 !== 'none';
      const hasNeg = neg !== 'none';
      const isFatalNeg = FATAL_NEG_KEYS.includes(neg) || neg.startsWith('fatal_');

      // Determinar configuración
      let cfg = '2pos_0neg';
      if (!hasPos3 && hasNeg) cfg = '2pos_1neg';
      else if (hasPos3 && hasNeg) cfg = '3pos_1neg';
      else if (hasPos3 && !hasNeg) cfg = '3pos_0neg';

      const statKeys = [pos1, pos2];
      if (hasPos3) statKeys.push(pos3);

      const rivenName = generateRivenName(w.n, statKeys);

      // Calcular valores promedio para la tarjeta visual
      const p1Range = calculateRivenStatRange(catKey, w.dis, pos1, cfg);
      const p2Range = calculateRivenStatRange(catKey, w.dis, pos2, cfg);
      const p3Range = hasPos3 ? calculateRivenStatRange(catKey, w.dis, pos3, cfg) : null;

      let negRange = null;
      if (hasNeg && !isFatalNeg) {
        negRange = calculateRivenStatRange(catKey, w.dis, neg, cfg, true);
      }

      // Evaluar Tier de la tirada con precios reales semanales DE
      const lp = resolveLiveRivenPricing(w, rivenMetaLiveCache?.weeklyByKey);
      let tier = 'TIER B';
      let tierColor = '#94a3b8';
      let priceEst = `${lp.uLow.toLocaleString()} – ${lp.rLow.toLocaleString()} PL`;
      let verdictAdvice = '';

      if (isFatalNeg) {
        tier = 'TIER F (ARREBATA-BUILDS)';
        tierColor = '#ef4444';
        priceEst = `Valor base / Unrolled (${lp.uLow.toLocaleString()} – ${lp.uHigh.toLocaleString()} PL)`;
        verdictAdvice = 'El negativo anula por completo la efectividad del arma. Debes volver a rollear con Kuva obligatoriamente.';
      } else {
        const p1Meta = table[pos1]?.isMetaPos;
        const p2Meta = table[pos2]?.isMetaPos;
        const p3Meta = hasPos3 ? table[pos3]?.isMetaPos : true;
        const metaCount = (p1Meta ? 1 : 0) + (p2Meta ? 1 : 0) + (hasPos3 && p3Meta ? 1 : 0);

        if (cfg === '2pos_1neg' && metaCount === 2) {
          tier = '👑 TIER S+ (GOD ROLL SUPREMO)';
          tierColor = '#fbbf24';
          priceEst = `${lp.godLow.toLocaleString()} – ${lp.maxReal.toLocaleString()} PL`;
          verdictAdvice = '¡Tirada Legendaria! Tienes los mejores positivos potenciados por el multiplicador +23.75% de un negativo inocuo. Conserva o vende por el rango alto real de esta semana.';
        } else if (cfg === '3pos_1neg' && metaCount >= 2) {
          tier = '🔥 TIER S (EXCELENTE META)';
          tierColor = '#a855f7';
          priceEst = `${lp.sLow.toLocaleString()} – ${lp.sHigh.toLocaleString()} PL`;
          verdictAdvice = 'Tirada muy poderosa. 3 estadísticas positivas con negativo inofensivo. Altamente codiciado en el mercado.';
        } else if (metaCount >= 2) {
          tier = '⚔️ TIER A (JUGABLE / MUY BUENO)';
          tierColor = '#38bdf8';
          priceEst = `${lp.rLow.toLocaleString()} – ${lp.rHigh.toLocaleString()} PL`;
          verdictAdvice = 'Riven muy sólido. Le falta un negativo inofensivo para ser God Roll, pero rinde excelente en juego diario.';
        } else {
          tier = '⚖️ TIER B (PROMEDIO)';
          tierColor = '#94a3b8';
          priceEst = `${lp.uLow.toLocaleString()} – ${lp.rLow.toLocaleString()} PL`;
          verdictAdvice = 'Tirada promedio. Puedes usarla temporalmente o seguir roleando si tienes Kuva excedente.';
        }
      }

      const isP1Locked = lock === 'pos1';
      const isP2Locked = lock === 'pos2';
      const isP3Locked = lock === 'pos3' && hasPos3;
      const isNegLocked = lock === 'neg' && hasNeg;
      const anyLocked = isP1Locked || isP2Locked || isP3Locked || isNegLocked;

      const outBox = $('#builder-output-box', container);
      outBox.innerHTML = `
        <!-- CARTA VISUAL DE AGRIETADO -->
        <div class="hologram-riven-card">
          <div class="riven-card-glow"></div>
          <div class="riven-card-inner">
            <div class="riven-card-top">
              <span class="riven-icon-symbol">🌀</span>
              <span class="riven-card-title">${esc(rivenName)}</span>
              <span class="riven-card-pol">🗲</span>
            </div>

            <div class="riven-card-stats-list">
              <div class="riven-card-stat-line pos ${isP1Locked ? 'is-locked-stat' : ''}">
                ${isP1Locked ? '<span class="lock-indicator" title="Atributo Bloqueado">🔒</span> ' : ''}+${p1Range.avg.toFixed(1)}${p1Range.unit} ${p1Range.name}
              </div>
              <div class="riven-card-stat-line pos ${isP2Locked ? 'is-locked-stat' : ''}">
                ${isP2Locked ? '<span class="lock-indicator" title="Atributo Bloqueado">🔒</span> ' : ''}+${p2Range.avg.toFixed(1)}${p2Range.unit} ${p2Range.name}
              </div>
              ${hasPos3 ? `
                <div class="riven-card-stat-line pos ${isP3Locked ? 'is-locked-stat' : ''}">
                  ${isP3Locked ? '<span class="lock-indicator" title="Atributo Bloqueado">🔒</span> ' : ''}+${p3Range.avg.toFixed(1)}${p3Range.unit} ${p3Range.name}
                </div>` : ''}
              ${hasNeg && !isFatalNeg ? `
                <div class="riven-card-stat-line neg ${isNegLocked ? 'is-locked-stat' : ''}">
                  ${isNegLocked ? '<span class="lock-indicator" title="Atributo Bloqueado">🔒</span> ' : ''}-${negRange.avg.toFixed(1)}${negRange.unit} ${negRange.name.replace(/ \(.*\)/, '')}
                </div>` : ''}
              ${isFatalNeg ? `<div class="riven-card-stat-line neg fatal-line">-50% Penalización Crítica/Daño Fatal</div>` : ''}
            </div>

            <div class="riven-card-bottom">
              <span>MR ${w.mr}</span>
              <span>●●●●○</span>
              <span>${anyLocked ? '🔒 7.000 Kuva / ciclo' : '3.500 Kuva / ciclo'}</span>
            </div>
          </div>
        </div>

        <!-- EVALUACIÓN DE TIER Y PRECIO -->
        <div class="builder-verdict-summary">
          <div class="verdict-tier-badge" style="border-color:${tierColor};color:${tierColor};">
            ${tier}
          </div>
          <div class="verdict-price-row">
            <span class="muted small">${lp.isLive ? '🟢 Valor Mercado Real (DE esta semana):' : 'Valor Estimado en Mercado:'}</span>
            <span class="verdict-price-value">${priceEst}</span>
          </div>
          <p class="builder-advice-text">${verdictAdvice}</p>

          ${anyLocked ? `
            <div style="margin-top:10px; padding:10px 12px; background:rgba(234, 179, 8, 0.12); border-left:3px solid #eab308; border-radius:6px; font-size:0.85rem; color:#fef08a; line-height:1.4;">
              <b>🔒 Atributo Asegurado con Candado:</b> El atributo marcado queda fijado en cada tirada. El coste por ciclo en el banco de mods aumenta a <b>7.000 Kuva</b> (el doble del estándar).
            </div>
          ` : ''}
        </div>
      `;
    }

    container.addEventListener('change', (e) => {
      if (e.target.matches('#builder-pos1, #builder-pos2, #builder-pos3, #builder-neg, #builder-lock-select')) {
        updateBuilder();
      }
    });

    updateBuilder();
  }

  // ==========================================================================
  // PESTAÑA 4: MERCADO EN VIVO Y SUBASTAS (WARFRAME.MARKET)
  // ==========================================================================
  async function renderMarketTab(container) {
    const w = currentWeapon;
    const weaponNameEs = t(w.n, w.n);

    container.innerHTML = `<div class="notice">Consultando subastas activas de Rivens para ${esc(weaponNameEs)} en warframe.market…</div>`;

    let auctions = [];
    try {
      const r = await fetch(`/api/riven/${w.slug}`);
      if (!r.ok) throw new Error(r.status);
      auctions = await r.json();
    } catch (e) {
      container.innerHTML = `<div class="notice">No se pudieron consultar las subastas en vivo (${esc(e.message)}). Por favor intenta de nuevo en unos momentos.</div>`;
      return;
    }

    // Agrupar combinaciones
    const combos = new Map();
    for (const a of auctions) {
      const pos = a.a.filter((x) => x.pos).map((x) => x.u).sort();
      const neg = a.a.filter((x) => !x.pos).map((x) => x.u);
      const k = pos.join('+') + '|' + neg.join('+');
      const c = combos.get(k) || { pos, neg, prices: [] };
      c.prices.push(a.p);
      combos.set(k, c);
    }
    const rows = [...combos.values()].map((c) => ({
      ...c,
      n: c.prices.length,
      min: Math.min(...c.prices),
      med: c.prices.sort((a, b) => a - b)[Math.floor(c.prices.length / 2)]
    })).sort((a, b) => b.n - a.n || b.med - a.med).slice(0, 10);

    container.innerHTML = `
      <article class="card wide">
        <header>
          <div>
            <h3>📈 Subastas en Vivo para ${esc(weaponNameEs)}</h3>
            <p class="muted small">Ofertas activas de jugadores en warframe.market. Usa el botón "Copiar /w" para susurrar al vendedor en el juego.</p>
          </div>
          <div class="price-col">
            <small>Riven más barato listado:</small>
            ${plat(auctions[0]?.p ?? null)}
          </div>
        </header>

        <h4 style="margin-top:16px;color:var(--gold);">Combinaciones Más Ofertadas</h4>
        <div class="table-responsive">
          <table class="tbl">
            <thead>
              <tr><th>Atributos Positivos</th><th>Negativo</th><th>Ofertas</th><th>Precio Mínimo</th><th>Precio Mediano</th></tr>
            </thead>
            <tbody>
              ${rows.map(r => `
                <tr>
                  <td>${r.pos.map(u => `<span class="attr pos">${esc(u.replace(/_/g, ' '))}</span>`).join('')}</td>
                  <td>${r.neg.map(u => `<span class="attr neg">${esc(u.replace(/_/g, ' '))}</span>`).join('') || '<span class="muted">—</span>'}</td>
                  <td>${r.n}</td>
                  <td>${plat(r.min)}</td>
                  <td>${plat(r.med)}</td>
                </tr>
              `).join('') || '<tr><td colspan="5">Sin ofertas activas registradas.</td></tr>'}
            </tbody>
          </table>
        </div>

        <h4 style="margin-top:24px;color:var(--gold);">Ofertas Individuales Activas</h4>
        <div class="rivlist" style="margin-top:10px;">
          ${auctions.slice(0, 24).map(a => `
            <div class="riv">
              <div class="riv-h">
                <b>${esc(weaponNameEs)} ${esc(a.name)}</b>
                <span>${plat(a.p)}</span>
              </div>
              <div class="riv-b" style="margin:8px 0;">
                ${a.a.map(x => `<span class="attr ${x.pos ? 'pos' : 'neg'}">${esc(x.u.replace(/_/g, ' '))} <b>${x.pos ? '+' : ''}${x.v}</b></span>`).join('')}
              </div>
              <div class="riv-f">
                <small><span class="dot ${esc(a.st)}"></span>${esc(a.o)} · MR ${a.mr} · ${a.rr} rerolls</small>
                <button class="mini" data-act="copy" data-text="${esc(`/w ${a.o} Hola! Quisiera comprar tu Riven ${w.n} ${a.name} por ${a.p} platino. (warframe.market)`)}">Copiar /w</button>
              </div>
            </div>
          `).join('') || '<p class="muted">No hay subastas activas en este instante.</p>'}
        </div>
      </article>
    `;
  }

  // ==========================================================================
  // EVENTOS GLOBALES DE NAVEGACIÓN Y BÚSQUEDA
  // ==========================================================================
  function attachGlobalEvents() {
    // Cambio de pestañas
    $('#riven-view-tabs', root)?.addEventListener('click', (e) => {
      const btn = e.target.closest('button');
      if (btn && btn.dataset.tab) {
        activeTab = btn.dataset.tab;
        $$('#riven-view-tabs button', root).forEach(b => b.classList.toggle('on', b === btn));
        renderTabContent();
      }
    });

    // Botón directo a mercado en vivo
    $('#btn-quick-market', root)?.addEventListener('click', () => {
      activeTab = 'market';
      $$('#riven-view-tabs button', root).forEach(b => b.classList.toggle('on', b.dataset.tab === 'market'));
      renderTabContent();
    });

    // Píldoras de armas populares
    root.addEventListener('click', (e) => {
      const pill = e.target.closest('[data-slug]');
      if (pill) {
        const slug = pill.dataset.slug;
        const targetW = weapons.find(w => w.slug === slug);
        if (targetW) {
          currentWeapon = targetW;
          renderView();
        }
      }
    });

    // Buscador de armas con sugerencias interactivas sin autocompletar forzado
    const searchInput = $('#riven-weapon-search', root);
    const dropdown = $('#riven-search-dropdown', root);

    function closeDropdown() {
      if (dropdown) dropdown.classList.add('hidden');
    }

    if (searchInput && dropdown) {
      searchInput.addEventListener('input', (e) => {
        const query = norm(e.target.value.trim());
        if (!query) {
          dropdown.innerHTML = '';
          dropdown.classList.add('hidden');
          return;
        }

        const matches = weapons.filter(w => {
          const es = norm(t(w.n, w.n));
          const en = norm(w.n);
          return es.includes(query) || en.includes(query);
        }).slice(0, 9);

        if (matches.length === 0) {
          dropdown.innerHTML = `<div style="padding:10px 14px;color:#94a3b8;font-size:0.85rem;">No se encontraron armas que coincidan con "${esc(e.target.value)}"</div>`;
          dropdown.classList.remove('hidden');
          return;
        }

        dropdown.innerHTML = matches.map((m, idx) => {
          const esName = t(m.n, m.n);
          const { pips, stars } = formatDispositionStars(m.dis);
          return `
            <div class="riven-search-item ${idx === 0 ? 'active' : ''}" data-slug="${m.slug}">
              <div class="rsi-info">
                <span class="rsi-name">${esc(esName)} <small>(${esc(m.n)})</small></span>
                <span class="rsi-meta">${esc(m.rt.toUpperCase())} · Maestría ${m.mr} · Disposición: ${m.dis.toFixed(2)}x (${pips}/5)</span>
              </div>
              <span class="rsi-stars">${stars}</span>
            </div>
          `;
        }).join('');
        dropdown.classList.remove('hidden');
      });

      // Selección al hacer clic en un elemento del dropdown
      dropdown.addEventListener('click', (e) => {
        const item = e.target.closest('.riven-search-item');
        if (item) {
          const slug = item.dataset.slug;
          const match = weapons.find(w => w.slug === slug);
          if (match) {
            currentWeapon = match;
            renderView();
          }
        }
      });

      // Selección con Enter o cerrar con Escape
      searchInput.addEventListener('keydown', (e) => {
        if (e.key === 'Enter') {
          e.preventDefault();
          const firstItem = dropdown.querySelector('.riven-search-item');
          if (firstItem) {
            const slug = firstItem.dataset.slug;
            const match = weapons.find(w => w.slug === slug);
            if (match) {
              currentWeapon = match;
              renderView();
            }
          }
        } else if (e.key === 'Escape') {
          closeDropdown();
        }
      });

      // Cerrar dropdown al hacer clic fuera
      document.addEventListener('click', (e) => {
        if (!e.target.closest('#riven-weapon-search') && !e.target.closest('#riven-search-dropdown')) {
          closeDropdown();
        }
      });
    }
  }

  // Explicaciones didácticas de estadísticas
  function getStatExplanation(statKey, category) {
    const map = {
      multishot: 'Dispara proyectiles adicionales por cada disparo sin consumir munición extra. Multiplica directamente el daño.',
      critical_damage: 'Multiplica de forma exponencial los golpes críticos (naranjas y rojos). El atributo rey de daño puro.',
      critical_chance: 'Asegura alcanzar críticos consistentes de nivel 2 y 3 (críticos naranjas y rojos).',
      damage: 'Aumenta el daño base del arma, escalando con todos los mods elementales.',
      fire_rate: 'Aumenta las balas por segundo. Esencial para activar efectos de estado y vaciar el cargador.',
      attack_speed: 'Acelera las animaciones de combate cuerpo a cuerpo y la fluidez del ataque pesado.',
      range: 'Aumenta el área de impacto para golpear a decenas de enemigos a la vez.',
      initial_combo: 'Permite mantener combos altos permanentes sin necesidad de golpear antes del ataque pesado (clave para Stat-Sticks).',
      status_chance: 'Aumenta la probabilidad de aplicar efectos de estado elementales o físicos por cada impacto.',
      status_duration: 'Extiende el tiempo que duran los efectos de estado (como sangrados de cortante y calor acumulativo).',
      slash: 'Aumenta la proporción de daño Cortante, sesgando el arma para aplicar procs de Sangrado puro que ignoran armadura.',
      puncture: 'Aumenta el daño de Perforación y la probabilidad de reducir el daño que infligen los enemigos.',
      impact: 'Aumenta el daño de Impacto y la posibilidad de desestabilizar o activar Mercy/Hemorragia interna.'
    };
    return map[statKey] || 'Mejora considerablemente el rendimiento y sinergia del arma.';
  }

  function getNegativeExplanation(negKey, category) {
    const map = {
      zoom: 'Disminuye el aumento de la mira al apuntar. No tiene NINGÚN impacto en el daño ni en el DPS. ¡El mejor negativo del juego!',
      recoil: 'Aumenta el retroceso. En armas de ráfagas controladas o semi-automáticas es totalmente imperceptible.',
      impact: '¡Excelente en builds cortantes! Al reducir el Impacto, el arma aplica con mucha mayor frecuencia procs de Cortante (Sangrado).',
      puncture: 'Inocuo en armas orientadas a daño cortante o estados puros. Apenas afecta el DPS real.',
      damage_vs_infested: 'Reduce el daño contra Infestados. Como los infestados tienen muy poca vida y armadura, mueren de un disparo de todos modos.',
      ammo_maximum: 'Reduce la reserva total de munición. Se soluciona instantáneamente con Mutación de Munición, Portador o Arcanos.',
      finisher_damage: 'Reduce el daño de remate furtivo, el cual casi nunca se usa en misiones normales o Camino de Acero.',
      slide_attack_critical_chance: 'Reduce el daño de ataques giratorios deslizantes, una mecánica casi en desuso actualmente.'
    };
    return map[negKey] || 'Penalización menor que activa el multiplicador +25% de potencia en los atributos positivos.';
  }

  renderView();

  // Sincronizar precios semanales oficiales de Digital Extremes + disposiciones al día de warframe.market
  fetchRivenMetaLive(false).then((meta) => {
    if (!meta || !root.isConnected) return;
    if (Array.isArray(meta.weapons) && meta.weapons.length) {
      weapons = meta.weapons;
      const updated = weapons.find((w) => w.slug === currentWeapon.slug);
      if (updated) currentWeapon = updated;
    }
    renderView();
  });
}
