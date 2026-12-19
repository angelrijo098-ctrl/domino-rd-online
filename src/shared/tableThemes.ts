export type TableThemeId =
  | 'esmeralda'
  | 'caribe'
  | 'caoba'
  | 'casino'
  | 'obsidiana'
  | 'bandera'
  | 'palma'
  | 'marmol'
  | 'medianoche'
  | 'corona_vip';

export type TileStyleId = 'marfil' | 'obsidiana' | 'perla';

export type TileSizePref = 'sm' | 'md' | 'lg';

export type BotSpeedPref = 'fast' | 'normal' | 'relaxed';

export type PlayStyleId = 'elevado3d' | 'torneo' | 'clasico';

export type TableShapePref = 'rect' | 'oval' | 'round';

export type HandSortPref = 'none' | 'value' | 'doubles';

export type BoardDensityPref = 'compact' | 'normal' | 'spacious';

export type LanguageFlavorPref = 'dominicano' | 'neutro';

export type BachataTrackPref = 'romantica' | 'patio' | 'suave';

export interface TableThemeConfig {
  id: TableThemeId;
  name: string;
  subtitle: string;
  previewBg: string;
  surfaceStyle: string;
  borderColor: string;
  boardBg: string;
  accentText: string;
  railColor: string;
  exclusive?: boolean;
}

export const TABLE_THEMES: TableThemeConfig[] = [
  {
    id: 'esmeralda',
    name: 'Verde Esmeralda',
    subtitle: 'Paño clásico dominicano',
    previewBg: 'radial-gradient(circle at 50% 45%, #196b47 0%, #0b3d28 60%, #041911 100%)',
    surfaceStyle:
      'radial-gradient(ellipse at 50% 42%, rgba(26, 102, 69, 0.42) 0%, rgba(11, 61, 40, 0.55) 55%, rgba(4, 22, 15, 0.88) 100%), url("/src/assets/images/domino_table_felt_1797696904573.jpg")',
    borderColor: 'rgba(212, 169, 72, 0.42)',
    boardBg: 'rgba(4, 27, 18, 0.42)',
    accentText: '#e6c26e',
    railColor: '#4c2c12',
  },
  {
    id: 'caribe',
    name: 'Azul Caribe',
    subtitle: 'Mesa oceánica elegante',
    previewBg: 'radial-gradient(circle at 50% 45%, #15659b 0%, #0b3a63 60%, #051b30 100%)',
    surfaceStyle:
      'radial-gradient(ellipse at 50% 42%, rgba(24, 121, 181, 0.56) 0%, rgba(10, 58, 99, 0.82) 58%, rgba(4, 24, 43, 0.96) 100%)',
    borderColor: 'rgba(147, 197, 253, 0.48)',
    boardBg: 'rgba(4, 21, 38, 0.46)',
    accentText: '#93c5fd',
    railColor: '#1e3a5f',
  },
  {
    id: 'caoba',
    name: 'Caoba Imperial',
    subtitle: 'Madera noble y latón',
    previewBg: 'radial-gradient(circle at 50% 45%, #6e3b20 0%, #442211 60%, #200e06 100%)',
    surfaceStyle:
      'repeating-linear-gradient(90deg, rgba(255,220,180,0.03) 0px, rgba(255,220,180,0.03) 3px, transparent 3px, transparent 18px), radial-gradient(ellipse at 50% 42%, rgba(120, 63, 33, 0.64) 0%, rgba(62, 30, 14, 0.86) 60%, rgba(24, 10, 4, 0.96) 100%)',
    borderColor: 'rgba(230, 194, 110, 0.52)',
    boardBg: 'rgba(26, 12, 5, 0.48)',
    accentText: '#f5d282',
    railColor: '#2d1408',
  },
  {
    id: 'casino',
    name: 'Rojo Casino',
    subtitle: 'Terciopelo real de torneo',
    previewBg: 'radial-gradient(circle at 50% 45%, #8c1d2c 0%, #560f1a 60%, #28060c 100%)',
    surfaceStyle:
      'radial-gradient(ellipse at 50% 42%, rgba(153, 31, 49, 0.58) 0%, rgba(86, 15, 26, 0.84) 58%, rgba(34, 5, 10, 0.96) 100%)',
    borderColor: 'rgba(245, 208, 114, 0.48)',
    boardBg: 'rgba(32, 6, 11, 0.48)',
    accentText: '#fcd34d',
    railColor: '#3c0b12',
  },
  {
    id: 'obsidiana',
    name: 'Obsidiana Oro',
    subtitle: 'Salón VIP nocturno',
    previewBg: 'radial-gradient(circle at 50% 45%, #2b3038 0%, #16191e 60%, #090b0d 100%)',
    surfaceStyle:
      'radial-gradient(ellipse at 50% 42%, rgba(56, 62, 72, 0.5) 0%, rgba(20, 23, 28, 0.88) 60%, rgba(8, 9, 11, 0.98) 100%)',
    borderColor: 'rgba(230, 194, 110, 0.54)',
    boardBg: 'rgba(0, 0, 0, 0.44)',
    accentText: '#e6c26e',
    railColor: '#1f1c16',
  },
  {
    id: 'bandera',
    name: 'Edición RD',
    subtitle: 'Azul, blanco y rojo patrio',
    previewBg: 'linear-gradient(135deg, #002d62 0%, #002d62 44%, #f8f5ec 44%, #f8f5ec 56%, #ce1126 56%, #ce1126 100%)',
    surfaceStyle:
      'linear-gradient(135deg, rgba(0, 45, 98, 0.84) 0%, rgba(0, 45, 98, 0.65) 45%, rgba(248, 245, 236, 0.16) 50%, rgba(168, 16, 33, 0.72) 55%, rgba(130, 10, 24, 0.9) 100%), radial-gradient(ellipse at 50% 45%, rgba(255,255,255,0.08) 0%, rgba(0,0,0,0.65) 100%)',
    borderColor: 'rgba(255, 255, 255, 0.48)',
    boardBg: 'rgba(7, 17, 34, 0.54)',
    accentText: '#ffe082',
    railColor: '#001e42',
  },
  {
    id: 'palma',
    name: 'Palma Tropical',
    subtitle: 'Turquesa y bambú del malecón',
    previewBg: 'radial-gradient(circle at 50% 45%, #0d9488 0%, #115e59 58%, #042f2e 100%)',
    surfaceStyle:
      'radial-gradient(ellipse at 50% 42%, rgba(20, 184, 166, 0.42) 0%, rgba(17, 94, 89, 0.78) 58%, rgba(4, 47, 46, 0.96) 100%)',
    borderColor: 'rgba(94, 234, 212, 0.48)',
    boardBg: 'rgba(4, 38, 36, 0.46)',
    accentText: '#5eead4',
    railColor: '#5c4028',
  },
  {
    id: 'marmol',
    name: 'Mármol Imperial',
    subtitle: 'Gris perla con vetas doradas',
    previewBg: 'linear-gradient(135deg, #4b5563 0%, #374151 50%, #1f2937 100%)',
    surfaceStyle:
      'repeating-linear-gradient(125deg, rgba(255,255,255,0.04) 0px, rgba(255,255,255,0.04) 1px, transparent 1px, transparent 42px), radial-gradient(ellipse at 50% 42%, rgba(107, 114, 128, 0.52) 0%, rgba(31, 41, 55, 0.88) 62%, rgba(15, 23, 42, 0.97) 100%)',
    borderColor: 'rgba(243, 244, 246, 0.46)',
    boardBg: 'rgba(17, 24, 39, 0.5)',
    accentText: '#fde68a',
    railColor: '#374151',
  },
  {
    id: 'medianoche',
    name: 'Azul Medianoche',
    subtitle: 'Terciopelo índigo con neón suave',
    previewBg: 'radial-gradient(circle at 50% 45%, #4338ca 0%, #1e1b4b 60%, #09071f 100%)',
    surfaceStyle:
      'radial-gradient(ellipse at 50% 42%, rgba(79, 70, 229, 0.42) 0%, rgba(30, 27, 75, 0.84) 58%, rgba(9, 7, 31, 0.98) 100%)',
    borderColor: 'rgba(165, 180, 252, 0.48)',
    boardBg: 'rgba(13, 10, 40, 0.52)',
    accentText: '#c4b5fd',
    railColor: '#1e1b4b',
  },
  {
    id: 'corona_vip',
    name: 'Corona Dorada VIP',
    subtitle: 'Mesa exclusiva por código',
    previewBg:
      'radial-gradient(circle at 50% 45%, #ca8a04 0%, #713f12 52%, #1c1003 100%)',
    surfaceStyle:
      'repeating-linear-gradient(45deg, rgba(255,215,0,0.045) 0px, rgba(255,215,0,0.045) 2px, transparent 2px, transparent 22px), radial-gradient(ellipse at 50% 42%, rgba(202, 138, 4, 0.58) 0%, rgba(92, 52, 6, 0.84) 56%, rgba(24, 13, 2, 0.98) 100%)',
    borderColor: 'rgba(255, 224, 102, 0.85)',
    boardBg: 'rgba(28, 15, 2, 0.52)',
    accentText: '#ffe066',
    railColor: '#452400',
    exclusive: true,
  },
];

export const TABLE_THEME_MAP: Record<TableThemeId, TableThemeConfig> = TABLE_THEMES.reduce(
  (acc, item) => {
    acc[item.id] = item;
    return acc;
  },
  {} as Record<TableThemeId, TableThemeConfig>
);

export const TILE_STYLES: { id: TileStyleId; name: string; desc: string }[] = [
  { id: 'marfil', name: 'Marfil Clásico', desc: 'Tradicional con puntos negros y pin dorado' },
  { id: 'perla', name: 'Blanco Perla', desc: 'Acabado limpio con puntos azul marino' },
  { id: 'obsidiana', name: 'Obsidiana Oro', desc: 'Fichas negras de lujo con puntos dorados' },
];

export const PLAY_STYLES: { id: PlayStyleId; name: string; desc: string }[] = [
  {
    id: 'elevado3d',
    name: 'Mesa Elevada 3D',
    desc: 'Marco de madera real, luz cenital, relieve y sombras profundas',
  },
  {
    id: 'torneo',
    name: 'Torneo Pro',
    desc: 'Extremos iluminados con insignias grandes y vista competitiva limpia',
  },
  {
    id: 'clasico',
    name: 'Clásico Tradicional',
    desc: 'Diseño plano sencillo como la primera versión',
  },
];

export interface AppSettings {
  soundEnabled: boolean;
  volume: number; // 0..100
  musicEnabled: boolean;
  musicVolume: number; // 0..100
  bachataTrack: BachataTrackPref;
  chatSoundEnabled: boolean;
  vibrationEnabled: boolean;
  animationsEnabled: boolean;
  reducedMotion: boolean;
  highContrast: boolean;
  playStyle: PlayStyleId;
  tableShape: TableShapePref;
  handSort: HandSortPref;
  boardDensity: BoardDensityPref;
  languageFlavor: LanguageFlavorPref;
  showEndNumbers: boolean;
  showPipCount: boolean;
  showLastPlayedBanner: boolean;
  showOpponentBadge: boolean;
  highlightPlayable: boolean;
  autoPlaySingle: boolean;
  autoPass: boolean;
  confirmLeave: boolean;
  showQuickPhrases: boolean;
  muteIncomingChat: boolean;
  tileSize: TileSizePref;
  botSpeed: BotSpeedPref;
  tableTheme: TableThemeId;
  tileStyle: TileStyleId;
}

export const DEFAULT_SETTINGS: AppSettings = {
  soundEnabled: true,
  volume: 80,
  musicEnabled: false,
  musicVolume: 45,
  bachataTrack: 'romantica',
  chatSoundEnabled: true,
  vibrationEnabled: true,
  animationsEnabled: true,
  reducedMotion: false,
  highContrast: false,
  playStyle: 'elevado3d',
  tableShape: 'oval',
  handSort: 'doubles',
  boardDensity: 'normal',
  languageFlavor: 'dominicano',
  showEndNumbers: true,
  showPipCount: true,
  showLastPlayedBanner: true,
  showOpponentBadge: true,
  highlightPlayable: true,
  autoPlaySingle: false,
  autoPass: false,
  confirmLeave: true,
  showQuickPhrases: true,
  muteIncomingChat: false,
  tileSize: 'md',
  botSpeed: 'normal',
  tableTheme: 'esmeralda',
  tileStyle: 'marfil',
};

const STORAGE_KEY = 'domino_rd_settings_v2';

export function loadSettings(): AppSettings {
  try {
    const raw = localStorage.getItem(STORAGE_KEY) || localStorage.getItem('domino_rd_settings_v1');
    if (!raw) return DEFAULT_SETTINGS;
    const parsed = JSON.parse(raw);
    return {
      ...DEFAULT_SETTINGS,
      ...parsed,
      volume:
        typeof parsed.volume === 'number'
          ? Math.max(0, Math.min(100, parsed.volume))
          : DEFAULT_SETTINGS.volume,
      musicVolume:
        typeof parsed.musicVolume === 'number'
          ? Math.max(0, Math.min(100, parsed.musicVolume))
          : DEFAULT_SETTINGS.musicVolume,
      bachataTrack: ['romantica', 'patio', 'suave'].includes(parsed.bachataTrack)
        ? (parsed.bachataTrack as BachataTrackPref)
        : DEFAULT_SETTINGS.bachataTrack,
      playStyle: ['elevado3d', 'torneo', 'clasico'].includes(parsed.playStyle)
        ? (parsed.playStyle as PlayStyleId)
        : DEFAULT_SETTINGS.playStyle,
      tableShape: ['rect', 'oval', 'round'].includes(parsed.tableShape)
        ? (parsed.tableShape as TableShapePref)
        : DEFAULT_SETTINGS.tableShape,
      handSort: ['none', 'value', 'doubles'].includes(parsed.handSort)
        ? (parsed.handSort as HandSortPref)
        : DEFAULT_SETTINGS.handSort,
      boardDensity: ['compact', 'normal', 'spacious'].includes(parsed.boardDensity)
        ? (parsed.boardDensity as BoardDensityPref)
        : DEFAULT_SETTINGS.boardDensity,
      languageFlavor: ['dominicano', 'neutro'].includes(parsed.languageFlavor)
        ? (parsed.languageFlavor as LanguageFlavorPref)
        : DEFAULT_SETTINGS.languageFlavor,
      tableTheme: TABLE_THEME_MAP[parsed.tableTheme as TableThemeId]
        ? (parsed.tableTheme as TableThemeId)
        : DEFAULT_SETTINGS.tableTheme,
      tileStyle: ['marfil', 'obsidiana', 'perla'].includes(parsed.tileStyle)
        ? (parsed.tileStyle as TileStyleId)
        : DEFAULT_SETTINGS.tileStyle,
      tileSize: ['sm', 'md', 'lg'].includes(parsed.tileSize)
        ? (parsed.tileSize as TileSizePref)
        : DEFAULT_SETTINGS.tileSize,
      botSpeed: ['fast', 'normal', 'relaxed'].includes(parsed.botSpeed)
        ? (parsed.botSpeed as BotSpeedPref)
        : DEFAULT_SETTINGS.botSpeed,
    };
  } catch {
    return DEFAULT_SETTINGS;
  }
}

export function saveSettings(settings: AppSettings) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(settings));
  } catch {
    // Ignore storage quota errors
  }
}
