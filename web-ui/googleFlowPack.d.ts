import {ThemePromptConfig} from './promptFormatter.js';

export interface GoogleFlowPackShot {
  scene_id: number;
  target_clip: string;
  flow_prompt: string;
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
  flow_url: string;
  character_sheet_prompt: string;
  queueText: string;
  prompts: string[];
  shots: GoogleFlowPackShot[];
  linkedCount: number;
  totalScenes: number;
}

export function buildGoogleFlowPack(args: {
  epId: string;
  primaryEp: any;
  enEp?: any;
  themesList?: ThemePromptConfig[];
  aspect?: string;
}): GoogleFlowPackResult;
