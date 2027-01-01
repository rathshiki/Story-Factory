import cors from 'cors';
import express from 'express';
import {spawn, spawnSync} from 'node:child_process';
import {existsSync} from 'node:fs';
import fs from 'node:fs/promises';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {MYSTERY_TOPICS, buildEpisodeFromTemplate} from './topicTemplates.js';
import {
  autoDiscoverAndCreateScript,
  buildScriptPrompt,
  generatePostPackWithGemini,
  generateScriptWithGemini,
  humanizeScriptWithGemini,
  loadEnvConfig,
  maskSecret,
  normalizeImportedPayload,
  researchTopicsWithGemini,
  saveEnvConfig,
} from './scriptGenerator.js';
import {buildDefaultPostPack} from './postPack.js';
import {applyThemePromptsToScript} from './promptFormatter.js';
import {buildGoogleFlowPack} from './googleFlowPack.js';
import {ALLOWED_VOICE_FILE_RE, buildVoiceExportMetadata} from './voiceExport.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT_DIR = path.resolve(__dirname, '..');
const OUTPUT_DIR = path.join(ROOT_DIR, 'output');
const STUDIO_DIR = path.join(ROOT_DIR, 'studio');
const BRAND_KIT_PATH = path.join(ROOT_DIR, 'brand-kit', 'brand_kit.json');
const THEMES_DIR = path.join(ROOT_DIR, 'brand-kit', 'themes');

const app = express();
app.use(cors());
app.use('/api/episodes/:id/scenes/:sceneId/upload', express.raw({type: '*/*', limit: '250mb'}));
app.use('/api/episodes/:id/bgm', express.raw({type: '*/*', limit: '50mb'}));
app.use(express.json({limit: '10mb'}));
app.use('/outputs', express.static(OUTPUT_DIR));
app.use('/studio-assets', express.static(path.join(STUDIO_DIR, 'public', 'assets')));

const jobs = new Map();

function resolvePythonCmd() {
  if (process.env.PYTHON_BIN) return process.env.PYTHON_BIN;
  const venvWin = path.join(ROOT_DIR, '.venv', 'Scripts', 'python.exe');
  if (existsSync(venvWin)) return venvWin;
  const venvUnix = path.join(ROOT_DIR, '.venv', 'bin', 'python');
  if (existsSync(venvUnix)) return venvUnix;
  return process.platform === 'win32' ? 'python' : 'python3';
}

async function triggerAutoGdriveSync(scope = 'data', onLog = null) {
  try {
    const cfg = await loadEnvConfig(ROOT_DIR);
    if (!cfg.autoSyncGdrive) return;
    const args = ['scripts/sync_gdrive.py', '--direction', 'both', '--scope', scope];
    await runStep(resolvePythonCmd(), args, ROOT_DIR, (chunk) => {
      if (onLog) onLog(chunk);
    });
  } catch (err) {
    if (onLog) onLog(`[Auto-Sync Google Drive skipped] ${err.message}\n`);
  }
}

function runStep(cmd, args, cwd, onLog) {
  return new Promise((resolve, reject) => {
    onLog(`> ${cmd} ${args.join(' ')}`);
    const proc = spawn(cmd, args, {cwd, shell: true});
    proc.stdout.on('data', (d) => onLog(d.toString()));
    proc.stderr.on('data', (d) => onLog(d.toString()));
    proc.on('close', (code) => {
      if (code === 0) resolve();
      else reject(new Error(`${cmd} exited with code ${code}`));
    });
  });
}

function probeVideoDurationMs(filePath) {
  const res = spawnSync(
    'ffprobe',
    ['-v', 'error', '-show_entries', 'format=duration', '-of', 'default=noprint_wrappers=1:nokey=1', filePath],
    {encoding: 'utf-8'},
  );
  if (res.status === 0 && res.stdout.trim()) {
    const sec = Number.parseFloat(res.stdout.trim());
    if (Number.isFinite(sec)) return Math.round(sec * 1000);
  }
  return undefined;
}

app.get('/api/health', async (_req, res) => {
  const brandKit = JSON.parse(await fs.readFile(BRAND_KIT_PATH, 'utf-8'));
  res.json({ok: true, brandKit});
});

const COMFYUI_CUSTOM_WF_REL = 'brand-kit/comfyui_workflow_custom.json';
const COMFYUI_CUSTOM_WF_PATH = path.join(ROOT_DIR, COMFYUI_CUSTOM_WF_REL);

app.get('/api/ai-config', async (_req, res) => {
  const cfg = await loadEnvConfig(ROOT_DIR);
  res.json({
    hasGeminiKey: Boolean(cfg.geminiApiKey),
    maskedGeminiKey: maskSecret(cfg.geminiApiKey),
    defaultModel: cfg.geminiModel,
    hasFalKey: Boolean(cfg.falKey),
    maskedFalKey: maskSecret(cfg.falKey),
    aiVisualProvider: cfg.aiVisualProvider,
    comfyuiUrl: cfg.comfyuiUrl,
    comfyuiMode: cfg.comfyuiMode,
    comfyuiCheckpoint: cfg.comfyuiCheckpoint,
    comfyuiWorkflowPath: cfg.comfyuiWorkflowPath,
    hasCustomComfyuiWorkflow: existsSync(COMFYUI_CUSTOM_WF_PATH) || Boolean(cfg.comfyuiWorkflowPath),
    ttsProvider: cfg.ttsProvider,
    geminiTtsModel: cfg.geminiTtsModel,
    geminiTtsVoice: cfg.geminiTtsVoice,
  });
});

app.post('/api/ai-config', async (req, res) => {
  try {
    const {
      geminiApiKey,
      geminiModel,
      falKey,
      aiVisualProvider,
      clearGeminiKey,
      clearFalKey,
      comfyuiUrl,
      comfyuiMode,
      comfyuiCheckpoint,
      comfyuiWorkflowPath,
      ttsProvider,
      geminiTtsModel,
      geminiTtsVoice,
    } = req.body || {};
    const updates = {};
    if (clearGeminiKey) updates.geminiApiKey = '';
    else if (typeof geminiApiKey === 'string' && geminiApiKey.trim()) updates.geminiApiKey = geminiApiKey.trim();

    if (clearFalKey) updates.falKey = '';
    else if (typeof falKey === 'string' && falKey.trim()) updates.falKey = falKey.trim();

    if (typeof geminiModel === 'string' && geminiModel.trim()) updates.geminiModel = geminiModel.trim();
    if (typeof aiVisualProvider === 'string' && aiVisualProvider.trim()) updates.aiVisualProvider = aiVisualProvider.trim();
    if (typeof comfyuiUrl === 'string' && comfyuiUrl.trim()) updates.comfyuiUrl = comfyuiUrl.trim();
    if (typeof comfyuiMode === 'string' && comfyuiMode.trim()) updates.comfyuiMode = comfyuiMode.trim();
    if (typeof comfyuiCheckpoint === 'string') updates.comfyuiCheckpoint = comfyuiCheckpoint.trim();
    if (typeof comfyuiWorkflowPath === 'string') updates.comfyuiWorkflowPath = comfyuiWorkflowPath.trim();
    if (typeof ttsProvider === 'string' && ttsProvider.trim()) updates.ttsProvider = ttsProvider.trim();
    if (typeof geminiTtsModel === 'string' && geminiTtsModel.trim()) updates.geminiTtsModel = geminiTtsModel.trim();
    if (typeof geminiTtsVoice === 'string' && geminiTtsVoice.trim()) updates.geminiTtsVoice = geminiTtsVoice.trim();

    const cfg = await saveEnvConfig(ROOT_DIR, updates);
    res.json({
      saved: true,
      hasGeminiKey: Boolean(cfg.geminiApiKey),
      maskedGeminiKey: maskSecret(cfg.geminiApiKey),
      defaultModel: cfg.geminiModel,
      hasFalKey: Boolean(cfg.falKey),
      maskedFalKey: maskSecret(cfg.falKey),
      aiVisualProvider: cfg.aiVisualProvider,
      comfyuiUrl: cfg.comfyuiUrl,
      comfyuiMode: cfg.comfyuiMode,
      comfyuiCheckpoint: cfg.comfyuiCheckpoint,
      comfyuiWorkflowPath: cfg.comfyuiWorkflowPath,
      hasCustomComfyuiWorkflow: existsSync(COMFYUI_CUSTOM_WF_PATH) || Boolean(cfg.comfyuiWorkflowPath),
      ttsProvider: cfg.ttsProvider,
      geminiTtsModel: cfg.geminiTtsModel,
      geminiTtsVoice: cfg.geminiTtsVoice,
    });
  } catch (err) {
    res.status(500).json({error: err.message});
  }
});

app.get('/api/comfyui/status', async (req, res) => {
  const cfg = await loadEnvConfig(ROOT_DIR);
  const rawUrl = String(req.query.url || cfg.comfyuiUrl || 'http://127.0.0.1:8188').trim().replace(/\/+$/, '');
  const result = {
    online: false,
    url: rawUrl,
    checkpoints: [],
    motionModels: [],
    hasVideoCombine: false,
    hasCustomWorkflow: existsSync(COMFYUI_CUSTOM_WF_PATH) || Boolean(cfg.comfyuiWorkflowPath),
    customWorkflowPath: cfg.comfyuiWorkflowPath || (existsSync(COMFYUI_CUSTOM_WF_PATH) ? COMFYUI_CUSTOM_WF_REL : ''),
    error: '',
  };

  try {
    const sysResp = await fetch(`${rawUrl}/system_stats`, {signal: AbortSignal.timeout(3000)});
    if (!sysResp.ok) throw new Error(`HTTP ${sysResp.status}`);
    result.online = true;

    try {
      const ckptResp = await fetch(`${rawUrl}/object_info/CheckpointLoaderSimple`, {signal: AbortSignal.timeout(4000)});
      if (ckptResp.ok) {
        const ckptJson = await ckptResp.json();
        const ckpts = ckptJson?.CheckpointLoaderSimple?.input?.required?.ckpt_name?.[0];
        if (Array.isArray(ckpts)) result.checkpoints = ckpts;
      }
    } catch {
      // ignore
    }

    try {
      const vhsResp = await fetch(`${rawUrl}/object_info/VHS_VideoCombine`, {signal: AbortSignal.timeout(3000)});
      if (vhsResp.ok) {
        const vhsJson = await vhsResp.json();
        result.hasVideoCombine = Boolean(vhsJson?.VHS_VideoCombine);
      }
    } catch {
      // ignore
    }

    try {
      const adeResp = await fetch(`${rawUrl}/object_info/ADE_AnimateDiffLoaderGen1`, {signal: AbortSignal.timeout(3000)});
      if (adeResp.ok) {
        const adeJson = await adeResp.json();
        const mods = adeJson?.ADE_AnimateDiffLoaderGen1?.input?.required?.model_name?.[0];
        if (Array.isArray(mods)) result.motionModels = mods;
      }
    } catch {
      // ignore
    }
  } catch (err) {
    result.error = err.message || 'Not reachable';
  }

  res.json(result);
});

app.post('/api/comfyui/workflow', async (req, res) => {
  try {
    const {workflowJson} = req.body || {};
    const parsed = typeof workflowJson === 'string' ? JSON.parse(workflowJson) : workflowJson;
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
      return res.status(400).json({error: 'Workflow must be a ComfyUI API-format JSON object (Save > API Format).'});
    }
    await fs.writeFile(COMFYUI_CUSTOM_WF_PATH, JSON.stringify(parsed, null, 2), 'utf-8');
    await saveEnvConfig(ROOT_DIR, {comfyuiWorkflowPath: COMFYUI_CUSTOM_WF_REL});
    res.json({saved: true, path: COMFYUI_CUSTOM_WF_REL, nodeCount: Object.keys(parsed).length});
  } catch (err) {
    res.status(400).json({error: err.message});
  }
});

app.delete('/api/comfyui/workflow', async (_req, res) => {
  try {
    await fs.unlink(COMFYUI_CUSTOM_WF_PATH).catch(() => {});
    await saveEnvConfig(ROOT_DIR, {comfyuiWorkflowPath: ''});
    res.json({cleared: true});
  } catch (err) {
    res.status(500).json({error: err.message});
  }
});

async function loadThemesList() {
  const files = await fs.readdir(THEMES_DIR);
  const themes = [];
  for (const f of files.sort()) {
    if (!f.endsWith('.json')) continue;
    const parsed = JSON.parse(await fs.readFile(path.join(THEMES_DIR, f), 'utf-8'));
    themes.push(parsed);
  }
  return themes;
}

app.get('/api/themes', async (_req, res) => {
  try {
    const themes = await loadThemesList();
    res.json({themes});
  } catch (err) {
    res.status(500).json({error: err.message});
  }
});

app.get('/api/budget-tiers', async (_req, res) => {
  try {
    const brandKit = JSON.parse(await fs.readFile(BRAND_KIT_PATH, 'utf-8'));
    res.json({tiers: Object.values(brandKit.budget_tiers || {})});
  } catch (err) {
    res.status(500).json({error: err.message});
  }
});

app.get('/api/topics', (req, res) => {
  const category = String(req.query.category || '').trim();
  const filtered =
    category && category !== 'all'
      ? MYSTERY_TOPICS.filter((t) => t.category === category)
      : MYSTERY_TOPICS;
  res.json({topics: filtered});
});

app.post('/api/topics/research', async (req, res) => {
  try {
    const {category = 'all', query = '', count = 4} = req.body || {};
    const cfg = await loadEnvConfig(ROOT_DIR);
    const themesList = await loadThemesList();
    const result = await researchTopicsWithGemini({
      category: String(category || 'all'),
      query: String(query || '').trim(),
      count: Number(count) || 4,
      apiKey: cfg.geminiApiKey,
      model: cfg.geminiModel,
      themesList,
    });
    res.json(result);
  } catch (err) {
    res.status(400).json({error: err.message});
  }
});

app.post('/api/topics/auto-story', async (req, res) => {
  try {
    const {
      category = 'all',
      query = '',
      sceneCount = 7,
      selectedThemeId = 'mystery_25d',
      autoSwitchTheme = true,
      episodeId,
    } = req.body || {};
    const cfg = await loadEnvConfig(ROOT_DIR);
    const themesList = await loadThemesList();
    const cleanId = (episodeId || `ep_${Date.now()}`).replace(/[^a-zA-Z0-9_-]/g, '_');
    const cleanSceneCount = Math.max(3, Math.min(12, Number(sceneCount) || 7));

    const out = await autoDiscoverAndCreateScript({
      category: String(category || 'all'),
      query: String(query || '').trim(),
      sceneCount: cleanSceneCount,
      apiKey: cfg.geminiApiKey,
      model: cfg.geminiModel,
      episodeId: cleanId,
      themesList,
      selectedThemeId: String(selectedThemeId || 'mystery_25d'),
      autoSwitchTheme: autoSwitchTheme !== false,
    });

    const {chosenTopic, th, en} = out;
    if (Array.isArray(chosenTopic.credibility?.sources) && chosenTopic.credibility.sources.length > 0) {
      th.sources = chosenTopic.credibility.sources;
      en.sources = chosenTopic.credibility.sources;
    }
    if (chosenTopic.credibility) {
      th.fact_check = chosenTopic.credibility;
      en.fact_check = chosenTopic.credibility;
    }
    if (chosenTopic.seo_keywords?.length || chosenTopic.signal_source) {
      const trendMeta = {
        signal_source: chosenTopic.signal_source || '',
        trend_reason_th: chosenTopic.trend_reason_th || '',
        seo_keywords: chosenTopic.seo_keywords || [],
      };
      th.trend_signals = trendMeta;
      en.trend_signals = trendMeta;
    }

    const epDir = path.join(OUTPUT_DIR, cleanId);
    await fs.mkdir(epDir, {recursive: true});
    await fs.writeFile(path.join(epDir, 'episode_th.json'), JSON.stringify(th, null, 2), 'utf-8');
    await fs.writeFile(path.join(epDir, 'episode_en.json'), JSON.stringify(en, null, 2), 'utf-8');
    triggerAutoGdriveSync('data');

    res.json({
      id: cleanId,
      chosenTopic,
      usedThemeId: out.usedThemeId,
      liveSignals: out.liveSignals,
      signalSummary: out.signalSummary,
      modelUsed: out.modelUsed,
      th,
      en,
    });
  } catch (err) {
    res.status(400).json({error: err.message});
  }
});

app.get('/api/episodes', async (_req, res) => {
  await fs.mkdir(OUTPUT_DIR, {recursive: true});
  const entries = await fs.readdir(OUTPUT_DIR, {withFileTypes: true});
  const episodes = [];
  for (const entry of entries) {
    if (!entry.isDirectory()) continue;
    const epDir = path.join(OUTPUT_DIR, entry.name);
    const files = await fs.readdir(epDir);
    let title = entry.name;
    let theme_id = 'mystery_25d';
    for (const f of ['episode_th.json', 'episode_en.json']) {
      if (files.includes(f)) {
        try {
          const data = JSON.parse(await fs.readFile(path.join(epDir, f), 'utf-8'));
          title = data.title || data.cover?.title || title;
          theme_id = data.theme_id || theme_id;
          break;
        } catch {
          // ignore parse errors
        }
      }
    }
    episodes.push({id: entry.name, title, theme_id, files});
  }
  res.json({episodes});
});

const VOICE_LIBRARY_DIR = path.join(ROOT_DIR, 'assets', 'voice-library');

app.get('/api/episodes/:id', async (req, res) => {
  const epDir = path.join(OUTPUT_DIR, req.params.id);
  const result = {id: req.params.id, th: null, en: null, files: [], voiceMeta: {}};
  try {
    result.files = await fs.readdir(epDir);
    if (result.files.includes('episode_th.json')) {
      result.th = JSON.parse(await fs.readFile(path.join(epDir, 'episode_th.json'), 'utf-8'));
    }
    if (result.files.includes('episode_en.json')) {
      result.en = JSON.parse(await fs.readFile(path.join(epDir, 'episode_en.json'), 'utf-8'));
    }
    const cfg = await loadEnvConfig(ROOT_DIR);
    for (const f of result.files) {
      if (ALLOWED_VOICE_FILE_RE.test(f)) {
        const meta = await buildVoiceExportMetadata(epDir, f, cfg);
        if (meta) {
          result.voiceMeta[f] = {
            voiceLabel: meta.voiceLabel,
            downloadName: meta.downloadName,
            isMaster: meta.isMaster,
          };
        }
      }
    }
    res.json(result);
  } catch (err) {
    res.status(404).json({error: err.message});
  }
});

app.get('/api/episodes/:id/voice-download/:filename', async (req, res) => {
  try {
    const epDir = path.join(OUTPUT_DIR, req.params.id);
    const cfg = await loadEnvConfig(ROOT_DIR);
    const meta = await buildVoiceExportMetadata(epDir, req.params.filename, cfg);
    if (!meta) {
      return res.status(404).json({error: 'Voiceover file not found.'});
    }
    const encodedName = encodeURIComponent(meta.downloadName);
    const asciiFallback = `voiceover_${meta.lang}.${path.extname(meta.filename).replace('.', '')}`;
    res.setHeader(
      'Content-Disposition',
      `attachment; filename="${asciiFallback}"; filename*=UTF-8''${encodedName}`,
    );
    res.sendFile(meta.filePath);
  } catch (err) {
    res.status(500).json({error: err.message});
  }
});

app.post('/api/episodes/:id/save-voice', async (req, res) => {
  try {
    const {filename} = req.body || {};
    const epDir = path.join(OUTPUT_DIR, req.params.id);
    const cfg = await loadEnvConfig(ROOT_DIR);
    const meta = await buildVoiceExportMetadata(epDir, filename, cfg);
    if (!meta) {
      return res.status(404).json({error: 'Voiceover file not found.'});
    }
    await fs.mkdir(VOICE_LIBRARY_DIR, {recursive: true});
    const destPath = path.join(VOICE_LIBRARY_DIR, meta.downloadName);
    await fs.copyFile(meta.filePath, destPath);
    triggerAutoGdriveSync('data');
    res.json({
      saved: true,
      downloadName: meta.downloadName,
      savedRelPath: `assets/voice-library/${meta.downloadName}`,
    });
  } catch (err) {
    res.status(500).json({error: err.message});
  }
});

app.post('/api/episodes', async (req, res) => {
  const {episodeId, topicId, topicTh, topicEn, themeId = 'mystery_25d'} = req.body;
  const cleanId = (episodeId || `ep_${Date.now()}`).replace(/[^a-zA-Z0-9_-]/g, '_');
  const epDir = path.join(OUTPUT_DIR, cleanId);
  await fs.mkdir(epDir, {recursive: true});
  const themesList = await loadThemesList();
  const thData = applyThemePromptsToScript(
    buildEpisodeFromTemplate(cleanId, {topicId, topicTh, topicEn, lang: 'th', themeId}),
    themesList,
    themeId,
  );
  const enData = applyThemePromptsToScript(
    buildEpisodeFromTemplate(cleanId, {topicId, topicTh, topicEn, lang: 'en', themeId}),
    themesList,
    themeId,
  );
  await fs.writeFile(path.join(epDir, 'episode_th.json'), JSON.stringify(thData, null, 2), 'utf-8');
  await fs.writeFile(path.join(epDir, 'episode_en.json'), JSON.stringify(enData, null, 2), 'utf-8');
  triggerAutoGdriveSync('data');
  res.json({id: cleanId, th: thData, en: enData});
});

app.post('/api/episodes/generate-script', async (req, res) => {
  try {
    const {
      topic = '',
      themeId = 'mystery_25d',
      sceneCount = 7,
      mode = 'prompt',
      episodeId,
      factCheckContext = '',
      sources = [],
      factCheck = null,
    } = req.body || {};

    if (!String(topic).trim()) {
      return res.status(400).json({error: 'Please enter a topic first.'});
    }

    const cleanSceneCount = Math.max(3, Math.min(12, Number(sceneCount) || 7));
    const themesList = await loadThemesList();
    const themeCfg = themesList.find((t) => t.theme_id === themeId) || null;

    if (mode === 'prompt') {
      const prompt = buildScriptPrompt({
        topic: String(topic).trim(),
        themeId,
        sceneCount: cleanSceneCount,
        themeCfg,
        factCheckContext: String(factCheckContext || '').trim(),
      });
      return res.json({mode: 'prompt', prompt});
    }

    const cfg = await loadEnvConfig(ROOT_DIR);
    const cleanId = (episodeId || `ep_${Date.now()}`).replace(/[^a-zA-Z0-9_-]/g, '_');
    const {th, en} = await generateScriptWithGemini({
      topic: String(topic).trim(),
      themeId,
      sceneCount: cleanSceneCount,
      apiKey: cfg.geminiApiKey,
      model: cfg.geminiModel,
      episodeId: cleanId,
      themesList,
      factCheckContext: String(factCheckContext || '').trim(),
    });

    if (Array.isArray(sources) && sources.length > 0) {
      th.sources = sources;
      en.sources = sources;
    }
    if (factCheck && typeof factCheck === 'object') {
      th.fact_check = factCheck;
      en.fact_check = factCheck;
    }

    const epDir = path.join(OUTPUT_DIR, cleanId);
    await fs.mkdir(epDir, {recursive: true});
    await fs.writeFile(path.join(epDir, 'episode_th.json'), JSON.stringify(th, null, 2), 'utf-8');
    await fs.writeFile(path.join(epDir, 'episode_en.json'), JSON.stringify(en, null, 2), 'utf-8');
    triggerAutoGdriveSync('data');
    res.json({mode: 'api', id: cleanId, th, en});
  } catch (err) {
    res.status(400).json({error: err.message});
  }
});

app.post('/api/episodes/import-json', async (req, res) => {
  try {
    const {episodeId, themeId = 'mystery_25d', rawJson, fallbackTitle} = req.body || {};
    const cleanId = (episodeId || `ep_${Date.now()}`).replace(/[^a-zA-Z0-9_-]/g, '_');
    const themesList = await loadThemesList();
    const {th, en} = normalizeImportedPayload(rawJson, {
      episodeId: cleanId,
      themeId,
      fallbackTitle: fallbackTitle || cleanId,
      themesList,
    });

    const epDir = path.join(OUTPUT_DIR, cleanId);
    await fs.mkdir(epDir, {recursive: true});
    await fs.writeFile(path.join(epDir, 'episode_th.json'), JSON.stringify(th, null, 2), 'utf-8');
    await fs.writeFile(path.join(epDir, 'episode_en.json'), JSON.stringify(en, null, 2), 'utf-8');
    res.json({id: cleanId, th, en});
  } catch (err) {
    res.status(400).json({error: err.message});
  }
});

app.post('/api/episodes/:id/scripts', async (req, res) => {
  const epDir = path.join(OUTPUT_DIR, req.params.id);
  await fs.mkdir(epDir, {recursive: true});
  const {th, en} = req.body;
  if (th) {
    await fs.writeFile(path.join(epDir, 'episode_th.json'), JSON.stringify(th, null, 2), 'utf-8');
  }
  if (en) {
    await fs.writeFile(path.join(epDir, 'episode_en.json'), JSON.stringify(en, null, 2), 'utf-8');
  }
  triggerAutoGdriveSync('data');
  res.json({saved: true});
});

app.post('/api/episodes/:id/scenes/:sceneId/upload', async (req, res) => {
  try {
    const epId = req.params.id;
    const sceneIdNum = Number.parseInt(req.params.sceneId, 10);
    const rawName = String(req.query.filename || 'upload.png');
    const ext = path.extname(rawName).toLowerCase() || '.png';
    const isVideo = ['.mp4', '.mov', '.webm'].includes(ext);
    const padded = String(sceneIdNum).padStart(2, '0');
    const targetName = `scene_${padded}${ext}`;

    const epDir = path.join(OUTPUT_DIR, epId);
    const dropDir = path.join(epDir, isVideo ? 'clips' : 'images');
    const studioDir = path.join(STUDIO_DIR, 'public', 'assets', epId);
    await fs.mkdir(dropDir, {recursive: true});
    await fs.mkdir(studioDir, {recursive: true});

    const dropPath = path.join(dropDir, targetName);
    const studioPath = path.join(studioDir, targetName);
    await fs.writeFile(dropPath, req.body);
    await fs.writeFile(studioPath, req.body);

    const relSrc = `assets/${epId}/${targetName}`;
    const videoDurationMs = isVideo ? probeVideoDurationMs(dropPath) : undefined;

    for (const fileName of ['episode_th.json', 'episode_en.json']) {
      const jsonPath = path.join(epDir, fileName);
      try {
        const epData = JSON.parse(await fs.readFile(jsonPath, 'utf-8'));
        for (const sc of epData.scenes || []) {
          if (Number(sc.id) === sceneIdNum) {
            if (isVideo) {
              sc.video_src = relSrc;
              if (videoDurationMs) sc.video_duration_ms = videoDurationMs;
              if (!sc.scene_type) sc.scene_type = 'realistic_ai_video';
            } else {
              sc.image_src = relSrc;
              sc.background_image = relSrc;
            }
          }
        }
        await fs.writeFile(jsonPath, JSON.stringify(epData, null, 2), 'utf-8');
      } catch {
        // ignore missing language file
      }
    }

    res.json({
      uploaded: true,
      isVideo,
      relSrc,
      videoDurationMs,
    });
  } catch (err) {
    res.status(500).json({error: err.message});
  }
});

app.post('/api/episodes/:id/generate-visuals', async (req, res) => {
  const epDir = path.join(OUTPUT_DIR, req.params.id);
  const {mode = 'hybrid', aspect = '16x9', budgetTier = 'free_motion'} = req.body || {};
  const logs = [];
  try {
    const args = [
      'scripts/01b_generate_visuals.py',
      '--dir',
      epDir,
      '--mode',
      mode,
      '--aspect',
      aspect,
    ];
    if (budgetTier) args.push('--budget-tier', budgetTier);
    await runStep(resolvePythonCmd(), args, ROOT_DIR, (line) => logs.push(line));
    res.json({ok: true, logs});
  } catch (err) {
    res.status(500).json({ok: false, error: err.message, logs});
  }
});

app.get('/api/episodes/:id/google-flow-pack', async (req, res) => {
  try {
    const epId = req.params.id;
    const aspect = req.query.aspect === '9x16' ? '9x16' : '16x9';
    const flowMode = req.query.mode === 'economy' ? 'economy' : 'all_video';
    const epDir = path.join(OUTPUT_DIR, epId);
    const thPath = path.join(epDir, 'episode_th.json');
    const enPath = path.join(epDir, 'episode_en.json');
    let primaryEp = null;
    let enEp = null;
    if (existsSync(thPath)) primaryEp = JSON.parse(await fs.readFile(thPath, 'utf-8'));
    if (existsSync(enPath)) enEp = JSON.parse(await fs.readFile(enPath, 'utf-8'));
    if (!primaryEp && enEp) primaryEp = enEp;
    if (!primaryEp) {
      return res.status(404).json({error: `Episode ${epId} not found.`});
    }

    const themesList = await loadThemesList();
    const pack = buildGoogleFlowPack({epId, primaryEp, enEp, themesList, aspect, flowMode});
    await fs.writeFile(path.join(epDir, 'google_flow_queue.txt'), pack.allVideoText, 'utf-8');
    await fs.writeFile(path.join(epDir, 'google_flow_economy.txt'), pack.economyText, 'utf-8');
    await fs.writeFile(path.join(epDir, 'google_flow_pack.json'), JSON.stringify(pack, null, 2), 'utf-8');

    if (String(req.query.download || '') === '1') {
      const dlName = flowMode === 'economy' ? `${epId}_google_flow_economy.txt` : `${epId}_google_flow_queue.txt`;
      res.setHeader('Content-Disposition', `attachment; filename="${dlName}"`);
      res.setHeader('Content-Type', 'text/plain; charset=utf-8');
      return res.send(pack.queueText);
    }

    res.json({ok: true, ...pack});
  } catch (err) {
    res.status(500).json({error: err.message});
  }
});

app.post('/api/sync-gdrive', async (req, res) => {
  const {direction = 'both', scope = 'all', driveDir = ''} = req.body || {};
  const logs = [];
  try {
    const args = ['scripts/sync_gdrive.py', '--direction', direction, '--scope', scope];
    if (String(driveDir).trim()) {
      args.push('--drive-dir', String(driveDir).trim());
    }
    await runStep(resolvePythonCmd(), args, ROOT_DIR, (chunk) => {
      for (const line of chunk.split(/\r?\n/)) {
        if (line.trim()) logs.push(line.trim());
      }
    });
    const summaryLine = [...logs].reverse().find((l) => l.startsWith('Sync Complete')) || 'Google Drive sync complete.';
    res.json({ok: true, summary: summaryLine, logs});
  } catch (err) {
    res.status(500).json({ok: false, error: err.message, logs});
  }
});

app.post('/api/episodes/:id/humanize', async (req, res) => {
  try {
    const {lang = 'th', script} = req.body || {};
    const cfg = await loadEnvConfig(ROOT_DIR);
    const humanized = await humanizeScriptWithGemini({
      script,
      lang,
      apiKey: cfg.geminiApiKey,
      model: cfg.geminiModel,
    });
    res.json({ok: true, script: humanized});
  } catch (err) {
    res.status(400).json({error: err.message});
  }
});

app.post('/api/episodes/:id/generate-post-copy', async (req, res) => {
  try {
    const epId = req.params.id;
    const {lang = 'th', mode = 'free', script: incomingScript} = req.body || {};
    const epDir = path.join(OUTPUT_DIR, epId);
    const epPath = path.join(epDir, `episode_${lang}.json`);

    let targetScript = incomingScript;
    if (!targetScript && existsSync(epPath)) {
      targetScript = JSON.parse(await fs.readFile(epPath, 'utf-8'));
    }
    if (!targetScript) {
      return res.status(404).json({error: `Episode ${lang.toUpperCase()} JSON not found.`});
    }

    let postPack;
    if (mode === 'save') {
      postPack = buildDefaultPostPack(targetScript, lang);
    } else if (mode === 'gemini') {
      const cfg = await loadEnvConfig(ROOT_DIR);
      postPack = await generatePostPackWithGemini({
        script: targetScript,
        lang,
        apiKey: cfg.geminiApiKey,
        model: cfg.geminiModel,
      });
    } else {
      // Force fresh free regeneration from current scenes when user explicitly clicks Regenerate Free.
      const cleanEp = {
        ...targetScript,
        post_title: '',
        post_caption: '',
        post_hashtags: '',
      };
      postPack = buildDefaultPostPack(cleanEp, lang);
    }

    const updatedScript = {
      ...targetScript,
      ab_titles: postPack.ab_titles?.length ? postPack.ab_titles : targetScript.ab_titles,
      post_title: postPack.post_title,
      post_caption: postPack.post_caption,
      youtube_description: postPack.youtube_description,
      post_hashtags: postPack.post_hashtags,
    };

    if (existsSync(epDir)) {
      await fs.writeFile(epPath, JSON.stringify(updatedScript, null, 2), 'utf-8');
      await runStep(resolvePythonCmd(), ['scripts/04_generate_publish_pack.py', '--dir', epDir], ROOT_DIR, () => {});
      triggerAutoGdriveSync('data');
    }

    res.json({ok: true, postPack, script: updatedScript});
  } catch (err) {
    res.status(400).json({error: err.message});
  }
});

app.post('/api/episodes/:id/bgm', async (req, res) => {
  try {
    const epId = req.params.id;
    const rawName = String(req.query.filename || 'bgm_custom.mp3');
    const ext = path.extname(rawName).toLowerCase() || '.mp3';
    const targetName = `bgm_custom${ext}`;
    const epDir = path.join(OUTPUT_DIR, epId);
    await fs.mkdir(epDir, {recursive: true});
    await fs.writeFile(path.join(epDir, targetName), req.body);

    for (const fileName of ['episode_th.json', 'episode_en.json']) {
      const jsonPath = path.join(epDir, fileName);
      try {
        const epData = JSON.parse(await fs.readFile(jsonPath, 'utf-8'));
        epData.bgm = targetName;
        await fs.writeFile(jsonPath, JSON.stringify(epData, null, 2), 'utf-8');
      } catch {
        // ignore missing lang file
      }
    }
    triggerAutoGdriveSync('data');
    res.json({uploaded: true, bgm: targetName});
  } catch (err) {
    res.status(500).json({error: err.message});
  }
});

app.post('/api/episodes/:id/run', async (req, res) => {
  const epId = req.params.id;
  const {
    languages = ['th', 'en'],
    ratios = ['16x9', '9x16'],
    visualMode = 'hybrid',
    budgetTier = 'free_motion',
    embedSubtitles = true,
  } = req.body;
  const jobId = `job_${Date.now()}`;
  const job = {id: jobId, episodeId: epId, status: 'running', logs: [], error: null};
  jobs.set(jobId, job);

  const appendLog = (chunk) => {
    for (const line of chunk.split(/\r?\n/)) {
      if (line.trim()) job.logs.push(line);
    }
  };

  (async () => {
    const epDir = path.join(OUTPUT_DIR, epId);
    try {
      const aspectArg = ratios.length === 1 && ratios[0] === '9x16' ? '9x16' : '16x9';
      const pyCmd = resolvePythonCmd();
      await runStep(
        pyCmd,
        [
          'scripts/01b_generate_visuals.py',
          '--dir',
          epDir,
          '--mode',
          visualMode,
          '--budget-tier',
          budgetTier,
          '--aspect',
          aspectArg,
        ],
        ROOT_DIR,
        appendLog,
      );

      for (const lang of languages) {
        const epJson = path.join(epDir, `episode_${lang}.json`);
        const audioArgs = ['scripts/02_generate_audio.py', '--episode', epJson, '--lang', lang];
        if (embedSubtitles === false) {
          audioArgs.push('--no-subtitles');
        }
        await runStep(pyCmd, audioArgs, ROOT_DIR, appendLog);
        await runStep(pyCmd, ['scripts/03_mix_audio.py', '--dir', epDir, '--lang', lang], ROOT_DIR, appendLog);
      }

      // Generate publish_pack.md + Cover B props before Remotion cover stills
      await runStep(pyCmd, ['scripts/04_generate_publish_pack.py', '--dir', epDir], ROOT_DIR, appendLog);

      for (const lang of languages) {
        const propsPath = path.join(epDir, `props_${lang}.json`);
        const propsBPath = path.join(epDir, `props_${lang}_cover_b.json`);
        for (const ratio of ['16x9', '9x16']) {
          if (!ratios.includes(ratio)) continue;
          await runStep('npx', ['remotion', 'render', `StoryVideo-${ratio}`, path.join(epDir, `video_${lang}_${ratio}.mp4`), `--props=${propsPath}`], STUDIO_DIR, appendLog);
          await runStep(pyCmd, ['scripts/04b_capture_cover_shot.py', '--dir', epDir, '--lang', lang, '--ratio', ratio], ROOT_DIR, appendLog);
          const coverPropsPath = path.join(epDir, `props_${lang}_cover_${ratio}.json`);
          const activeCoverProps = existsSync(coverPropsPath) ? coverPropsPath : propsPath;
          await runStep('npx', ['remotion', 'still', `Cover-${ratio}`, path.join(epDir, `cover_${lang}_${ratio}.png`), `--props=${activeCoverProps}`], STUDIO_DIR, appendLog);
          const coverPropsBPath = path.join(epDir, `props_${lang}_cover_b_${ratio}.json`);
          const activeCoverBProps = existsSync(coverPropsBPath) ? coverPropsBPath : propsBPath;
          if (existsSync(activeCoverBProps)) {
            await runStep('npx', ['remotion', 'still', `Cover-${ratio}`, path.join(epDir, `cover_${lang}_${ratio}_B.png`), `--props=${activeCoverBProps}`], STUDIO_DIR, appendLog);
          }
        }
      }

      // Refresh publish_pack.md file inventory after renders finish
      await runStep(pyCmd, ['scripts/04_generate_publish_pack.py', '--dir', epDir], ROOT_DIR, appendLog);
      await triggerAutoGdriveSync('data', appendLog);
      job.status = 'completed';
    } catch (err) {
      job.status = 'failed';
      job.error = err.message;
      appendLog(`ERROR: ${err.message}`);
    }
  })();

  res.json({jobId});
});

app.get('/api/jobs/:jobId', (req, res) => {
  const job = jobs.get(req.params.jobId);
  if (!job) return res.status(404).json({error: 'Job not found'});
  res.json(job);
});

const PORT = 3001;
app.listen(PORT, () => {
  console.log(`Story Video Factory API listening on http://localhost:${PORT}`);
});
