import {ThemePromptConfig} from './promptFormatter.js';

export interface GoogleFlowPackShot {
  scene_id: number;
  media_type: 'video' | 'image';
  reason_th: string;
  all_video_reason_th: string;
  target_clip: string;
  target_file: string;
  target_video_file: string;
  flow_prompt: string;
  video_prompt: string;
  image_prompt: string;
  negative_prompt: string;
  aspect: string;
  style_preset: string;
  linked: boolean;
  linked_src: string;
}

export interface GoogleFlowPackResult {
  episode_id: string;
  theme_id: string;
  aspect: string;
  flowMode: 'all_video' | 'economy';
  flow_url: string;
  character_sheet_prompt: string;
  queueText: string;
  economyText: string;
  allVideoText: string;
  prompts: string[];
  shots: GoogleFlowPackShot[];
  videoCount: number;
  imageCount: number;
  savingsPct: number;
  linkedCount: number;
  totalScenes: number;
}

export function buildGoogleFlowPack(args: {
  epId: string;
  primaryEp: any;
  enEp?: any;
  themesList?: ThemePromptConfig[];
  aspect?: string;
  flowMode?: 'all_video' | 'economy';
}): GoogleFlowPackResult;
