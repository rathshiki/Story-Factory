import {existsSync} from 'node:fs';
import fs from 'node:fs/promises';
import path from 'node:path';

export const ALLOWED_VOICE_FILE_RE = /^(voice|master_audio)_(th|en)\.(mp3|wav)$/i;

export function sanitizeFilenamePart(str, fallback = 'Audio') {
  const cleaned = String(str || '')
    .replace(/[\\/:*?"<>|\r\n]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
  return (cleaned || fallback).slice(0, 80).trim();
}

export function formatPrettyTtsModel(model) {
  if (model === 'gemini-3.8-flash-tts') return 'Gemini 3.8 Flash TTS';
  if (model === 'gemini-3.8-flash-lite-tts') return 'Gemini 3.8 Flash-Lite TTS';
  if (model === 'gemini-2.5-flash-preview-tts') return 'Gemini 2.5 Flash TTS';
  return model || 'Edge-TTS';
}

export async function buildVoiceExportMetadata(epDir, filename, cfg) {
  const m = ALLOWED_VOICE_FILE_RE.exec(String(filename || ''));
  if (!m) return null;
  const kind = m[1].toLowerCase();
  const lang = m[2].toLowerCase();
  const ext = m[3].toLowerCase();
  const filePath = path.join(epDir, filename);
  if (!existsSync(filePath)) return null;

  let props = null;
  let epData = null;
  try {
    props = JSON.parse(await fs.readFile(path.join(epDir, `props_${lang}.json`), 'utf-8'));
  } catch {
    // ignore missing props
  }
  try {
    epData = JSON.parse(await fs.readFile(path.join(epDir, `episode_${lang}.json`), 'utf-8'));
  } catch {
    // ignore missing episode json
  }

  const rawTitle = props?.title || epData?.title || epData?.cover?.title || path.basename(epDir);
  let voiceLabel = props?.tts_label;
  if (!voiceLabel) {
    if (cfg?.ttsProvider === 'gemini' && cfg?.geminiApiKey) {
      voiceLabel = `${formatPrettyTtsModel(cfg.geminiTtsModel)} (${cfg.geminiTtsVoice || 'Charon'})`;
    } else {
      voiceLabel = lang === 'th' ? 'Edge-TTS (Thai)' : 'Edge-TTS (English)';
    }
  }
  const fullVoiceType = kind === 'master_audio' ? `${voiceLabel} + BGM (-14 LUFS)` : voiceLabel;
  const safeTitle = sanitizeFilenamePart(rawTitle, path.basename(epDir));
  const safeVoice = sanitizeFilenamePart(fullVoiceType, 'TTS');
  const downloadName = `${safeTitle} - ${safeVoice} [${lang.toUpperCase()}].${ext}`;

  return {
    filePath,
    filename,
    lang,
    isMaster: kind === 'master_audio',
    title: rawTitle,
    voiceLabel: fullVoiceType,
    downloadName,
  };
}
