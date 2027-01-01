export type ThemeId =
  | 'mystery_25d'
  | 'kid_doodle'
  | 'stick_figure'
  | 'stick_horror'
  | 'realistic_ai_video'
  | 'manga_bw'
  | 'motion_explainer'
  | 'comic_meme'
  | 'history_map'
  | 'blocky_3d'
  | 'claymation_3d'
  | 'pixel_retro'
  | 'vhs_analog';

export type DiagramType = 'comparison' | 'flow' | 'spotlight';

export type MapMode = 'siege' | 'route' | 'comparison' | 'cta';

export type CharacterPose = 'idle' | 'explain' | 'think' | 'shocked' | 'happy' | 'run';

export type PropIconType = 'lightbulb' | 'money' | 'question' | 'chart';

export interface EvidenceCutout {
  image_id: string;
  caption: string;
  image_src?: string;
}

export interface SceneItem {
  id: number;
  narration: string;
  visual_prompt: string;
  negative_prompt?: string;
  style_preset?: string;
  scene_type?: ThemeId;
  character_pose?: CharacterPose;
  prop_icon?: PropIconType;
  diagram_type?: DiagramType;
  diagram_items?: string[];
  diagram_images?: string[];
  map_year?: string;
  map_month?: string;
  map_badge?: string;
  map_mode?: MapMode;
  map_locations?: string[];
  background_image?: string;
  image_src?: string;
  video_src?: string;
  video_duration_ms?: number;
  evidence_cutouts?: EvidenceCutout[];
  camera_movement?: 'zoom_slow_in' | 'pan_right_tilt' | 'zoom_out_reveal';
  sfx_cue?: string;
  on_screen_keyword?: string;
  start_ms?: number;
  duration_ms?: number;
  speech_duration_ms?: number;
}

export interface SubtitleCue {
  index: number;
  start_ms: number;
  end_ms: number;
  text: string;
}

export interface CoverData {
  title: string;
  subtitle: string;
  topic_badge: string;
  background_image?: string;
  featured_evidence?: EvidenceCutout[];
}

export type FontPresetKey =
  | 'default'
  | 'ibm_plex'
  | 'kanit'
  | 'prompt'
  | 'chakra_petch'
  | 'mali'
  | 'noto_sans_thai'
  | 'sarabun'
  | 'courier_prime';

export type SizePresetKey = 'sm' | 'md' | 'lg' | 'xl';

export type SubtitleBgMode = 'theme' | 'dark' | 'light' | 'outline' | 'none';

export type SubtitlePosition = 'bottom' | 'center' | 'top';

export interface TextStyleConfig {
  subtitle_font?: FontPresetKey;
  subtitle_size?: SizePresetKey;
  subtitle_color?: string;
  subtitle_active_color?: string;
  subtitle_bg_mode?: SubtitleBgMode;
  subtitle_position?: SubtitlePosition;
  headline_font?: FontPresetKey;
  headline_size?: SizePresetKey;
  headline_color?: string;
  headline_bg_color?: string;
}

export interface EpisodeProps {
  episode_id: string;
  theme_id?: ThemeId;
  lang: 'th' | 'en';
  title: string;
  bgm?: string;
  fps?: number;
  total_duration_ms: number;
  show_subtitles?: boolean;
  audioSrc?: string;
  text_style?: TextStyleConfig;
  cover: CoverData;
  scenes: SceneItem[];
  subtitles: SubtitleCue[];
}

export const BRAND_PALETTE = {
  background: '#0A0D14',
  board: '#131822',
  boardAccent: '#1B2332',
  vintagePaper: '#C8BFA7',
  vintagePaperDark: '#9E947C',
  redString: '#C92A2A',
  amberGlow: '#D49E35',
  mainText: '#FFFFFF',
  mutedText: '#9BA3B4',
};

export const THEME_PALETTES = {
  mystery_25d: BRAND_PALETTE,
  kid_doodle: {
    background: '#FBF8EE',
    paperLine: '#B8D0E8',
    marginLine: '#E57373',
    ink: '#1E293B',
    red: '#E63946',
    teal: '#2A9D8F',
    yellow: '#FFE066',
    orange: '#F4A261',
    muted_text: '#64748B',
  },
  stick_figure: {
    background: '#FAF7F0',
    surface: '#FFFFFF',
    ink: '#141414',
    accentPrimary: '#E63946',
    accentSecondary: '#2563EB',
    highlight: '#F59E0B',
    muted: '#57534E',
  },
  stick_horror: {
    background: '#0B1418',
    surface: '#132026',
    ink: '#080D10',
    accentPrimary: '#B91C1C',
    accentSecondary: '#A3B18A',
    highlight: '#D9F99D',
    mainText: '#F1F5F9',
    mutedText: '#94A3B8',
    secondaryGlow: 'rgba(163, 177, 138, 0.08)',
  },
  realistic_ai_video: {
    background: '#080A0F',
    surface: '#121620',
    accentPrimary: '#E5A93C',
    accentSecondary: '#38BDF8',
    redAlert: '#DC2626',
    mainText: '#FFFFFF',
    mutedText: '#CBD5E1',
  },
  manga_bw: {
    background: '#F7F6F2',
    surface: '#FFFFFF',
    ink: '#0D0D0D',
    screentone: '#52525B',
    panelGray: '#D4D4D8',
    accentCrimson: '#DC2626',
    mutedText: '#52525B',
  },
  motion_explainer: {
    background: '#12161E',
    surface: '#1E2430',
    cardBorder: '#334155',
    yellow: '#FACC15',
    orange: '#F97316',
    green: '#22C55E',
    red: '#EF4444',
    blue: '#38BDF8',
    mainText: '#FFFFFF',
    mutedText: '#94A3B8',
  },
  comic_meme: {
    background: '#FAFAFA',
    chaosBg: '#FAD2CE',
    ink: '#111111',
    red: '#DC2626',
    yellow: '#FACC15',
    mutedText: '#52525B',
  },
  history_map: {
    background: '#DFD3B6',
    land: '#D6C8A6',
    water: '#9BB3BF',
    card: '#F4EFE2',
    ink: '#2F261D',
    crimson: '#C93B2B',
    navy: '#2563EB',
    amber: '#D97706',
    green: '#16A34A',
    mutedText: '#6B5E4E',
  },
  blocky_3d: {
    background: '#38BDF8',
    skyBottom: '#BAE6FD',
    ground: '#4ADE80',
    dirt: '#854D0E',
    surface: '#1E293B',
    yellow: '#FACC15',
    red: '#EF4444',
    ink: '#0F172A',
    mainText: '#FFFFFF',
    mutedText: '#334155',
  },
  claymation_3d: {
    background: '#FDE68A',
    wall: '#FEF3C7',
    table: '#D97706',
    coral: '#F97316',
    teal: '#14B8A6',
    purple: '#8B5CF6',
    ink: '#292524',
    mainText: '#1C1917',
    mutedText: '#78716C',
  },
  pixel_retro: {
    background: '#1E1B4B',
    skyMid: '#312E81',
    ground: '#15803D',
    dirt: '#713F12',
    surface: '#0F172A',
    gold: '#FACC15',
    cyan: '#22D3EE',
    pink: '#F43F5E',
    ink: '#020617',
    mainText: '#F8FAFC',
    mutedText: '#94A3B8',
  },
  vhs_analog: {
    background: '#050709',
    surface: '#0B1118',
    green: '#4ADE80',
    cyan: '#38BDF8',
    red: '#EF4444',
    amber: '#F59E0B',
    mainText: '#E2E8F0',
    mutedText: '#94A3B8',
  },
};
