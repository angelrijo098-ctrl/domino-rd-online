import { TableThemeId, TileStyleId } from './tableThemes.ts';

export const TEN_DAYS_MS = 10 * 24 * 60 * 60 * 1000;
// Fixed UTC anchor so every player worldwide receives the exact same 10-day update simultaneously
const CYCLE_EPOCH_MS = Date.UTC(2026, 11, 19, 0, 0, 0);

export interface SeasonUpdateDefinition {
  title: string;
  tagline: string;
  eventName: string;
  eventDesc: string;
  featuredThemeId: TableThemeId;
  featuredTileStyle: TileStyleId;
  newPhrases: string[];
  newItems: string[];
  challenge: string;
  accentColor: string;
}

const UPDATE_ROTATION: SeasonUpdateDefinition[] = [
  {
    title: 'Edición Inaugural',
    tagline: 'Lanzamiento oficial con mesas personalizadas y ruleta diaria.',
    eventName: 'Arranque de Temporada',
    eventDesc: 'Bono diario de +350 monedas y ruleta gratis cada día.',
    featuredThemeId: 'esmeralda',
    featuredTileStyle: 'marfil',
    newPhrases: ['¡Con fe y doble seis!', '¡La mesa está lista!'],
    newItems: [
      '6 diseños de mesas intercambiables en vivo',
      '3 acabados de fichas (Marfil, Perla, Obsidiana)',
      'Ruleta de Premios con giro diario gratis',
      'Tienda de Diamantes en USD',
    ],
    challenge: 'Gana 3 partidas esta temporada',
    accentColor: '#4ade80',
  },
  {
    title: 'Fiesta del Caribe',
    tagline: 'Brisa marina, acabado Blanco Perla y nuevas frases para la mesa.',
    eventName: 'Olas de Dominó',
    eventDesc: 'Mesa Azul Caribe destacada y nuevos retos semanales.',
    featuredThemeId: 'caribe',
    featuredTileStyle: 'perla',
    newPhrases: ['¡A romper la mesa!', '¡Eso está que pica!'],
    newItems: [
      'Mesa destacada: Azul Caribe',
      'Estilo destacado: Fichas Blanco Perla',
      '2 nuevas frases rápidas para el chat',
      'Nuevo reto caribeño de 10 días',
    ],
    challenge: 'Consigue 1 victoria en modo 4 jugadores',
    accentColor: '#60a5fa',
  },
  {
    title: 'Noches de Caoba',
    tagline: 'Elegancia clásica de salón en madera noble y latón dorado.',
    eventName: 'Mesa de Maestros',
    eventDesc: 'Celebramos las mejores jugadas estratégicas y tranques.',
    featuredThemeId: 'caoba',
    featuredTileStyle: 'marfil',
    newPhrases: ['¡Se trancó el juego!', '¡Pura estrategia!'],
    newItems: [
      'Mesa destacada: Caoba Imperial',
      '2 nuevas frases rápidas de tranque',
      'Evento especial: Desafío del Tranque',
      'Rotación fresca de retos de temporada',
    ],
    challenge: 'Gana una ronda por tranque',
    accentColor: '#f59e0b',
  },
  {
    title: 'Torneo Casino Real',
    tagline: 'Ambiente de campeonato con terciopelo rojo y fichas de lujo.',
    eventName: 'Copa Dominó RD',
    eventDesc: 'Demuestra quién manda en partidas a 200 puntos.',
    featuredThemeId: 'casino',
    featuredTileStyle: 'obsidiana',
    newPhrases: ['¡Juego de campeonato!', '¡Vamo’ arriba!'],
    newItems: [
      'Mesa destacada: Rojo Casino',
      'Estilo destacado: Fichas Obsidiana Oro',
      '2 nuevas frases competitivas para el chat',
      'Temporada de torneo a 200 puntos',
    ],
    challenge: 'Alcanza una racha de 2 victorias',
    accentColor: '#f87171',
  },
  {
    title: 'Salón VIP Obsidiana',
    tagline: 'Edición nocturna minimalista con detalles en oro pulido.',
    eventName: 'Noches Doradas',
    eventDesc: 'Estilo exclusivo para tus mesas privadas con amigos.',
    featuredThemeId: 'obsidiana',
    featuredTileStyle: 'obsidiana',
    newPhrases: ['¡Nivel leyenda!', '¡Qué clase de ficha!'],
    newItems: [
      'Mesa destacada: Obsidiana Oro',
      'Combinación VIP negro y oro',
      '2 nuevas frases rápidas de celebración',
      'Nuevo objetivo de partidas con amigos',
    ],
    challenge: 'Juega 2 partidas en sala privada',
    accentColor: '#e6c26e',
  },
  {
    title: 'Orgullo Dominicano',
    tagline: 'Los colores patrios en el centro de tu mesa de dominó.',
    eventName: 'Festival Quisqueya',
    eventDesc: 'Celebración especial de la comunidad de Dominó RD Online.',
    featuredThemeId: 'bandera',
    featuredTileStyle: 'perla',
    newPhrases: ['¡Arriba Quisqueya!', '¡Dominó en el alma!'],
    newItems: [
      'Mesa destacada: Edición RD',
      'Fichas Blanco Perla recomendadas',
      '2 nuevas frases patrióticas dominicanas',
      'Reto comunitario de la bandera',
    ],
    challenge: 'Completa 5 partidas online o locales',
    accentColor: '#93c5fd',
  },
];

export interface UpdateEntry extends SeasonUpdateDefinition {
  cycleIndex: number; // 0-based
  version: string;
  startDateIso: string;
  endDateIso: string;
  isCurrent: boolean;
  isPast: boolean;
}

export interface CurrentUpdateState {
  cycleIndex: number;
  version: string;
  current: UpdateEntry;
  next: UpdateEntry;
  recentHistory: UpdateEntry[];
  unlockedPhrases: string[];
  msRemaining: number;
  daysLeft: number;
  hoursLeft: number;
  minutesLeft: number;
  secondsLeft: number;
  progressPct: number;
}

function buildVersionLabel(cycleIndex: number): string {
  const major = 1 + Math.floor(cycleIndex / UPDATE_ROTATION.length);
  const minor = cycleIndex % UPDATE_ROTATION.length;
  return `v${major}.${minor}`;
}

function buildEntry(cycleIndex: number, currentIndex: number): UpdateEntry {
  const template = UPDATE_ROTATION[cycleIndex % UPDATE_ROTATION.length];
  const cycleRound = Math.floor(cycleIndex / UPDATE_ROTATION.length);
  const startMs = CYCLE_EPOCH_MS + cycleIndex * TEN_DAYS_MS;
  const endMs = startMs + TEN_DAYS_MS;
  return {
    ...template,
    title: cycleRound > 0 ? `${template.title} (${cycleRound + 1}ª ed.)` : template.title,
    cycleIndex,
    version: buildVersionLabel(cycleIndex),
    startDateIso: new Date(startMs).toISOString().slice(0, 10),
    endDateIso: new Date(endMs).toISOString().slice(0, 10),
    isCurrent: cycleIndex === currentIndex,
    isPast: cycleIndex < currentIndex,
  };
}

export function getCurrentUpdateState(nowMs: number = Date.now()): CurrentUpdateState {
  const elapsed = Math.max(0, nowMs - CYCLE_EPOCH_MS);
  const cycleIndex = Math.floor(elapsed / TEN_DAYS_MS);
  const intoCycleMs = elapsed % TEN_DAYS_MS;
  const msRemaining = Math.max(0, TEN_DAYS_MS - intoCycleMs);

  const daysLeft = Math.floor(msRemaining / (24 * 60 * 60 * 1000));
  const hoursLeft = Math.floor((msRemaining % (24 * 60 * 60 * 1000)) / (60 * 60 * 1000));
  const minutesLeft = Math.floor((msRemaining % (60 * 60 * 1000)) / (60 * 1000));
  const secondsLeft = Math.floor((msRemaining % (60 * 1000)) / 1000);
  const progressPct = Math.min(100, Math.round((intoCycleMs / TEN_DAYS_MS) * 100));

  const current = buildEntry(cycleIndex, cycleIndex);
  const next = buildEntry(cycleIndex + 1, cycleIndex);

  // Unlock phrases cumulatively up to the current cycle (deduplicated)
  const unlockedSet = new Set<string>();
  const unlockedCount = Math.min(cycleIndex + 1, UPDATE_ROTATION.length);
  for (let i = 0; i < unlockedCount; i++) {
    for (const phrase of UPDATE_ROTATION[i].newPhrases) {
      unlockedSet.add(phrase);
    }
  }

  // Show up to 2 previous, current, and 2 upcoming updates
  const recentHistory: UpdateEntry[] = [];
  const startIdx = Math.max(0, cycleIndex - 2);
  const endIdx = cycleIndex + 2;
  for (let i = startIdx; i <= endIdx; i++) {
    recentHistory.push(buildEntry(i, cycleIndex));
  }

  return {
    cycleIndex,
    version: current.version,
    current,
    next,
    recentHistory,
    unlockedPhrases: Array.from(unlockedSet),
    msRemaining,
    daysLeft,
    hoursLeft,
    minutesLeft,
    secondsLeft,
    progressPct,
  };
}

export const SEEN_UPDATE_STORAGE_KEY = 'domino_rd_seen_update_version';
