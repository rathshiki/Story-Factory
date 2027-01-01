import React, {createContext, useContext} from 'react';
import {FONTS, resolveFontFamily} from './fonts';
import {
  SizePresetKey,
  SubtitleBgMode,
  SubtitlePosition,
  TextStyleConfig,
} from './types';

export interface ResolvedTextStyle {
  raw: TextStyleConfig;
  subtitleFontFamily: string;
  subtitleScale: number;
  subtitleColor: string;
  subtitleActiveColor: string;
  subtitleBgMode: SubtitleBgMode;
  subtitlePosition: SubtitlePosition;
  headlineFontFamily: string;
  headlineScale: number;
  headlineColor: string;
  headlineBgColor: string;
}

const SIZE_SCALE: Record<SizePresetKey, number> = {
  sm: 0.85,
  md: 1,
  lg: 1.18,
  xl: 1.35,
};

const DEFAULT_CONTEXT: ResolvedTextStyle = {
  raw: {},
  subtitleFontFamily: FONTS.th,
  subtitleScale: 1,
  subtitleColor: '',
  subtitleActiveColor: '',
  subtitleBgMode: 'theme',
  subtitlePosition: 'bottom',
  headlineFontFamily: FONTS.th,
  headlineScale: 1,
  headlineColor: '',
  headlineBgColor: '',
};

const TextStyleContext = createContext<ResolvedTextStyle>(DEFAULT_CONTEXT);

export const TextStyleProvider: React.FC<{
  value?: TextStyleConfig;
  lang: 'th' | 'en';
  children: React.ReactNode;
}> = ({value, lang, children}) => {
  const cfg = value || {};
  const resolved: ResolvedTextStyle = {
    raw: cfg,
    subtitleFontFamily: resolveFontFamily(cfg.subtitle_font, lang),
    subtitleScale: SIZE_SCALE[cfg.subtitle_size || 'md'] ?? 1,
    subtitleColor: String(cfg.subtitle_color || '').trim(),
    subtitleActiveColor: String(cfg.subtitle_active_color || '').trim(),
    subtitleBgMode: cfg.subtitle_bg_mode || 'theme',
    subtitlePosition: cfg.subtitle_position || 'bottom',
    headlineFontFamily: resolveFontFamily(cfg.headline_font, lang),
    headlineScale: SIZE_SCALE[cfg.headline_size || 'md'] ?? 1,
    headlineColor: String(cfg.headline_color || '').trim(),
    headlineBgColor: String(cfg.headline_bg_color || '').trim(),
  };
  return <TextStyleContext.Provider value={resolved}>{children}</TextStyleContext.Provider>;
};

export const useTextStyle = (): ResolvedTextStyle => useContext(TextStyleContext);
