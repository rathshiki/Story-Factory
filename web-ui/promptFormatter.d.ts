export interface ThemePromptConfig {
  theme_id: string;
  name?: string;
  description?: string;
  prompt_prefix?: string;
  detailed_style_prompt?: string;
  continuity_rule?: string;
  supports_ai_video?: boolean;
  negative_prompt?: string;
  character_ref_template?: string;
  style_presets?: Record<string, {label_th: string; style_block: string}>;
}

export function extractCoreScenePrompt(rawPrompt: string): string;
export function hasFormattedThemePrompt(rawPrompt: string): boolean;
export function formatThemedVisualPrompt(args: {
  rawPrompt?: string;
  theme?: ThemePromptConfig;
  themeId?: string;
  sceneId?: number;
  sceneIndex?: number;
  totalScenes?: number;
  stylePreset?: string;
}): string;
export function applyThemePromptsToScript<T extends {theme_id?: string; scenes: any[]}>(
  script: T,
  themesList: ThemePromptConfig[],
  overrideThemeId?: string,
): T;
