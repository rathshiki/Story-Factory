import '@fontsource/ibm-plex-sans-thai/400.css';
import '@fontsource/ibm-plex-sans-thai/600.css';
import '@fontsource/ibm-plex-sans-thai/700.css';
import '@fontsource/plus-jakarta-sans/400.css';
import '@fontsource/plus-jakarta-sans/600.css';
import '@fontsource/plus-jakarta-sans/700.css';
import '@fontsource/plus-jakarta-sans/800.css';
import '@fontsource/courier-prime/400.css';
import '@fontsource/courier-prime/700.css';
import '@fontsource/kanit/400.css';
import '@fontsource/kanit/600.css';
import '@fontsource/kanit/700.css';
import '@fontsource/kanit/800.css';
import '@fontsource/prompt/400.css';
import '@fontsource/prompt/600.css';
import '@fontsource/prompt/700.css';
import '@fontsource/prompt/800.css';
import '@fontsource/chakra-petch/400.css';
import '@fontsource/chakra-petch/600.css';
import '@fontsource/chakra-petch/700.css';
import '@fontsource/mali/400.css';
import '@fontsource/mali/600.css';
import '@fontsource/mali/700.css';
import '@fontsource/noto-sans-thai/400.css';
import '@fontsource/noto-sans-thai/600.css';
import '@fontsource/noto-sans-thai/700.css';
import '@fontsource/noto-sans-thai/800.css';
import '@fontsource/sarabun/400.css';
import '@fontsource/sarabun/600.css';
import '@fontsource/sarabun/700.css';
import '@fontsource/sarabun/800.css';

export const FONTS = {
  th: '"IBM Plex Sans Thai", "Plus Jakarta Sans", sans-serif',
  en: '"Plus Jakarta Sans", "IBM Plex Sans Thai", sans-serif',
  evidence: '"Courier Prime", monospace',
  handwritten: '"Mali", "Courier Prime", "IBM Plex Sans Thai", sans-serif',
  label: '"Courier Prime", monospace',
  caption: '"Courier Prime", monospace',
  sfx: '"Courier Prime", monospace',
};

export const FONT_FAMILIES: Record<string, string> = {
  ibm_plex: '"IBM Plex Sans Thai", "Plus Jakarta Sans", sans-serif',
  kanit: '"Kanit", "IBM Plex Sans Thai", sans-serif',
  prompt: '"Prompt", "IBM Plex Sans Thai", sans-serif',
  chakra_petch: '"Chakra Petch", "IBM Plex Sans Thai", sans-serif',
  mali: '"Mali", "IBM Plex Sans Thai", sans-serif',
  noto_sans_thai: '"Noto Sans Thai", "Plus Jakarta Sans", sans-serif',
  sarabun: '"Sarabun", "IBM Plex Sans Thai", sans-serif',
  courier_prime: '"Courier Prime", "IBM Plex Sans Thai", monospace',
};

export function resolveFontFamily(
  fontKey: string | undefined,
  lang: 'th' | 'en',
  fallbackFont?: string,
): string {
  if (fontKey && fontKey !== 'default' && FONT_FAMILIES[fontKey]) {
    return FONT_FAMILIES[fontKey];
  }
  if (fallbackFont) return fallbackFont;
  return lang === 'th' ? FONTS.th : FONTS.en;
}
