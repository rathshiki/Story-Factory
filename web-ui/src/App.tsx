import React, {useEffect, useState} from 'react';
import {
  applyThemePromptsToScript,
  formatThemedVisualPrompt,
  hasFormattedThemePrompt,
} from '../promptFormatter.js';
import {buildGoogleFlowPack} from '../googleFlowPack.js';
import {mergeAndRemoveScene} from '../sceneUtils.js';
import {buildDefaultPostPack, buildYoutubeDescription} from '../postPack.js';

interface CredibilitySource {
  title: string;
  url?: string;
}

interface TopicCredibility {
  score: number;
  verdict: 'verified_true' | 'mostly_true' | 'mixed_unproven' | 'urban_legend_false';
  verdict_label_th: string;
  summary_th: string;
  verified_facts_th: string[];
  myths_or_errors_th: string[];
  storytelling_advice_th: string;
  sources: CredibilitySource[];
}

interface TopicIdea {
  id: string;
  category?: string;
  category_label_th?: string;
  recommended_theme?: string;
  signal_source?: string;
  trend_reason_th?: string;
  seo_keywords?: string[];
  title_th: string;
  title_en: string;
  hook_th: string;
  hook_en: string;
  is_ai_researched?: boolean;
  credibility?: TopicCredibility;
}

interface LiveSignalsData {
  trends?: Array<{region?: string; title: string; traffic?: string; newsTitle?: string; url?: string}>;
  news?: Array<{title: string; source?: string; url?: string}>;
  seoSuggestions?: string[];
  fetchedAt?: string | null;
}

const TOPIC_CATEGORIES = [
  {id: 'all', label: 'ทั้งหมด (All)'},
  {id: 'mystery', label: 'เรื่องลึกลับ'},
  {id: 'history', label: 'ประวัติศาสตร์'},
  {id: 'knowledge', label: 'ความรู้รอบตัว & เทค'},
  {id: 'finance_life', label: 'จิตวิทยา & การเงิน'},
  {id: 'comedy_meme', label: 'เกร็ดฮา & มีม'},
];

interface ThemeConfig {
  theme_id: string;
  name: string;
  description: string;
  palette: Record<string, string>;
  supports_ai_video?: boolean;
  prompt_prefix?: string;
  detailed_style_prompt?: string;
  continuity_rule?: string;
  negative_prompt?: string;
  character_ref_template?: string;
  style_presets?: Record<string, {label_th: string; style_block: string}>;
}

interface BudgetTierConfig {
  id: string;
  name_th: string;
  name_en: string;
  estimated_thb: string;
  description_th: string;
}

interface Scene {
  id: number;
  narration: string;
  visual_prompt: string;
  negative_prompt?: string;
  style_preset?: string;
  scene_type?: string;
  character_pose?: string;
  prop_icon?: string;
  image_src?: string;
  video_src?: string;
  camera_movement?: 'zoom_slow_in' | 'pan_right_tilt' | 'zoom_out_reveal';
  sfx_cue?: string;
  on_screen_keyword?: string;
}

interface TextStyleConfig {
  subtitle_font?: string;
  subtitle_size?: 'sm' | 'md' | 'lg' | 'xl';
  subtitle_color?: string;
  subtitle_active_color?: string;
  subtitle_bg_mode?: 'theme' | 'dark' | 'light' | 'outline' | 'none';
  subtitle_position?: 'bottom' | 'center' | 'top';
  headline_font?: string;
  headline_size?: 'sm' | 'md' | 'lg' | 'xl';
  headline_color?: string;
  headline_bg_color?: string;
}

interface EpisodeScript {
  episode_id: string;
  theme_id?: string;
  title: string;
  bgm?: string;
  text_style?: TextStyleConfig;
  ab_titles?: string[];
  post_title?: string;
  post_caption?: string;
  youtube_description?: string;
  post_hashtags?: string;
  cover: {
    title: string;
    subtitle: string;
    topic_badge: string;
  };
  scenes: Scene[];
}

interface EpisodeSummary {
  id: string;
  title: string;
  theme_id?: string;
  files: string[];
}

const APP_VERSION = 'v2.2.0';
const FONT_CHOICES: Array<{id: string; label: string; css: string}> = [
  {id: 'default', label: 'ตามธีม (Default)', css: '"IBM Plex Sans Thai", "Plus Jakarta Sans", sans-serif'},
  {id: 'kanit', label: 'Kanit (ตัวหนา อิมแพกต์)', css: '"Kanit", sans-serif'},
  {id: 'prompt', label: 'Prompt (โมเดิร์น อ่านง่าย)', css: '"Prompt", sans-serif'},
  {id: 'noto_sans_thai', label: 'Noto Sans Thai (มาตรฐาน YouTube)', css: '"Noto Sans Thai", sans-serif'},
  {id: 'ibm_plex', label: 'IBM Plex Sans Thai (สารคดี)', css: '"IBM Plex Sans Thai", sans-serif'},
  {id: 'chakra_petch', label: 'Chakra Petch (เทค / ไซไฟ)', css: '"Chakra Petch", sans-serif'},
  {id: 'mali', label: 'Mali มะลิ (ลายมือน่ารัก)', css: '"Mali", sans-serif'},
  {id: 'sarabun', label: 'Sarabun (เอกสาร / ประวัติศาสตร์)', css: '"Sarabun", sans-serif'},
  {id: 'courier_prime', label: 'Courier Prime (พิมพ์ดีด / แฟ้มคดี)', css: '"Courier Prime", monospace'},
];
const SIZE_CHOICES: Array<{id: 'sm' | 'md' | 'lg' | 'xl'; label: string; scale: number}> = [
  {id: 'sm', label: 'เล็ก (Small)', scale: 0.85},
  {id: 'md', label: 'กลาง (Medium)', scale: 1},
  {id: 'lg', label: 'ใหญ่ (Large)', scale: 1.18},
  {id: 'xl', label: 'ใหญ่มาก (XL)', scale: 1.35},
];
const SFX_KEYS = ['impact_sub', 'pin_drop', 'paper_rustle', 'camera_flash', 'clock_tick', 'whoosh_dark'];
const CAM_KEYS = ['zoom_slow_in', 'pan_right_tilt', 'zoom_out_reveal'];
const POSE_KEYS = ['idle', 'explain', 'think', 'shocked', 'happy', 'run'];
const PROP_KEYS = ['', 'lightbulb', 'money', 'question', 'chart'];
const NEGATIVE_QUICK_TAGS = [
  {label: '+ No Head', token: 'head, face, hat, round head'},
  {label: '+ Back View', token: 'face, reflection, turning head'},
  {label: '+ No Amulet', token: 'amulet, necklace, chain, pendant'},
  {label: '+ No Blood/Gore', token: 'blood, gore'},
  {label: '+ Anti-Morph Video', token: 'camera shake, fast motion, face change, extra limbs'},
];

export const App: React.FC = () => {
  const [themes, setThemes] = useState<ThemeConfig[]>([]);
  const [selectedThemeId, setSelectedThemeId] = useState<string>('mystery_25d');
  const [budgetTiers, setBudgetTiers] = useState<BudgetTierConfig[]>([]);
  const [selectedBudgetTier, setSelectedBudgetTier] = useState<string>('free_motion');
  const [topics, setTopics] = useState<TopicIdea[]>([]);
  const [selectedTopicCategory, setSelectedTopicCategory] = useState<string>('all');
  const [autoApplyTopicTheme, setAutoApplyTopicTheme] = useState<boolean>(true);
  const [showTopics, setShowTopics] = useState(false);
  const [customTopic, setCustomTopic] = useState('');
  const [episodes, setEpisodes] = useState<EpisodeSummary[]>([]);
  const [activeEpId, setActiveEpId] = useState<string>('');
  const [activeLangTab, setActiveLangTab] = useState<'th' | 'en'>('th');
  const [scriptTh, setScriptTh] = useState<EpisodeScript | null>(null);
  const [scriptEn, setScriptEn] = useState<EpisodeScript | null>(null);
  const [epFiles, setEpFiles] = useState<string[]>([]);
  const [selectedLangs, setSelectedLangs] = useState<'both' | 'th' | 'en'>('both');
  const [selectedRatios, setSelectedRatios] = useState<'both' | '16x9' | '9x16'>('both');
  const [embedSubtitles, setEmbedSubtitles] = useState<boolean>(true);
  const [jobId, setJobId] = useState<string | null>(null);
  const [jobStatus, setJobStatus] = useState<string>('');
  const [jobLogs, setJobLogs] = useState<string[]>([]);
  const [statusMsg, setStatusMsg] = useState<string>('');
  const [uploadingSceneId, setUploadingSceneId] = useState<number | null>(null);
  const [copiedSceneKey, setCopiedSceneKey] = useState<string>('');
  const [creationMode, setCreationMode] = useState<'template' | 'prompt' | 'api'>('template');
  const [sceneCount, setSceneCount] = useState<number>(7);
  const [hasGeminiKey, setHasGeminiKey] = useState<boolean>(false);
  const [maskedGeminiKey, setMaskedGeminiKey] = useState<string>('');
  const [geminiModel, setGeminiModel] = useState<string>('gemini-3.5-flash-lite');
  const [hasFalKey, setHasFalKey] = useState<boolean>(false);
  const [maskedFalKey, setMaskedFalKey] = useState<string>('');
  const [showApiSettings, setShowApiSettings] = useState<boolean>(false);
  const [geminiKeyInput, setGeminiKeyInput] = useState<string>('');
  const [falKeyInput, setFalKeyInput] = useState<string>('');
  const [showKeysPlaintext, setShowKeysPlaintext] = useState<boolean>(false);
  const [isSavingKeys, setIsSavingKeys] = useState<boolean>(false);
  const [generatedPrompt, setGeneratedPrompt] = useState<string>('');
  const [importJsonText, setImportJsonText] = useState<string>('');
  const [isGeneratingScript, setIsGeneratingScript] = useState<boolean>(false);
  const [scriptError, setScriptError] = useState<string>('');
  const [isSyncingGdrive, setIsSyncingGdrive] = useState<boolean>(false);
  const [comfyuiUrl, setComfyuiUrl] = useState<string>('http://127.0.0.1:8188');
  const [comfyuiMode, setComfyuiMode] = useState<'video' | 'image'>('video');
  const [comfyuiCheckpoint, setComfyuiCheckpoint] = useState<string>('');
  const [hasCustomComfyuiWf, setHasCustomComfyuiWf] = useState<boolean>(false);
  const [comfyStatus, setComfyStatus] = useState<{
    online: boolean;
    checkpoints: string[];
    motionModels: string[];
    hasVideoCombine: boolean;
    checked: boolean;
  }>({online: false, checkpoints: [], motionModels: [], hasVideoCombine: false, checked: false});
  const [isCheckingComfy, setIsCheckingComfy] = useState<boolean>(false);
  const [topicResearchQuery, setTopicResearchQuery] = useState<string>('');
  const [isResearchingTopics, setIsResearchingTopics] = useState<boolean>(false);
  const [researchError, setResearchError] = useState<string>('');
  const [researchInfo, setResearchInfo] = useState<string>('');
  const [researchedTopics, setResearchedTopics] = useState<TopicIdea[]>([]);
  const [liveSignalsData, setLiveSignalsData] = useState<LiveSignalsData | null>(null);
  const [isAutoCreatingStory, setIsAutoCreatingStory] = useState<boolean>(false);
  const [generatingFromTopicId, setGeneratingFromTopicId] = useState<string>('');
  const [ttsProvider, setTtsProvider] = useState<'edge' | 'gemini'>('gemini');
  const [geminiTtsModel, setGeminiTtsModel] = useState<string>('gemini-3.8-flash-tts');
  const [geminiTtsVoice, setGeminiTtsVoice] = useState<string>('Charon');
  const [isHumanizing, setIsHumanizing] = useState<boolean>(false);
  const [isUploadingBgm, setIsUploadingBgm] = useState<boolean>(false);
  const [voiceMeta, setVoiceMeta] = useState<
    Record<string, {voiceLabel: string; downloadName: string; isMaster: boolean}>
  >({});
  const [savingVoiceFile, setSavingVoiceFile] = useState<string>('');
  const [isCopyingFlow, setIsCopyingFlow] = useState<boolean>(false);
  const [copiedFlowMode, setCopiedFlowMode] = useState<'' | 'economy' | 'all_video'>('');
  const [lastFlowMode, setLastFlowMode] = useState<'economy' | 'all_video'>('economy');
  const [isBatchUploadingFlow, setIsBatchUploadingFlow] = useState<boolean>(false);
  const [flowQueuePreview, setFlowQueuePreview] = useState<string>('');
  const [postPlatformMode, setPostPlatformMode] = useState<'short' | 'youtube'>('short');
  const [isGeneratingPostCopy, setIsGeneratingPostCopy] = useState<boolean>(false);
  const [copiedPostKey, setCopiedPostKey] = useState<'' | 'title' | 'caption' | 'all'>('');
  const [pendingDeleteScene, setPendingDeleteScene] = useState<{
    index: number;
    sceneId: number;
    narration: string;
    keyword: string;
    neighborId: number;
    isLastScene: boolean;
    moveNarration: boolean;
    moveKeyword: boolean;
  } | null>(null);

  const loadAiConfig = async () => {
    try {
      const res = await fetch('/api/ai-config');
      if (!res.ok) return;
      const data = await res.json();
      setHasGeminiKey(Boolean(data.hasGeminiKey));
      setMaskedGeminiKey(data.maskedGeminiKey || '');
      setHasFalKey(Boolean(data.hasFalKey));
      setMaskedFalKey(data.maskedFalKey || '');
      if (data.defaultModel) setGeminiModel(data.defaultModel);
      if (data.comfyuiUrl) setComfyuiUrl(data.comfyuiUrl);
      if (data.comfyuiMode === 'image' || data.comfyuiMode === 'video') setComfyuiMode(data.comfyuiMode);
      if (typeof data.comfyuiCheckpoint === 'string') setComfyuiCheckpoint(data.comfyuiCheckpoint);
      setHasCustomComfyuiWf(Boolean(data.hasCustomComfyuiWorkflow));
      if (data.ttsProvider === 'gemini' || data.ttsProvider === 'edge') setTtsProvider(data.ttsProvider);
      if (data.geminiTtsModel) setGeminiTtsModel(data.geminiTtsModel);
      if (data.geminiTtsVoice) setGeminiTtsVoice(data.geminiTtsVoice);
    } catch {
      // ignore
    }
  };

  const handleCheckComfyui = async (urlOverride?: string) => {
    setIsCheckingComfy(true);
    try {
      const targetUrl = (urlOverride ?? comfyuiUrl).trim() || 'http://127.0.0.1:8188';
      const res = await fetch(`/api/comfyui/status?url=${encodeURIComponent(targetUrl)}`);
      if (!res.ok) return;
      const data = await res.json();
      setComfyStatus({
        online: Boolean(data.online),
        checkpoints: data.checkpoints || [],
        motionModels: data.motionModels || [],
        hasVideoCombine: Boolean(data.hasVideoCombine),
        checked: true,
      });
      setHasCustomComfyuiWf(Boolean(data.hasCustomWorkflow));
      if (data.online) {
        setStatusMsg(
          `Pinokio > ComfyUI Online! (${data.checkpoints?.length || 0} checkpoints${data.hasVideoCombine ? ' • Video nodes ready' : ''})`,
        );
      } else {
        setStatusMsg(`ComfyUI offline at ${targetUrl} — Please Start ComfyUI inside Pinokio.`);
      }
    } finally {
      setIsCheckingComfy(false);
    }
  };

  const handleUploadComfyWorkflow = async (file: File) => {
    try {
      const raw = await file.text();
      const res = await fetch('/api/comfyui/workflow', {
        method: 'POST',
        headers: {'Content-Type': 'application/json'},
        body: JSON.stringify({workflowJson: raw}),
      });
      const data = await res.json();
      if (res.ok && data.saved) {
        setHasCustomComfyuiWf(true);
        setStatusMsg(`Saved ComfyUI API Workflow (${data.nodeCount} nodes) for automatic generation!`);
      } else {
        setStatusMsg(`Invalid ComfyUI workflow JSON: ${data.error}`);
      }
    } catch (err) {
      setStatusMsg(`Failed to load workflow file: ${(err as Error).message}`);
    }
  };

  const handleClearComfyWorkflow = async () => {
    const res = await fetch('/api/comfyui/workflow', {method: 'DELETE'});
    if (res.ok) {
      setHasCustomComfyuiWf(false);
      setStatusMsg('Cleared custom ComfyUI workflow (using built-in auto workflow).');
    }
  };

  const handleSaveApiKeys = async (opts?: {clearGeminiKey?: boolean; clearFalKey?: boolean}) => {
    setIsSavingKeys(true);
    try {
      const res = await fetch('/api/ai-config', {
        method: 'POST',
        headers: {'Content-Type': 'application/json'},
        body: JSON.stringify({
          geminiApiKey: geminiKeyInput.trim() || undefined,
          falKey: falKeyInput.trim() || undefined,
          geminiModel,
          comfyuiUrl: comfyuiUrl.trim() || 'http://127.0.0.1:8188',
          comfyuiMode,
          comfyuiCheckpoint: comfyuiCheckpoint.trim(),
          ttsProvider,
          geminiTtsModel,
          geminiTtsVoice,
          clearGeminiKey: opts?.clearGeminiKey,
          clearFalKey: opts?.clearFalKey,
        }),
      });
      const data = await res.json();
      if (res.ok && data.saved) {
        setHasGeminiKey(Boolean(data.hasGeminiKey));
        setMaskedGeminiKey(data.maskedGeminiKey || '');
        setHasFalKey(Boolean(data.hasFalKey));
        setMaskedFalKey(data.maskedFalKey || '');
        if (data.defaultModel) setGeminiModel(data.defaultModel);
        if (data.comfyuiUrl) setComfyuiUrl(data.comfyuiUrl);
        setGeminiKeyInput('');
        setFalKeyInput('');
        setStatusMsg('API keys & ComfyUI settings saved in .env');
      } else {
        setStatusMsg(`Failed to save API keys: ${data.error || 'error'}`);
      }
    } finally {
      setIsSavingKeys(false);
    }
  };

  const loadThemes = async () => {
    const res = await fetch('/api/themes');
    const data = await res.json();
    setThemes(data.themes || []);
  };

  const loadBudgetTiers = async () => {
    try {
      const res = await fetch('/api/budget-tiers');
      if (!res.ok) return;
      const data = await res.json();
      setBudgetTiers(data.tiers || []);
    } catch {
      // ignore
    }
  };

  const loadEpisodes = async () => {
    const res = await fetch('/api/episodes');
    const data = await res.json();
    setEpisodes(data.episodes || []);
    if (!activeEpId && data.episodes?.length > 0) {
      setActiveEpId(data.episodes[0].id);
    }
  };

  const hydrateLegacyPrompts = <T extends EpisodeScript | null>(script: T, fallbackTheme: string): T => {
    if (!script || themes.length === 0) return script;
    if (!script.scenes.some((sc) => !hasFormattedThemePrompt(sc.visual_prompt))) return script;
    return applyThemePromptsToScript(script, themes, script.theme_id || fallbackTheme) as T;
  };

  const loadEpisodeDetail = async (id: string) => {
    if (!id) return;
    const res = await fetch(`/api/episodes/${id}`);
    if (!res.ok) return;
    const data = await res.json();
    const detectedTheme = data.th?.theme_id || data.en?.theme_id || 'mystery_25d';
    setScriptTh(hydrateLegacyPrompts(data.th, detectedTheme));
    setScriptEn(hydrateLegacyPrompts(data.en, detectedTheme));
    setEpFiles(data.files || []);
    setVoiceMeta(data.voiceMeta || {});
    setFlowQueuePreview('');
    setSelectedThemeId(detectedTheme);
  };

  useEffect(() => {
    loadThemes();
    loadBudgetTiers();
    loadEpisodes();
    loadAiConfig();
  }, []);

  useEffect(() => {
    if (themes.length === 0) return;
    setScriptTh((prev) => hydrateLegacyPrompts(prev, selectedThemeId));
    setScriptEn((prev) => hydrateLegacyPrompts(prev, selectedThemeId));
  }, [themes, activeEpId]);

  useEffect(() => {
    if (activeEpId) loadEpisodeDetail(activeEpId);
  }, [activeEpId]);

  useEffect(() => {
    if (!jobId) return;
    const timer = setInterval(async () => {
      const res = await fetch(`/api/jobs/${jobId}`);
      if (!res.ok) return;
      const job = await res.json();
      setJobStatus(job.status);
      setJobLogs(job.logs || []);
      if (job.status === 'completed' || job.status === 'failed') {
        clearInterval(timer);
        loadEpisodeDetail(activeEpId);
        loadEpisodes();
      }
    }, 1500);
    return () => clearInterval(timer);
  }, [jobId, activeEpId]);

  const handleThemeChange = (nextTheme: string) => {
    setSelectedThemeId(nextTheme);
    if (scriptTh) setScriptTh(applyThemePromptsToScript(scriptTh, themes, nextTheme));
    if (scriptEn) setScriptEn(applyThemePromptsToScript(scriptEn, themes, nextTheme));
    setStatusMsg(`Theme switched to ${nextTheme} — Visual / AI Video Prompts updated (click Save or Run Pipeline to apply)`);
  };

  const handleCopyScenePrompt = async (sceneId: number, text: string) => {
    if (!text) return;
    await navigator.clipboard.writeText(text);
    const key = `${activeLangTab}_${sceneId}`;
    setCopiedSceneKey(key);
    setStatusMsg(`Copied Scene ${sceneId} prompt (ready for Gemini)!`);
    setTimeout(() => {
      setCopiedSceneKey((cur) => (cur === key ? '' : cur));
    }, 1800);
  };

  const handleFindTopics = async (category = selectedTopicCategory) => {
    const res = await fetch(`/api/topics?category=${encodeURIComponent(category)}`);
    const data = await res.json();
    setTopics(data.topics || []);
    setShowTopics(true);
  };

  const formatFactCheckContext = (t: TopicIdea): string => {
    if (!t.credibility) return '';
    const c = t.credibility;
    const parts = [
      `Credibility Score: ${c.score}/100 (${c.verdict_label_th})`,
      c.summary_th ? `Summary: ${c.summary_th}` : '',
      c.verified_facts_th?.length ? `Verified Facts: ${c.verified_facts_th.join(' | ')}` : '',
      c.myths_or_errors_th?.length ? `Myths/Inaccuracies to Correct or Clarify: ${c.myths_or_errors_th.join(' | ')}` : '',
      c.storytelling_advice_th ? `Narrative Advice: ${c.storytelling_advice_th}` : '',
    ];
    return parts.filter(Boolean).join('\n');
  };

  const handleResearchTopicsWithGemini = async () => {
    setResearchError('');
    setResearchInfo('');
    if (!hasGeminiKey) {
      setShowApiSettings(true);
      setResearchError('กรุณาใส่และบันทึก GEMINI_API_KEY ในเมนู API Keys ด้านบนก่อนครับ');
      return;
    }
    setIsResearchingTopics(true);
    try {
      const res = await fetch('/api/topics/research', {
        method: 'POST',
        headers: {'Content-Type': 'application/json'},
        body: JSON.stringify({
          category: selectedTopicCategory,
          query: topicResearchQuery.trim(),
          count: 4,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setResearchError(data.error || 'Gemini topic research failed');
        return;
      }
      setResearchedTopics(data.topics || []);
      setLiveSignalsData(data.liveSignals || null);
      const sig = data.signalSummary;
      setResearchInfo(
        sig && sig.total > 0
          ? `สแกน Google Trends (${sig.trendsCount}) • Google News (${sig.newsCount}) • YouTube SEO (${sig.seoCount}) + วิเคราะห์โดย ${data.model}`
          : data.grounded
            ? `ค้นคว้าด้วย Google Search Grounding (${data.model}) สำเร็จ — พบ ${data.topics?.length || 0} เรื่อง`
            : `วิเคราะห์ด้วย ${data.model} สำเร็จ — พบ ${data.topics?.length || 0} เรื่องพร้อมผลตรวจความน่าเชื่อถือ`,
      );
      setStatusMsg(`Gemini researched ${data.topics?.length || 0} trending & fact-checked story topics.`);
    } catch (err) {
      setResearchError((err as Error).message);
    } finally {
      setIsResearchingTopics(false);
    }
  };

  const handleAutoCreateStoryFromTrends = async () => {
    setResearchError('');
    setResearchInfo('');
    if (!hasGeminiKey) {
      setShowApiSettings(true);
      const msg = 'กรุณาใส่และบันทึก GEMINI_API_KEY ในเมนู API Keys ด้านบนก่อนครับ';
      setResearchError(msg);
      setStatusMsg(msg);
      return;
    }
    setIsAutoCreatingStory(true);
    setStatusMsg('Gemini กำลังสแกน Google Trends + ข่าววันนี้ + YouTube SEO แล้วเลือกเรื่องน่าสนใจสร้างสคริปต์ให้อัตโนมัติ...');
    try {
      const res = await fetch('/api/topics/auto-story', {
        method: 'POST',
        headers: {'Content-Type': 'application/json'},
        body: JSON.stringify({
          category: selectedTopicCategory,
          query: topicResearchQuery.trim(),
          sceneCount,
          selectedThemeId,
          autoSwitchTheme: autoApplyTopicTheme,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        const errMsg = data.error || 'Auto story discovery failed';
        setResearchError(errMsg);
        setStatusMsg(`Auto Story ล้มเหลว: ${errMsg}`);
        return;
      }
      setLiveSignalsData(data.liveSignals || null);
      if (data.chosenTopic) {
        setResearchedTopics([data.chosenTopic]);
      }
      await loadEpisodes();
      setActiveEpId(data.id);
      if (data.usedThemeId) setSelectedThemeId(data.usedThemeId);
      setShowTopics(false);
      const scoreText = data.chosenTopic?.credibility?.score != null ? ` • ความน่าเชื่อถือ ${data.chosenTopic.credibility.score}%` : '';
      setStatusMsg(
        `Gemini Auto-Story สร้างตอน ${data.id} สำเร็จ: "${data.chosenTopic?.title_th || data.id}" (${data.usedThemeId}${scoreText})`,
      );
    } catch (err) {
      const errMsg = (err as Error).message;
      setResearchError(errMsg);
      setStatusMsg(`Auto Story Error: ${errMsg}`);
    } finally {
      setIsAutoCreatingStory(false);
    }
  };

  const handleUseResearchedTopic = async (t: TopicIdea, mode: 'api' | 'prompt') => {
    const themeToUse =
      autoApplyTopicTheme && t.recommended_theme ? t.recommended_theme : selectedThemeId;
    const topicTitle = `${t.title_th} (${t.title_en})`;
    const factCheckContext = formatFactCheckContext(t);

    if (mode === 'prompt') {
      setCustomTopic(topicTitle);
      setSelectedThemeId(themeToUse);
      setCreationMode('prompt');
      const res = await fetch('/api/episodes/generate-script', {
        method: 'POST',
        headers: {'Content-Type': 'application/json'},
        body: JSON.stringify({
          topic: topicTitle,
          themeId: themeToUse,
          sceneCount,
          mode: 'prompt',
          factCheckContext,
        }),
      });
      const data = await res.json();
      if (res.ok && data.prompt) {
        setGeneratedPrompt(data.prompt);
        setShowTopics(false);
        setStatusMsg(`Built fact-checked Copy Prompt for "${t.title_th}" (${themeToUse})`);
      } else {
        setResearchError(data.error || 'Failed to build prompt');
      }
      return;
    }

    setGeneratingFromTopicId(t.id);
    setResearchError('');
    try {
      const res = await fetch('/api/episodes/generate-script', {
        method: 'POST',
        headers: {'Content-Type': 'application/json'},
        body: JSON.stringify({
          topic: topicTitle,
          themeId: themeToUse,
          sceneCount,
          mode: 'api',
          factCheckContext,
          sources: t.credibility?.sources || [],
          factCheck: t.credibility || null,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setResearchError(data.error || 'Gemini script generation failed');
        return;
      }
      await loadEpisodes();
      setActiveEpId(data.id);
      setSelectedThemeId(themeToUse);
      setShowTopics(false);
      setStatusMsg(`AI wrote fact-checked script ${data.id} (${data.th?.scenes?.length || 0} scenes • ${themeToUse})`);
    } finally {
      setGeneratingFromTopicId('');
    }
  };

  const handleCreateEpisode = async (
    topicTh: string,
    topicEn: string,
    topicId?: string,
    recommendedTheme?: string,
  ) => {
    const themeToUse =
      autoApplyTopicTheme && recommendedTheme ? recommendedTheme : selectedThemeId;
    const res = await fetch('/api/episodes', {
      method: 'POST',
      headers: {'Content-Type': 'application/json'},
      body: JSON.stringify({topicId, topicTh, topicEn, themeId: themeToUse}),
    });
    const data = await res.json();
    await loadEpisodes();
    setActiveEpId(data.id);
    setSelectedThemeId(themeToUse);
    setShowTopics(false);
    setStatusMsg(`Created ${data.id} (${data.th?.scenes?.length || 0} scenes • ${themeToUse})`);
  };

  const handleBuildPrompt = async () => {
    setScriptError('');
    if (!customTopic.trim()) {
      setScriptError('Please enter a topic first.');
      return;
    }
    const res = await fetch('/api/episodes/generate-script', {
      method: 'POST',
      headers: {'Content-Type': 'application/json'},
      body: JSON.stringify({
        topic: customTopic.trim(),
        themeId: selectedThemeId,
        sceneCount,
        mode: 'prompt',
      }),
    });
    const data = await res.json();
    if (!res.ok) {
      setScriptError(data.error || 'Failed to build prompt');
      return;
    }
    setGeneratedPrompt(data.prompt || '');
    setStatusMsg('Prompt ready! Copy & paste into ChatGPT / Gemini web.');
  };

  const handleCopyPrompt = async () => {
    if (!generatedPrompt) return;
    await navigator.clipboard.writeText(generatedPrompt);
    setStatusMsg('Prompt copied to clipboard!');
  };

  const handleImportJson = async () => {
    setScriptError('');
    if (!importJsonText.trim()) {
      setScriptError('Paste the JSON output from ChatGPT / Gemini first.');
      return;
    }
    setIsGeneratingScript(true);
    try {
      const res = await fetch('/api/episodes/import-json', {
        method: 'POST',
        headers: {'Content-Type': 'application/json'},
        body: JSON.stringify({
          themeId: selectedThemeId,
          rawJson: importJsonText,
          fallbackTitle: customTopic.trim() || 'Imported Story',
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setScriptError(data.error || 'Failed to import JSON');
        return;
      }
      await loadEpisodes();
      setActiveEpId(data.id);
      setImportJsonText('');
      setStatusMsg(`Imported ${data.id} (${data.th?.scenes?.length || 0} scenes)!`);
    } finally {
      setIsGeneratingScript(false);
    }
  };

  const handleGenerateViaApi = async () => {
    setScriptError('');
    if (!customTopic.trim()) {
      setScriptError('Please enter a topic first.');
      return;
    }
    setIsGeneratingScript(true);
    try {
      const res = await fetch('/api/episodes/generate-script', {
        method: 'POST',
        headers: {'Content-Type': 'application/json'},
        body: JSON.stringify({
          topic: customTopic.trim(),
          themeId: selectedThemeId,
          sceneCount,
          mode: 'api',
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setScriptError(data.error || 'API generation failed');
        return;
      }
      await loadEpisodes();
      setActiveEpId(data.id);
      setStatusMsg(`AI generated ${data.id} (${data.th?.scenes?.length || 0} scenes via ${geminiModel})`);
    } finally {
      setIsGeneratingScript(false);
    }
  };

  const handleSaveScripts = async () => {
    if (!activeEpId) return;
    const nextTh = scriptTh ? {...scriptTh, theme_id: selectedThemeId} : null;
    const nextEn = scriptEn ? {...scriptEn, theme_id: selectedThemeId} : null;
    await fetch(`/api/episodes/${activeEpId}/scripts`, {
      method: 'POST',
      headers: {'Content-Type': 'application/json'},
      body: JSON.stringify({th: nextTh, en: nextEn}),
    });
    setStatusMsg('Scripts & theme saved.');
  };

  const handleHumanizeScript = async () => {
    if (!activeEpId || !currentScript) return;
    if (!hasGeminiKey) {
      setShowApiSettings(true);
      setStatusMsg('Please set GEMINI_API_KEY first to use AI Humanizer.');
      return;
    }
    setIsHumanizing(true);
    try {
      const res = await fetch(`/api/episodes/${activeEpId}/humanize`, {
        method: 'POST',
        headers: {'Content-Type': 'application/json'},
        body: JSON.stringify({lang: activeLangTab, script: currentScript}),
      });
      const data = await res.json();
      if (res.ok && data.ok && data.script) {
        setCurrentScript(data.script);
        setStatusMsg(`Humanized ${activeLangTab.toUpperCase()} script! Review and click Save Script Changes.`);
      } else {
        setStatusMsg(`Humanizer failed: ${data.error || 'error'}`);
      }
    } finally {
      setIsHumanizing(false);
    }
  };

  const handleBgmUpload = async (file: File) => {
    if (!activeEpId) return;
    setIsUploadingBgm(true);
    try {
      const buf = await file.arrayBuffer();
      const res = await fetch(
        `/api/episodes/${activeEpId}/bgm?filename=${encodeURIComponent(file.name)}`,
        {
          method: 'POST',
          headers: {'Content-Type': file.type || 'application/octet-stream'},
          body: buf,
        },
      );
      const data = await res.json();
      if (res.ok && data.uploaded) {
        if (scriptTh) setScriptTh({...scriptTh, bgm: data.bgm});
        if (scriptEn) setScriptEn({...scriptEn, bgm: data.bgm});
        setStatusMsg(`Uploaded custom BGM (${data.bgm}) for ${activeEpId}`);
      } else {
        setStatusMsg(`BGM upload failed: ${data.error || 'error'}`);
      }
    } finally {
      setIsUploadingBgm(false);
    }
  };

  const handleSaveVoiceToLibrary = async (fileName: string) => {
    if (!activeEpId) return;
    setSavingVoiceFile(fileName);
    try {
      const res = await fetch(`/api/episodes/${activeEpId}/save-voice`, {
        method: 'POST',
        headers: {'Content-Type': 'application/json'},
        body: JSON.stringify({filename: fileName}),
      });
      const data = await res.json();
      if (res.ok && data.saved) {
        setStatusMsg(`เซฟเสียงพากย์เก็บเข้าคลังแล้ว: ${data.savedRelPath}`);
      } else {
        setStatusMsg(`เซฟเสียงไม่สำเร็จ: ${data.error || 'error'}`);
      }
    } finally {
      setSavingVoiceFile('');
    }
  };

  const handleGenerateVisualPrompts = async () => {
    if (!activeEpId) return;
    await handleSaveScripts();
    const res = await fetch(`/api/episodes/${activeEpId}/generate-visuals`, {
      method: 'POST',
      headers: {'Content-Type': 'application/json'},
      body: JSON.stringify({
        mode: selectedBudgetTier === 'free_motion' || selectedBudgetTier === 'google_flow' ? 'hybrid' : 'auto',
        budgetTier: selectedBudgetTier,
        aspect: selectedRatios === '9x16' ? '9x16' : '16x9',
      }),
    });
    const data = await res.json();
    if (data.ok) {
      setStatusMsg('Generated visual_prompts.md, Google Flow queue & synced drop-in assets.');
      loadEpisodeDetail(activeEpId);
    } else {
      setStatusMsg(`Visual sync error: ${data.error}`);
    }
  };

  const resolveGoogleFlowPack = async (flowMode: 'economy' | 'all_video' = 'economy') => {
    if (!activeEpId) return null;
    const aspect = selectedRatios === '9x16' ? '9x16' : '16x9';
    try {
      const res = await fetch(`/api/episodes/${activeEpId}/google-flow-pack?aspect=${aspect}&mode=${flowMode}`);
      const ctype = res.headers.get('content-type') || '';
      if (res.ok && ctype.includes('application/json')) {
        const data = await res.json();
        if (data?.ok && data?.queueText) {
          return data;
        }
      }
    } catch {
      // Fallback to client-side generation if backend hasn't been restarted yet
    }
    const primary = scriptTh || scriptEn;
    if (!primary) return null;
    return buildGoogleFlowPack({
      epId: activeEpId,
      primaryEp: {...primary, theme_id: selectedThemeId || primary.theme_id},
      enEp: scriptEn,
      themesList: themes,
      aspect,
      flowMode,
    });
  };

  const copyTextSafe = async (text: string) => {
    try {
      if (navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(text);
        return true;
      }
    } catch {
      // Fall back to hidden textarea selection
    }
    const ta = document.createElement('textarea');
    ta.value = text;
    ta.style.position = 'fixed';
    ta.style.left = '-9999px';
    document.body.appendChild(ta);
    ta.focus();
    ta.select();
    let ok = false;
    try {
      ok = document.execCommand('copy');
    } finally {
      document.body.removeChild(ta);
    }
    return ok;
  };

  const handleCopyGoogleFlowQueue = async (flowMode: 'economy' | 'all_video' = 'economy') => {
    if (!activeEpId) return;
    setIsCopyingFlow(true);
    setCopiedFlowMode('');
    setLastFlowMode(flowMode);
    try {
      await handleSaveScripts().catch(() => {});
      const data = await resolveGoogleFlowPack(flowMode);
      if (!data || !data.queueText) {
        setStatusMsg('ไม่พบฉากในตอนนี้ กรุณาเลือกหรือสร้างตอนก่อนครับ');
        return;
      }
      setFlowQueuePreview(data.queueText);
      const copied = await copyTextSafe(data.queueText);
      if (copied) setCopiedFlowMode(flowMode);
      if (flowMode === 'economy') {
        setStatusMsg(
          copied
            ? `คัดลอก Prompt แบบประหยัดแล้ว: เจนวิดีโอ ${data.videoCount} ช็อต + ภาพนิ่ง ${data.imageCount} ภาพ (ประหยัด ~${data.savingsPct}%)`
            : `สร้าง Prompt แบบประหยัดแล้ว (วิดีโอ ${data.videoCount} + ภาพ ${data.imageCount}) ดูในกล่องด้านซ้าย`,
        );
      } else {
        setStatusMsg(
          copied
            ? `คัดลอกคิว Prompt วิดีโอครบทั้ง ${data.totalScenes} ฉาก (${data.aspect}) แล้ว — กดเปิด flow.google.com ได้เลย!`
            : 'สร้างคิว Prompt วิดีโอครบทุกฉากแล้ว ดูในกล่องด้านซ้าย',
        );
      }
      setTimeout(() => setCopiedFlowMode(''), 3000);
    } catch (err) {
      setStatusMsg(`Copy Google Flow error: ${(err as Error).message}`);
    } finally {
      setIsCopyingFlow(false);
    }
  };

  const handleDownloadGoogleFlowQueue = async (flowMode: 'economy' | 'all_video' = lastFlowMode) => {
    if (!activeEpId) return;
    try {
      const data = await resolveGoogleFlowPack(flowMode);
      if (!data || !data.queueText) {
        setStatusMsg('ไม่พบฉากในตอนนี้ กรุณาเลือกหรือสร้างตอนก่อนครับ');
        return;
      }
      setFlowQueuePreview(data.queueText);
      const blob = new Blob([data.queueText], {type: 'text/plain;charset=utf-8'});
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download =
        flowMode === 'economy'
          ? `${activeEpId}_google_flow_economy.txt`
          : `${activeEpId}_google_flow_queue.txt`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
      setStatusMsg(`ดาวน์โหลดไฟล์คิว ${activeEpId}_google_flow_queue.txt (${data.totalScenes} ฉาก) แล้ว`);
    } catch (err) {
      setStatusMsg(`Download queue error: ${(err as Error).message}`);
    }
  };

  const handleBatchFlowUpload = async (files: FileList) => {
    if (!activeEpId || !currentScript || files.length === 0) return;
    setIsBatchUploadingFlow(true);
    try {
      const sorted = Array.from(files).sort((a, b) =>
        a.name.localeCompare(b.name, undefined, {numeric: true, sensitivity: 'base'}),
      );
      const scenesList = currentScript.scenes;
      const usedSceneIds = new Set<number>();
      let uploadedCount = 0;

      for (const file of sorted) {
        let targetId: number | null = null;
        // Match explicit scene number in filename such as scene_03.mp4, shot3.mp4, 03.mp4
        const numMatch = file.name.match(/(?:scene|shot|s|clip)?[_\-\s]?0*(\d{1,2})\b/i);
        if (numMatch) {
          const parsedId = Number(numMatch[1]);
          const found = scenesList.find((sc) => Number(sc.id) === parsedId);
          if (found && !usedSceneIds.has(found.id)) {
            targetId = found.id;
          }
        }
        if (targetId === null) {
          const nextUnassigned = scenesList.find((sc) => !usedSceneIds.has(sc.id));
          if (nextUnassigned) targetId = nextUnassigned.id;
        }
        if (targetId === null) break;

        usedSceneIds.add(targetId);
        const buf = await file.arrayBuffer();
        const res = await fetch(
          `/api/episodes/${activeEpId}/scenes/${targetId}/upload?filename=${encodeURIComponent(file.name)}`,
          {
            method: 'POST',
            headers: {'Content-Type': file.type || 'application/octet-stream'},
            body: buf,
          },
        );
        if (res.ok) uploadedCount += 1;
      }

      await loadEpisodeDetail(activeEpId);
      setStatusMsg(`นำเข้าไฟล์จาก Google Flow สำเร็จ ${uploadedCount}/${sorted.length} ฉาก — กด Run Full Pipeline เพื่อตัดต่อรวมเสียงได้เลย!`);
    } finally {
      setIsBatchUploadingFlow(false);
    }
  };

  const handleSceneUpload = async (sceneId: number, file: File) => {
    if (!activeEpId) return;
    setUploadingSceneId(sceneId);
    try {
      const buf = await file.arrayBuffer();
      const res = await fetch(
        `/api/episodes/${activeEpId}/scenes/${sceneId}/upload?filename=${encodeURIComponent(file.name)}`,
        {
          method: 'POST',
          headers: {'Content-Type': file.type || 'application/octet-stream'},
          body: buf,
        },
      );
      const data = await res.json();
      if (data.uploaded) {
        setStatusMsg(`Scene ${sceneId} replaced with ${file.name}`);
        await loadEpisodeDetail(activeEpId);
      } else {
        setStatusMsg(`Upload failed: ${data.error}`);
      }
    } finally {
      setUploadingSceneId(null);
    }
  };

  const handleSyncGdrive = async () => {
    setIsSyncingGdrive(true);
    setStatusMsg('Syncing data with Google Drive...');
    try {
      const res = await fetch('/api/sync-gdrive', {
        method: 'POST',
        headers: {'Content-Type': 'application/json'},
        body: JSON.stringify({direction: 'both', scope: 'all'}),
      });
      const data = await res.json();
      if (res.ok && data.ok) {
        setStatusMsg(data.summary || 'Google Drive sync complete.');
        await loadThemes();
        await loadEpisodes();
        if (activeEpId) await loadEpisodeDetail(activeEpId);
      } else {
        setStatusMsg(`Google Drive sync failed: ${data.error || 'Check K:\\My Drive\\Story-video-factory'}`);
      }
    } finally {
      setIsSyncingGdrive(false);
    }
  };

  const handleRunPipeline = async () => {
    if (!activeEpId) return;
    await handleSaveScripts();
    const languages = selectedLangs === 'both' ? ['th', 'en'] : [selectedLangs];
    const ratios = selectedRatios === 'both' ? ['16x9', '9x16'] : [selectedRatios];
    const res = await fetch(`/api/episodes/${activeEpId}/run`, {
      method: 'POST',
      headers: {'Content-Type': 'application/json'},
      body: JSON.stringify({
        languages,
        ratios,
        visualMode: selectedBudgetTier === 'free_motion' || selectedBudgetTier === 'google_flow' ? 'hybrid' : 'auto',
        budgetTier: selectedBudgetTier,
        embedSubtitles,
      }),
    });
    const data = await res.json();
    setJobId(data.jobId);
    setJobStatus('running');
    setJobLogs(['Pipeline triggered...']);
  };

  const currentScript = activeLangTab === 'th' ? scriptTh : scriptEn;
  const setCurrentScript = activeLangTab === 'th' ? setScriptTh : setScriptEn;
  const updateTextStyle = (patch: Partial<TextStyleConfig>) => {
    if (!currentScript) return;
    setCurrentScript({
      ...currentScript,
      text_style: {...(currentScript.text_style || {}), ...patch},
    });
  };
  const syncTextStyleBothLangs = () => {
    const styleCopy = currentScript?.text_style ? {...currentScript.text_style} : {};
    if (scriptTh) setScriptTh({...scriptTh, text_style: {...styleCopy}});
    if (scriptEn) setScriptEn({...scriptEn, text_style: {...styleCopy}});
    setStatusMsg('คัดลอกสไตล์ฟอนต์และสีข้อความไปทั้งภาษาไทยและอังกฤษแล้ว (อย่าลืมกด Save Script)');
  };
  const effectivePostPack = currentScript ? buildDefaultPostPack(currentScript, activeLangTab) : null;
  const activeYoutubeDesc =
    currentScript && effectivePostPack
      ? String(currentScript.youtube_description || '').trim() ||
        buildYoutubeDescription(currentScript, activeLangTab, effectivePostPack.post_hashtags)
      : '';

  const handlePostCopyAction = async (mode: 'free' | 'gemini' | 'save') => {
    if (!activeEpId || !currentScript) return;
    if (mode === 'gemini' && !hasGeminiKey) {
      setShowApiSettings(true);
      setStatusMsg('กรุณาใส่ GEMINI_API_KEY ก่อนใช้โหมด Gemini คิด Title & Caption (หรือกด "สร้างใหม่ฟรี 0฿")');
      return;
    }
    setIsGeneratingPostCopy(true);
    try {
      const res = await fetch(`/api/episodes/${activeEpId}/generate-post-copy`, {
        method: 'POST',
        headers: {'Content-Type': 'application/json'},
        body: JSON.stringify({lang: activeLangTab, mode, script: currentScript}),
      });
      const data = await res.json();
      if (!res.ok || !data.ok) {
        setStatusMsg(`สร้าง Title & Caption ไม่สำเร็จ: ${data.error || 'unknown error'}`);
        return;
      }
      setCurrentScript(data.script);
      await loadEpisodeDetail(activeEpId);
      setStatusMsg(
        mode === 'save'
          ? 'บันทึก Title & Caption และอัปเดต publish_pack.md แล้ว!'
          : mode === 'gemini'
            ? `ให้ Gemini คิด Title & Caption (${activeLangTab.toUpperCase()}) เสร็จแล้ว!`
            : `สร้าง Title & Caption ฟรี (0฿) สำหรับโพสต์คลิปเรียบร้อย!`,
      );
    } catch (err) {
      setStatusMsg(`Error: ${(err as Error).message}`);
    } finally {
      setIsGeneratingPostCopy(false);
    }
  };

  const handleCopyPostText = async (kind: 'title' | 'caption' | 'all') => {
    if (!effectivePostPack) return;
    const titleText = effectivePostPack.post_title;
    const bodyText = postPlatformMode === 'youtube' ? activeYoutubeDesc : effectivePostPack.post_caption;
    const tagsText = effectivePostPack.post_hashtags;
    const captionWithTags =
      postPlatformMode === 'youtube'
        ? bodyText
        : [bodyText, tagsText].filter(Boolean).join('\n\n');
    const payload =
      kind === 'title'
        ? titleText
        : kind === 'caption'
          ? captionWithTags
          : `${titleText}\n\n${captionWithTags}`;
    const ok = await copyTextSafe(payload);
    if (ok) {
      setCopiedPostKey(kind);
      setStatusMsg(
        kind === 'title'
          ? 'คัดลอก Title สำหรับโพสต์แล้ว!'
          : kind === 'caption'
            ? 'คัดลอก Caption + Hashtags แล้ว!'
            : 'คัดลอก Title + Caption + Hashtags ทั้งหมดแล้ว!',
      );
      setTimeout(() => setCopiedPostKey((cur) => (cur === kind ? '' : cur)), 2500);
    }
  };

  const updateScene = (index: number, patch: Partial<Scene>) => {
    if (!currentScript) return;
    const nextScenes = currentScript.scenes.map((sc, i) => (i === index ? {...sc, ...patch} : sc));
    setCurrentScript({...currentScript, scenes: nextScenes});
  };

  const appendNegativeTag = (index: number, tagsCsv: string) => {
    if (!currentScript) return;
    const cur = String(currentScript.scenes[index]?.negative_prompt || '')
      .split(',')
      .map((t) => t.trim())
      .filter(Boolean);
    const seen = new Set(cur.map((t) => t.toLowerCase()));
    for (const tok of tagsCsv.split(',').map((t) => t.trim()).filter(Boolean)) {
      if (!seen.has(tok.toLowerCase())) {
        cur.push(tok);
        seen.add(tok.toLowerCase());
      }
    }
    updateScene(index, {negative_prompt: cur.join(', ')});
  };

  const addScene = () => {
    if (!currentScript) return;
    const nextId =
      currentScript.scenes.reduce((maxId, sc) => Math.max(maxId, Number(sc.id) || 0), 0) + 1;
    const totalAfterAdd = currentScript.scenes.length + 1;
    const themeObj = themes.find((t) => t.theme_id === selectedThemeId);
    const newScene: Scene = {
      id: nextId,
      narration: activeLangTab === 'th' ? 'พิมพ์บทพากย์สำหรับฉากนี้...' : 'Enter narration for this scene...',
      visual_prompt: formatThemedVisualPrompt({
        rawPrompt: 'Atmospheric scene visual matching the narration.',
        theme: themeObj,
        themeId: selectedThemeId,
        sceneId: nextId,
        sceneIndex: currentScript.scenes.length,
        totalScenes: totalAfterAdd,
      }),
      character_pose: 'explain',
      camera_movement: 'zoom_slow_in',
      sfx_cue: 'pin_drop',
      on_screen_keyword: activeLangTab === 'th' ? `ฉากที่ ${nextId}` : `SCENE ${nextId}`,
    };
    setCurrentScript({...currentScript, scenes: [...currentScript.scenes, newScene]});
  };

  const executeRemoveScene = (index: number, opts?: {moveNarration?: boolean; moveKeyword?: boolean}) => {
    if (!currentScript || currentScript.scenes.length <= 1) return;
    const target = currentScript.scenes[index];
    const nextScenes = mergeAndRemoveScene(currentScript.scenes, index, opts);
    setCurrentScript({...currentScript, scenes: nextScenes});
    setPendingDeleteScene(null);
    const movedParts = [
      opts?.moveNarration ? 'บทพากย์' : '',
      opts?.moveKeyword ? 'ข้อความขึ้นจอ' : '',
    ].filter(Boolean);
    const targetNeighborIdx = index + 1 < currentScript.scenes.length ? index + 1 : index - 1;
    const neighborId = currentScript.scenes[targetNeighborIdx]?.id;
    setStatusMsg(
      movedParts.length > 0 && neighborId !== undefined
        ? `ลบ SCENE ${target?.id} และย้าย${movedParts.join(' + ')}ไป SCENE ${neighborId} แล้ว (กด Save Script Changes เพื่อบันทึก)`
        : `ลบ SCENE ${target?.id} แล้ว (กด Save Script Changes เพื่อบันทึก)`,
    );
  };

  const removeScene = (index: number) => {
    if (!currentScript || currentScript.scenes.length <= 1) return;
    const target = currentScript.scenes[index];
    if (!target) return;
    const delNarr = String(target.narration || '').trim();
    const delKw = String(target.on_screen_keyword || '').trim();

    // If the scene has narration or on-screen text, prompt whether to carry them over to the next (or previous) shot
    if (delNarr || delKw) {
      const isLastScene = index === currentScript.scenes.length - 1;
      const neighbor = currentScript.scenes[isLastScene ? index - 1 : index + 1];
      setPendingDeleteScene({
        index,
        sceneId: target.id,
        narration: delNarr,
        keyword: delKw,
        neighborId: neighbor.id,
        isLastScene,
        moveNarration: Boolean(delNarr),
        moveKeyword: Boolean(delKw),
      });
      return;
    }

    executeRemoveScene(index, {moveNarration: false, moveKeyword: false});
  };

  const activeTheme = themes.find((t) => t.theme_id === selectedThemeId);
  const activeTier = budgetTiers.find((b) => b.id === selectedBudgetTier);
  const swatchColors = activeTheme ? Object.values(activeTheme.palette).slice(0, 6) : [];

  const getEstimatedClipSummary = () => {
    const nScenes = currentScript?.scenes?.length || sceneCount || 7;
    if (selectedBudgetTier === 'free_motion') {
      return {
        cost: '0 - 0.20 บาท / คลิป',
        outcome: `ใช้ธีม ${selectedThemeId} แบบ Motion SVG + Micro-Beats + Word-Pop Subtitles (หรือใช้ไฟล์ที่วางเองใน clips/images ฟรี)`,
      };
    }
    if (selectedBudgetTier === 'smart_ai_images') {
      const fluxMax = Math.max(1, Math.round(nScenes * 0.22));
      const imgMin = Math.max(2, Math.round(nScenes * 1.0));
      const imgMax = Math.max(3, Math.round(nScenes * 1.4));
      return {
        cost: `~${fluxMax} บาท (FLUX) หรือ ~${imgMin}-${imgMax} บาท (Imagen 3)`,
        outcome: `ได้ภาพนิ่ง AI สไตล์ ${selectedThemeId} ครบ ${nScenes} ฉาก + Motion ซ้อน + Word-Pop Subtitles`,
      };
    }
    if (selectedBudgetTier === 'hybrid_ai_video') {
      return {
        cost: '~19 - 25 บาท / คลิป (fal Kling 2 ฉาก + FLUX)',
        outcome: `ฉากเปิด Hook + ฉากไคลแมกซ์ เป็นวิดีโอ AI ขยับจริง 5s ส่วนอีก ${Math.max(1, nScenes - 2)} ฉากเป็น Motion/ภาพนิ่งของ ${selectedThemeId}`,
      };
    }
    if (selectedBudgetTier === 'comfyui_pinokio') {
      return {
        cost: '0 บาท / คลิป (รันบนการ์ดจอเครื่องผ่าน Pinokio > ComfyUI)',
        outcome: `ส่ง Prompt ทั้ง ${nScenes} ฉากให้ ComfyUI (${comfyuiUrl}) เจนภาพ/วิดีโออัตโนมัติฟรีทั้งหมด ไม่เสียค่า API`,
      };
    }
    if (selectedBudgetTier === 'google_flow') {
      return {
        cost: 'ใช้เครดิต Google Flow ของคุณ (0฿ API จากระบบ)',
        outcome: `สร้างคิว Prompt ภาษาอังกฤษทั้ง ${nScenes} ฉากไปวางเจนที่ flow.google.com แล้วอัปโหลดคลิป .mp4 กลับมาตัดรวมเสียง Gemini TTS + ซับให้อัตโนมัติ`,
      };
    }
    const klingTotal = Math.round(nScenes * 9.5);
    const veoTotal = Math.round(nScenes * 80);
    return {
      cost: `~${klingTotal} บาท (fal Kling) หรือ ~${veoTotal}+ บาท (Veo 2)`,
      outcome: `ได้คลิปวิดีโอ AI เคลื่อนไหวสมจริงครบทั้ง ${nScenes} ฉาก (แนะนำใส่ FAL_KEY เพื่อคุมงบไม่ให้ไหลไป Veo 2)`,
    };
  };
  const clipEstimate = getEstimatedClipSummary();

  const mp4Files = epFiles.filter((f) => f.endsWith('.mp4'));
  const pngFiles = epFiles.filter((f) => f.endsWith('.png'));
  const srtFiles = epFiles.filter((f) => f.endsWith('.srt'));

  return (
    <div style={{minHeight: '100vh', background: '#0A0D14', color: '#FFFFFF', padding: '24px 32px'}}>
      <header style={{display: 'flex', justifyContent: 'space-between', alignItems: 'center', borderBottom: '1px solid #1E2738', paddingBottom: 16, marginBottom: 24, gap: 16, flexWrap: 'wrap'}}>
        <div>
          <div style={{fontSize: 12, letterSpacing: '0.16em', color: '#D49E35', fontWeight: 700}}>
            MULTI-THEME VIDEO PRODUCTION STUDIO
          </div>
          <div style={{display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap', marginTop: 4}}>
            <h1 style={{margin: 0, fontSize: 26}}>Story Video Factory Dashboard</h1>
            <span
              style={{
                background: 'rgba(212, 158, 53, 0.16)',
                color: '#FACC15',
                border: '1px solid #D49E35',
                borderRadius: 99,
                padding: '3px 10px',
                fontSize: 12,
                fontWeight: 800,
                letterSpacing: '0.04em',
              }}
            >
              {APP_VERSION}
            </span>
          </div>
        </div>
        <div style={{display: 'flex', gap: 10, alignItems: 'center', flexWrap: 'wrap'}}>
          {statusMsg && <span style={{color: '#C8BFA7', fontSize: 13}}>{statusMsg}</span>}
          <button
            onClick={() => setShowApiSettings((v) => !v)}
            style={{
              background: showApiSettings ? '#1E283B' : '#131822',
              color: hasGeminiKey ? '#4ADE80' : '#F59E0B',
              border: `1px solid ${hasGeminiKey ? '#22C55E' : '#F59E0B'}`,
              padding: '9px 13px',
              borderRadius: 6,
              fontWeight: 700,
              cursor: 'pointer',
              fontSize: 13,
            }}
          >
            {hasGeminiKey ? '0. API Keys (Saved)' : '0. API Keys (Setup)'}
          </button>
          <button
            onClick={handleAutoCreateStoryFromTrends}
            disabled={isAutoCreatingStory}
            title="สแกน Google Trends + ข่าววันนี้ + YouTube SEO แล้วให้ Gemini เลือกเรื่องและเขียนสคริปต์ 2 ภาษาอัตโนมัติ (ดึงข่าว/เทรนด์ฟรี 0฿)"
            style={{
              background: isAutoCreatingStory ? '#1E293B' : 'linear-gradient(135deg, #22C55E 0%, #38BDF8 100%)',
              color: isAutoCreatingStory ? '#94A3B4' : '#07090E',
              border: 'none',
              padding: '9px 15px',
              borderRadius: 6,
              fontWeight: 800,
              cursor: isAutoCreatingStory ? 'wait' : 'pointer',
              fontSize: 13,
            }}
          >
            {isAutoCreatingStory ? '2A. Gemini กำลังหาเทรนด์ & สร้างเรื่อง...' : '2A. ✨ Gemini Auto หาเรื่อง & สร้างบท'}
          </button>
          <button
            onClick={() => handleFindTopics(selectedTopicCategory)}
            style={{background: '#C92A2A', color: '#FFF', border: 'none', padding: '9px 15px', borderRadius: 6, fontWeight: 700, cursor: 'pointer', fontSize: 13}}
          >
            2B. Explore Topics (ค้นหาหัวข้อ)
          </button>
          <button
            onClick={handleGenerateVisualPrompts}
            disabled={!activeEpId}
            title="สร้าง visual_prompts.md + ตาราง Ref และดึงไฟล์ภาพ/คลิปจากโฟลเดอร์ Drop-in"
            style={{background: '#1E283B', color: '#D49E35', border: '1px solid #D49E35', padding: '9px 14px', borderRadius: 6, fontWeight: 700, cursor: 'pointer', fontSize: 13}}
          >
            3B. Sync Drop-Ins &amp; Prompts
          </button>
          <button
            onClick={handleSyncGdrive}
            disabled={isSyncingGdrive}
            title="2-way sync episodes, assets, themes & scripts with Google Drive"
            style={{background: '#0F172A', color: '#38BDF8', border: '1px solid #38BDF8', padding: '9px 13px', borderRadius: 6, fontWeight: 700, cursor: 'pointer', fontSize: 13}}
          >
            {isSyncingGdrive ? 'Syncing Drive...' : '5B. Sync Google Drive'}
          </button>
        </div>
      </header>

      {/* Numbered Quick Workflow Bar */}
      <div
        style={{
          display: 'flex',
          gap: 8,
          flexWrap: 'wrap',
          alignItems: 'center',
          background: '#0F1520',
          border: '1px solid #1E293B',
          borderRadius: 10,
          padding: '10px 14px',
          marginBottom: 20,
          fontSize: 12,
        }}
      >
        <span style={{color: '#D49E35', fontWeight: 800, marginRight: 4}}>ลำดับขั้นตอน:</span>
        {[
          {num: '0', text: 'ตั้งค่า API/ComfyUI (ครั้งแรก)', accent: '#F59E0B'},
          {num: '1', text: 'เลือกธีมภาพ (Theme)', accent: '#D49E35'},
          {num: '2', text: 'หาเรื่อง & สร้างบท (Auto 2A / พิมพ์เอง 2)', accent: '#38BDF8'},
          {num: '3', text: 'แก้สคริปต์/พรอมต์/ลบฉาก → Save', accent: '#A78BFA'},
          {num: '4', text: 'เลือกงบ → กด Run Full Pipeline', accent: '#EF4444'},
          {num: '5', text: 'ตรวจเสียง คลิป & โหลด Publish Pack', accent: '#22C55E'},
        ].map((step, i, arr) => (
          <React.Fragment key={step.num}>
            <span
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: 6,
                background: '#131A27',
                border: `1px solid ${step.accent}55`,
                borderRadius: 99,
                padding: '4px 10px',
                color: '#E2E8F0',
                fontWeight: 600,
              }}
            >
              <span
                style={{
                  background: step.accent,
                  color: '#07090E',
                  borderRadius: 99,
                  width: 18,
                  height: 18,
                  display: 'inline-flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  fontSize: 11,
                  fontWeight: 900,
                }}
              >
                {step.num}
              </span>
              {step.text}
            </span>
            {i < arr.length - 1 && <span style={{color: '#475569', fontWeight: 700}}>→</span>}
          </React.Fragment>
        ))}
      </div>

      {showApiSettings && (
        <section style={{background: '#131822', border: '1px solid #F59E0B', borderRadius: 10, padding: 18, marginBottom: 24}}>
          <div style={{display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12}}>
            <div>
              <h2 style={{margin: 0, fontSize: 16, color: '#F59E0B'}}>0. API Keys &amp; Settings (ตั้งค่าครั้งแรก • จดจำลง .env)</h2>
              <div style={{fontSize: 12, color: '#9BA3B4', marginTop: 2}}>
                Keys are saved locally to <code>D:\Story-video-factory\.env</code> and reused across restarts.
              </div>
            </div>
            <div style={{display: 'flex', gap: 10, alignItems: 'center'}}>
              <label style={{fontSize: 12, color: '#C8BFA7', cursor: 'pointer', display: 'flex', alignItems: 'center', gap: 5}}>
                <input
                  type="checkbox"
                  checked={showKeysPlaintext}
                  onChange={(e) => setShowKeysPlaintext(e.target.checked)}
                />
                Show Keys
              </label>
              <button onClick={() => setShowApiSettings(false)} style={{background: 'transparent', color: '#9BA3B4', border: 'none', cursor: 'pointer'}}>Close</button>
            </div>
          </div>

          <div style={{display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(260px, 1fr))', gap: 14, alignItems: 'end'}}>
            <div>
              <div style={{display: 'flex', justifyContent: 'space-between', fontSize: 12, marginBottom: 5}}>
                <span style={{color: '#FFF', fontWeight: 600}}>GEMINI_API_KEY (Script & Imagen/Veo)</span>
                <span style={{color: hasGeminiKey ? '#4ADE80' : '#9BA3B4'}}>
                  {hasGeminiKey ? `Saved: ${maskedGeminiKey}` : 'Not set'}
                </span>
              </div>
              <div style={{display: 'flex', gap: 6}}>
                <input
                  type={showKeysPlaintext ? 'text' : 'password'}
                  value={geminiKeyInput}
                  onChange={(e) => setGeminiKeyInput(e.target.value)}
                  placeholder={hasGeminiKey ? 'Paste new key to replace...' : 'AIza...'}
                  style={{flex: 1, padding: '8px 10px', background: '#0A0D14', color: '#FFF', border: '1px solid #2A354A', borderRadius: 6, fontSize: 13}}
                />
                {hasGeminiKey && (
                  <button
                    onClick={() => handleSaveApiKeys({clearGeminiKey: true})}
                    style={{background: '#2B151A', color: '#FCA5A5', border: '1px solid #C92A2A', borderRadius: 6, padding: '0 10px', cursor: 'pointer', fontSize: 12}}
                  >
                    Clear
                  </button>
                )}
              </div>
            </div>

            <div>
              <div style={{display: 'flex', justifyContent: 'space-between', fontSize: 12, marginBottom: 5}}>
                <span style={{color: '#FFF', fontWeight: 600}}>Gemini Script Model</span>
              </div>
              <select
                value={geminiModel}
                onChange={(e) => setGeminiModel(e.target.value)}
                style={{width: '100%', padding: '8px 10px', background: '#0A0D14', color: '#FFF', border: '1px solid #2A354A', borderRadius: 6, fontSize: 13}}
              >
                <option value="gemini-3.5-flash-lite">gemini-3.5-flash-lite (Recommended • Fast & Free Tier)</option>
                <option value="gemini-3.1-flash-lite">gemini-3.1-flash-lite (Fast Backup)</option>
                <option value="gemini-3.8-flash">gemini-3.8-flash (Balanced Flash)</option>
                <option value="gemini-3.1-pro-preview">gemini-3.1-pro-preview (Pro Reasoning • Paid Tier)</option>
              </select>
            </div>

            <div>
              <div style={{display: 'flex', justifyContent: 'space-between', fontSize: 12, marginBottom: 5}}>
                <span style={{color: '#FFF', fontWeight: 600}}>FAL_KEY (Optional • Flux/Kling Video)</span>
                <span style={{color: hasFalKey ? '#4ADE80' : '#9BA3B4'}}>
                  {hasFalKey ? `Saved: ${maskedFalKey}` : 'Not set'}
                </span>
              </div>
              <div style={{display: 'flex', gap: 6}}>
                <input
                  type={showKeysPlaintext ? 'text' : 'password'}
                  value={falKeyInput}
                  onChange={(e) => setFalKeyInput(e.target.value)}
                  placeholder={hasFalKey ? 'Paste new key to replace...' : 'Optional fal.ai key'}
                  style={{flex: 1, padding: '8px 10px', background: '#0A0D14', color: '#FFF', border: '1px solid #2A354A', borderRadius: 6, fontSize: 13}}
                />
                {hasFalKey && (
                  <button
                    onClick={() => handleSaveApiKeys({clearFalKey: true})}
                    style={{background: '#2B151A', color: '#FCA5A5', border: '1px solid #C92A2A', borderRadius: 6, padding: '0 10px', cursor: 'pointer', fontSize: 12}}
                  >
                    Clear
                  </button>
                )}
              </div>
            </div>

            <div>
              <button
                onClick={() => handleSaveApiKeys()}
                disabled={isSavingKeys}
                style={{width: '100%', padding: '9px 16px', background: '#F59E0B', color: '#0A0D14', fontWeight: 700, border: 'none', borderRadius: 6, cursor: 'pointer'}}
              >
                {isSavingKeys ? 'Saving...' : 'Save & Remember Keys'}
              </button>
            </div>
          </div>

          <div style={{marginTop: 14, paddingTop: 14, borderTop: '1px solid #1E2738', display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: 12, alignItems: 'end'}}>
            <div>
              <div style={{display: 'flex', justifyContent: 'space-between', fontSize: 12, marginBottom: 5}}>
                <span style={{color: '#38BDF8', fontWeight: 700}}>Pinokio &gt; ComfyUI URL (Free Local AI)</span>
                <span style={{color: comfyStatus.checked ? (comfyStatus.online ? '#4ADE80' : '#FCA5A5') : '#9BA3B4'}}>
                  {comfyStatus.checked ? (comfyStatus.online ? 'Online' : 'Offline') : 'Not checked'}
                </span>
              </div>
              <div style={{display: 'flex', gap: 6}}>
                <input
                  value={comfyuiUrl}
                  onChange={(e) => setComfyuiUrl(e.target.value)}
                  placeholder="http://127.0.0.1:8188"
                  style={{flex: 1, padding: '8px 10px', background: '#0A0D14', color: '#FFF', border: '1px solid #2A354A', borderRadius: 6, fontSize: 12}}
                />
                <button
                  type="button"
                  onClick={() => handleCheckComfyui()}
                  disabled={isCheckingComfy}
                  style={{background: '#1E283B', color: '#38BDF8', border: '1px solid #38BDF8', borderRadius: 6, padding: '0 10px', cursor: 'pointer', fontSize: 12, fontWeight: 700}}
                >
                  {isCheckingComfy ? '...' : 'Test'}
                </button>
              </div>
            </div>

            <div>
              <div style={{fontSize: 12, marginBottom: 5, color: '#FFF', fontWeight: 600}}>ComfyUI Output Mode</div>
              <select
                value={comfyuiMode}
                onChange={(e) => setComfyuiMode(e.target.value as 'video' | 'image')}
                style={{width: '100%', padding: '8px 10px', background: '#0A0D14', color: '#FFF', border: '1px solid #2A354A', borderRadius: 6, fontSize: 12}}
              >
                <option value="video">AI Video (.mp4 via Custom API Workflow / AnimateDiff)</option>
                <option value="image">AI Image (.png + Remotion Motion • Fast)</option>
              </select>
            </div>

            <div>
              <div style={{fontSize: 12, marginBottom: 5, color: '#FFF', fontWeight: 600}}>ComfyUI Checkpoint (Optional)</div>
              {comfyStatus.checkpoints.length > 0 ? (
                <select
                  value={comfyuiCheckpoint}
                  onChange={(e) => setComfyuiCheckpoint(e.target.value)}
                  style={{width: '100%', padding: '8px 10px', background: '#0A0D14', color: '#FFF', border: '1px solid #2A354A', borderRadius: 6, fontSize: 12}}
                >
                  <option value="">Auto (First detected: {comfyStatus.checkpoints[0]})</option>
                  {comfyStatus.checkpoints.map((c) => (
                    <option key={c} value={c}>{c}</option>
                  ))}
                </select>
              ) : (
                <input
                  value={comfyuiCheckpoint}
                  onChange={(e) => setComfyuiCheckpoint(e.target.value)}
                  placeholder="Auto-detect first installed checkpoint"
                  style={{width: '100%', boxSizing: 'border-box', padding: '8px 10px', background: '#0A0D14', color: '#FFF', border: '1px solid #2A354A', borderRadius: 6, fontSize: 12}}
                />
              )}
            </div>

            <div>
              <div style={{display: 'flex', justifyContent: 'space-between', fontSize: 12, marginBottom: 5}}>
                <span style={{color: '#FFF', fontWeight: 600}}>Custom API Workflow (.json)</span>
                <span style={{color: hasCustomComfyuiWf ? '#4ADE80' : '#9BA3B4'}}>
                  {hasCustomComfyuiWf ? 'Custom Loaded' : 'Built-in Default'}
                </span>
              </div>
              <div style={{display: 'flex', gap: 6}}>
                <label style={{flex: 1, textAlign: 'center', padding: '8px 10px', background: '#1E283B', color: '#D49E35', border: '1px solid #D49E35', borderRadius: 6, fontSize: 12, fontWeight: 700, cursor: 'pointer'}}>
                  Upload API JSON
                  <input
                    type="file"
                    accept=".json"
                    style={{display: 'none'}}
                    onChange={(e) => {
                      const f = e.target.files?.[0];
                      if (f) handleUploadComfyWorkflow(f);
                      e.target.value = '';
                    }}
                  />
                </label>
                {hasCustomComfyuiWf && (
                  <button
                    type="button"
                    onClick={handleClearComfyWorkflow}
                    style={{background: '#2B151A', color: '#FCA5A5', border: '1px solid #C92A2A', borderRadius: 6, padding: '0 10px', cursor: 'pointer', fontSize: 12}}
                  >
                    Reset
                  </button>
                )}
              </div>
            </div>
          </div>

          <div style={{marginTop: 14, paddingTop: 14, borderTop: '1px solid #1E2738', display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(240px, 1fr))', gap: 12, alignItems: 'end'}}>
            <div>
              <div style={{fontSize: 12, marginBottom: 5, color: '#FFF', fontWeight: 600}}>
                Voiceover TTS Engine (ตัวสร้างเสียงพากย์)
              </div>
              <select
                value={ttsProvider}
                onChange={(e) => setTtsProvider(e.target.value as 'edge' | 'gemini')}
                style={{width: '100%', padding: '8px 10px', background: '#0A0D14', color: ttsProvider === 'gemini' ? '#F59E0B' : '#4ADE80', border: '1px solid #2A354A', borderRadius: 6, fontSize: 12, fontWeight: 700}}
              >
                <option value="edge">edge-tts (ฟรี 0฿ • คำนวณจังหวะคำ WordBoundary)</option>
                <option value="gemini">Gemini 3.8 Flash TTS (เสียค่า API เพิ่ม • รุ่นล่าสุด เสียงธรรมชาติ)</option>
              </select>
            </div>

            <div>
              <div style={{fontSize: 12, marginBottom: 5, color: '#FFF', fontWeight: 600}}>
                Gemini TTS Model (รุ่นล่าสุด)
              </div>
              <select
                value={geminiTtsModel}
                onChange={(e) => setGeminiTtsModel(e.target.value)}
                disabled={ttsProvider !== 'gemini'}
                style={{width: '100%', padding: '8px 10px', background: '#0A0D14', color: '#FACC15', border: '1px solid #2A354A', borderRadius: 6, fontSize: 12}}
              >
                <option value="gemini-3.8-flash-tts">gemini-3.8-flash-tts (Latest Flagship • แนะนำ)</option>
                <option value="gemini-3.8-flash-lite-tts">gemini-3.8-flash-lite-tts (Lighter • ประหยัดกว่า)</option>
                <option value="gemini-2.5-flash-preview-tts">gemini-2.5-flash-preview-tts (Legacy 2.5)</option>
              </select>
            </div>

            <div>
              <div style={{fontSize: 12, marginBottom: 5, color: '#FFF', fontWeight: 600}}>
                Gemini TTS Voice (เฉพาะเมื่อเลือก Gemini TTS)
              </div>
              <select
                value={geminiTtsVoice}
                onChange={(e) => setGeminiTtsVoice(e.target.value)}
                disabled={ttsProvider !== 'gemini'}
                style={{width: '100%', padding: '8px 10px', background: '#0A0D14', color: '#FFF', border: '1px solid #2A354A', borderRadius: 6, fontSize: 12}}
              >
                <option value="Charon">Charon (ทุ้ม สุขุม สายเล่าเรื่อง/สารคดี)</option>
                <option value="Fenrir">Fenrir (ขรึม เข้มข้น แนวผี/ระทึกขวัญ)</option>
                <option value="Kore">Kore (ใส ชัดเจน ฟังสบาย)</option>
                <option value="Puck">Puck (สนุก กระชับ มีพลัง)</option>
                <option value="Aoede">Aoede (นุ่มนวล เล่าเรื่องทั่วไป)</option>
                <option value="Zephyr">Zephyr (คล่องแคล่ว อธิบายความรู้)</option>
              </select>
            </div>

            <div style={{fontSize: 11, color: '#9BA3B4', lineHeight: 1.45}}>
              หมายเหตุค่าใช้จ่าย: <strong>edge-tts = ฟรี 0฿</strong> | <strong>Gemini 3.8 Flash TTS = คิดค่า Audio Output Tokens ตามเรต Gemini API</strong> (กด Save &amp; Remember Keys ด้านบนหลังเปลี่ยน)
            </div>
          </div>
        </section>
      )}

      {showTopics && (
        <section style={{background: '#131822', border: '1px solid #263147', borderRadius: 10, padding: 18, marginBottom: 24}}>
          <div style={{display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12, flexWrap: 'wrap', gap: 10}}>
            <div>
              <h2 style={{margin: 0, fontSize: 17, color: '#D49E35'}}>2B. Explore Story Topics (ค้นหาหัวข้อ / เทรนด์ / ตรวจถูกผิด)</h2>
              <label style={{display: 'inline-flex', alignItems: 'center', gap: 6, fontSize: 12, color: '#9BA3B4', marginTop: 6, cursor: 'pointer'}}>
                <input
                  type="checkbox"
                  checked={autoApplyTopicTheme}
                  onChange={(e) => setAutoApplyTopicTheme(e.target.checked)}
                />
                <span>สลับไปใช้ธีมแนะนำของเรื่องนั้นอัตโนมัติ (Auto-switch recommended theme)</span>
              </label>
            </div>
            <button onClick={() => setShowTopics(false)} style={{background: 'transparent', color: '#9BA3B4', border: 'none', cursor: 'pointer'}}>Close</button>
          </div>

          <div style={{display: 'flex', gap: 8, flexWrap: 'wrap', marginBottom: 14}}>
            {TOPIC_CATEGORIES.map((cat) => (
              <button
                key={cat.id}
                onClick={() => {
                  setSelectedTopicCategory(cat.id);
                  handleFindTopics(cat.id);
                }}
                style={{
                  padding: '7px 14px',
                  borderRadius: 99,
                  border: selectedTopicCategory === cat.id ? '1px solid #D49E35' : '1px solid #2A354A',
                  background: selectedTopicCategory === cat.id ? '#D49E35' : '#0A0D14',
                  color: selectedTopicCategory === cat.id ? '#0A0D14' : '#C8BFA7',
                  fontWeight: 700,
                  fontSize: 12,
                  cursor: 'pointer',
                }}
              >
                {cat.label}
              </button>
            ))}
          </div>

          <div style={{background: '#0B111C', border: '1px solid #38BDF8', borderRadius: 8, padding: 14, marginBottom: 16}}>
            <div style={{display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 8, marginBottom: 8}}>
              <div>
                <div style={{fontSize: 14, fontWeight: 700, color: '#38BDF8'}}>
                  Gemini AI Trend, News, SEO & Fact-Checker (ค้นหาเรื่องอัตโนมัติจาก Google/ข่าว/SEO)
                </div>
                <div style={{fontSize: 11, color: '#9BA3B4', marginTop: 2}}>
                  ดึง Google Trends + Google News + YouTube SEO ฟรี 0฿ แล้วให้ Gemini วิเคราะห์ความน่าเชื่อถือ ถูก/ผิด หรือเลือกเรื่องสร้างบทให้เลยใน 1 คลิก
                </div>
              </div>
              {researchInfo && <span style={{fontSize: 11, color: '#4ADE80', fontWeight: 600}}>{researchInfo}</span>}
            </div>

            <div style={{display: 'flex', gap: 8, flexWrap: 'wrap'}}>
              <input
                value={topicResearchQuery}
                onChange={(e) => setTopicResearchQuery(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') handleResearchTopicsWithGemini();
                }}
                placeholder="พิมพ์คำค้น/ข่าวลือที่อยากเช็ก หรือเว้นว่างให้สแกนเทรนด์ Google + ข่าววันนี้ + YouTube SEO เอง..."
                style={{flex: '1 1 320px', padding: '9px 12px', background: '#07090E', color: '#FFF', border: '1px solid #2A354A', borderRadius: 6, fontSize: 13}}
              />
              <button
                type="button"
                onClick={handleResearchTopicsWithGemini}
                disabled={isResearchingTopics || isAutoCreatingStory}
                style={{
                  background: isResearchingTopics ? '#1E293B' : '#38BDF8',
                  color: isResearchingTopics ? '#94A3B4' : '#0A0D14',
                  border: 'none',
                  borderRadius: 6,
                  padding: '9px 16px',
                  fontWeight: 800,
                  fontSize: 13,
                  cursor: isResearchingTopics ? 'wait' : 'pointer',
                  whiteSpace: 'nowrap',
                }}
              >
                {isResearchingTopics ? 'กำลังสแกนเทรนด์/ข่าว...' : '🔍 ค้นหาเทรนด์/ข่าว/SEO + ตรวจถูกผิด'}
              </button>
              <button
                type="button"
                onClick={handleAutoCreateStoryFromTrends}
                disabled={isAutoCreatingStory || isResearchingTopics}
                style={{
                  background: isAutoCreatingStory ? '#1E293B' : '#22C55E',
                  color: isAutoCreatingStory ? '#94A3B4' : '#07090E',
                  border: 'none',
                  borderRadius: 6,
                  padding: '9px 16px',
                  fontWeight: 800,
                  fontSize: 13,
                  cursor: isAutoCreatingStory ? 'wait' : 'pointer',
                  whiteSpace: 'nowrap',
                }}
              >
                {isAutoCreatingStory ? 'กำลังเลือกเรื่อง & เขียนบท...' : '⚡ เลือกเรื่องฮิต & สร้างบททันที (1-Click)'}
              </button>
            </div>

            {liveSignalsData && (
              <div style={{marginTop: 10, padding: 10, background: '#070A11', border: '1px solid #1E293B', borderRadius: 6, fontSize: 11, color: '#CBD5E1', display: 'flex', flexDirection: 'column', gap: 6}}>
                <div style={{fontWeight: 700, color: '#38BDF8'}}>
                  Live Signals ที่สแกนได้ล่าสุด (ฟรี 0฿):
                </div>
                {liveSignalsData.trends && liveSignalsData.trends.length > 0 && (
                  <div style={{display: 'flex', gap: 6, flexWrap: 'wrap', alignItems: 'center'}}>
                    <span style={{color: '#F59E0B', fontWeight: 700}}>Google Trends:</span>
                    {liveSignalsData.trends.slice(0, 5).map((tr, i) => (
                      <span key={i} style={{background: '#161E2E', border: '1px solid #2A354A', borderRadius: 99, padding: '2px 8px', color: '#FDE68A'}}>
                        {tr.title}{tr.traffic ? ` (${tr.traffic})` : ''}
                      </span>
                    ))}
                  </div>
                )}
                {liveSignalsData.seoSuggestions && liveSignalsData.seoSuggestions.length > 0 && (
                  <div style={{display: 'flex', gap: 6, flexWrap: 'wrap', alignItems: 'center'}}>
                    <span style={{color: '#4ADE80', fontWeight: 700}}>YouTube/Search SEO:</span>
                    {liveSignalsData.seoSuggestions.slice(0, 6).map((q, i) => (
                      <span key={i} style={{background: '#0F2419', border: '1px solid #1F4E37', borderRadius: 99, padding: '2px 8px', color: '#86EFAC'}}>
                        {q}
                      </span>
                    ))}
                  </div>
                )}
                {liveSignalsData.news && liveSignalsData.news.length > 0 && (
                  <div style={{display: 'flex', gap: 8, flexWrap: 'wrap', alignItems: 'center'}}>
                    <span style={{color: '#38BDF8', fontWeight: 700}}>Google News:</span>
                    {liveSignalsData.news.slice(0, 3).map((nw, i) =>
                      nw.url ? (
                        <a key={i} href={nw.url} target="_blank" rel="noreferrer" style={{color: '#93C5FD', textDecoration: 'underline'}}>
                          {nw.title}
                        </a>
                      ) : (
                        <span key={i}>{nw.title}</span>
                      ),
                    )}
                  </div>
                )}
              </div>
            )}

            {researchError && (
              <div style={{marginTop: 10, padding: 8, background: 'rgba(201, 42, 42, 0.2)', border: '1px solid #C92A2A', borderRadius: 6, fontSize: 12, color: '#FCA5A5'}}>
                {researchError}
              </div>
            )}

            {researchedTopics.length > 0 && (
              <div style={{marginTop: 14, display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(340px, 1fr))', gap: 12}}>
                {researchedTopics.map((t) => {
                  const cred = t.credibility;
                  const verdictColor =
                    cred?.verdict === 'verified_true'
                      ? '#22C55E'
                      : cred?.verdict === 'mostly_true'
                        ? '#38BDF8'
                        : cred?.verdict === 'mixed_unproven'
                          ? '#F59E0B'
                          : '#EF4444';
                  const verdictBg =
                    cred?.verdict === 'verified_true'
                      ? 'rgba(34,197,94,0.14)'
                      : cred?.verdict === 'mostly_true'
                        ? 'rgba(56,189,248,0.14)'
                        : cred?.verdict === 'mixed_unproven'
                          ? 'rgba(245,158,11,0.14)'
                          : 'rgba(239,68,68,0.14)';

                  return (
                    <div
                      key={t.id}
                      style={{
                        background: '#0E1420',
                        border: `1px solid ${verdictColor}`,
                        borderRadius: 8,
                        padding: 14,
                        display: 'flex',
                        flexDirection: 'column',
                        justifyContent: 'space-between',
                        gap: 10,
                      }}
                    >
                      <div>
                        <div style={{display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 6, flexWrap: 'wrap', marginBottom: 8}}>
                          <span style={{fontSize: 11, background: verdictBg, color: verdictColor, border: `1px solid ${verdictColor}`, padding: '3px 9px', borderRadius: 99, fontWeight: 800}}>
                            ความน่าเชื่อถือ {cred?.score ?? 0}% • {cred?.verdict_label_th || 'ไม่ระบุ'}
                          </span>
                          {t.recommended_theme && (
                            <span style={{fontSize: 11, color: '#D49E35', fontWeight: 600}}>
                              ธีมแนะนำ: {t.recommended_theme}
                            </span>
                          )}
                        </div>

                        <div style={{fontWeight: 700, fontSize: 15, marginBottom: 3}}>{t.title_th}</div>
                        <div style={{fontSize: 12, color: '#9BA3B4', marginBottom: 6}}>{t.title_en}</div>
                        {(t.signal_source || t.trend_reason_th || (t.seo_keywords && t.seo_keywords.length > 0)) && (
                          <div style={{marginBottom: 8, fontSize: 11, display: 'flex', flexDirection: 'column', gap: 4}}>
                            {t.signal_source && (
                              <span style={{alignSelf: 'flex-start', background: '#172554', color: '#93C5FD', border: '1px solid #1D4ED8', borderRadius: 4, padding: '2px 7px', fontWeight: 700}}>
                                แหล่งที่มา: {t.signal_source}
                              </span>
                            )}
                            {t.trend_reason_th && (
                              <div style={{color: '#93C5FD'}}>
                                <strong>จังหวะเทรนด์/ข่าว:</strong> {t.trend_reason_th}
                              </div>
                            )}
                            {t.seo_keywords && t.seo_keywords.length > 0 && (
                              <div style={{display: 'flex', gap: 4, flexWrap: 'wrap'}}>
                                {t.seo_keywords.map((kw, ki) => (
                                  <span key={ki} style={{background: '#0F2419', color: '#86EFAC', border: '1px solid #1F4E37', borderRadius: 99, padding: '1px 7px', fontSize: 10.5}}>
                                    #{kw}
                                  </span>
                                ))}
                              </div>
                            )}
                          </div>
                        )}
                        <p style={{fontSize: 12, color: '#E2E8F0', margin: '0 0 10px', lineHeight: 1.45}}>
                          Hook: {t.hook_th}
                        </p>

                        {cred && (
                          <div style={{background: '#070A11', border: '1px solid #1E293B', borderRadius: 6, padding: 10, fontSize: 11.5, display: 'flex', flexDirection: 'column', gap: 6}}>
                            <div style={{color: '#CBD5E1', lineHeight: 1.45}}>
                              <strong style={{color: '#FFF'}}>สรุปวิจัย:</strong> {cred.summary_th}
                            </div>
                            {cred.verified_facts_th?.length > 0 && (
                              <div style={{color: '#86EFAC'}}>
                                <strong>✓ ส่วนที่จริง/มีหลักฐาน:</strong> {cred.verified_facts_th.join(' • ')}
                              </div>
                            )}
                            {cred.myths_or_errors_th?.length > 0 && (
                              <div style={{color: '#FCA5A5'}}>
                                <strong>⚠ ส่วนที่ผิด/เกินจริง/ยังไม่ชัด:</strong> {cred.myths_or_errors_th.join(' • ')}
                              </div>
                            )}
                            {cred.storytelling_advice_th && (
                              <div style={{color: '#FDE68A'}}>
                                <strong>แนวทางเล่าบท:</strong> {cred.storytelling_advice_th}
                              </div>
                            )}
                            {cred.sources?.length > 0 && (
                              <div style={{color: '#94A3B4', display: 'flex', gap: 8, flexWrap: 'wrap'}}>
                                <strong>อ้างอิง:</strong>
                                {cred.sources.map((src, i) =>
                                  src.url ? (
                                    <a
                                      key={i}
                                      href={src.url}
                                      target="_blank"
                                      rel="noreferrer"
                                      style={{color: '#38BDF8', textDecoration: 'underline'}}
                                    >
                                      {src.title}
                                    </a>
                                  ) : (
                                    <span key={i}>{src.title}</span>
                                  ),
                                )}
                              </div>
                            )}
                          </div>
                        )}
                      </div>

                      <div style={{display: 'flex', gap: 8, flexWrap: 'wrap'}}>
                        <button
                          type="button"
                          onClick={() => handleUseResearchedTopic(t, 'api')}
                          disabled={generatingFromTopicId === t.id}
                          style={{background: '#22C55E', color: '#0A0D14', border: 'none', padding: '7px 12px', borderRadius: 5, cursor: 'pointer', fontSize: 12, fontWeight: 800}}
                        >
                          {generatingFromTopicId === t.id ? 'กำลังเขียนสคริปต์...' : 'เขียนสคริปต์ด้วย Gemini (อิงผลวิจัย)'}
                        </button>
                        <button
                          type="button"
                          onClick={() => handleUseResearchedTopic(t, 'prompt')}
                          style={{background: '#1E283B', color: '#38BDF8', border: '1px solid #38BDF8', padding: '7px 11px', borderRadius: 5, cursor: 'pointer', fontSize: 12, fontWeight: 600}}
                        >
                          สร้าง Prompt ฟรี (Copy)
                        </button>
                        <button
                          type="button"
                          onClick={() => handleCreateEpisode(t.title_th, t.title_en, undefined, t.recommended_theme)}
                          style={{background: 'transparent', color: '#C8BFA7', border: '1px solid #334155', padding: '7px 10px', borderRadius: 5, cursor: 'pointer', fontSize: 12}}
                        >
                          Template เร็ว
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          <div style={{fontSize: 12, color: '#9BA3B4', marginBottom: 8, fontWeight: 700}}>
            Starter Topic Library ({topics.length} topics)
          </div>

          <div style={{display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(280px, 1fr))', gap: 12}}>
            {topics.map((t) => (
              <div key={t.id} style={{background: '#0E131D', border: '1px solid #232C3D', borderRadius: 8, padding: 14, display: 'flex', flexDirection: 'column', justifyContent: 'space-between'}}>
                <div>
                  <div style={{display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8, gap: 6}}>
                    <span style={{fontSize: 11, background: '#1E283B', color: '#38BDF8', padding: '2px 8px', borderRadius: 4, fontWeight: 700}}>
                      {t.category_label_th || t.category || 'เรื่องเล่า'}
                    </span>
                    {t.recommended_theme && (
                      <span style={{fontSize: 11, color: '#4ADE80'}}>
                        แนะนำ: {t.recommended_theme}
                      </span>
                    )}
                  </div>
                  <div style={{fontWeight: 700, marginBottom: 4}}>{t.title_th}</div>
                  <div style={{fontSize: 13, color: '#D49E35', marginBottom: 8}}>{t.title_en}</div>
                  <p style={{fontSize: 12, color: '#C8BFA7', margin: '0 0 12px'}}>{t.hook_th}</p>
                </div>
                <button
                  onClick={() => handleCreateEpisode(t.title_th, t.title_en, t.id, t.recommended_theme)}
                  style={{alignSelf: 'flex-start', background: '#1F2A3D', color: '#FFF', border: '1px solid #D49E35', padding: '6px 12px', borderRadius: 5, cursor: 'pointer', fontSize: 12, fontWeight: 600}}
                >
                  Use This Topic
                </button>
              </div>
            ))}
          </div>
        </section>
      )}

      <div style={{display: 'grid', gridTemplateColumns: '320px 1fr', gap: 24}}>
        {/* Left Sidebar: Theme Selector, Episodes & Run Controls */}
        <aside style={{display: 'flex', flexDirection: 'column', gap: 18}}>
          <div style={{background: '#131822', border: '1px solid #1E2738', borderRadius: 10, padding: 16}}>
            <h3 style={{margin: '0 0 10px', fontSize: 15, color: '#D49E35'}}>1. Visual Style / Theme (เลือกสไตล์ภาพ)</h3>
            <select
              value={selectedThemeId}
              onChange={(e) => handleThemeChange(e.target.value)}
              style={{width: '100%', padding: 9, background: '#0A0D14', color: '#FFF', border: '1px solid #D49E35', borderRadius: 6, marginBottom: 10, fontWeight: 600}}
            >
              {themes.map((t) => (
                <option key={t.theme_id} value={t.theme_id}>
                  {t.name} ({t.theme_id})
                </option>
              ))}
            </select>
            {activeTheme && (
              <div>
                <div style={{fontSize: 12, color: '#C8BFA7', marginBottom: 10}}>{activeTheme.description}</div>
                <div style={{display: 'flex', gap: 6, alignItems: 'center', marginBottom: 10}}>
                  <span style={{fontSize: 11, color: '#9BA3B4', marginRight: 4}}>Palette:</span>
                  {swatchColors.map((hex, i) => (
                    <span
                      key={i}
                      title={hex}
                      style={{width: 20, height: 20, borderRadius: 4, backgroundColor: hex, border: '1px solid rgba(255,255,255,0.28)', display: 'inline-block'}}
                    />
                  ))}
                </div>
                <button
                  onClick={() => handleThemeChange(selectedThemeId)}
                  style={{width: '100%', padding: '6px 8px', background: '#0A0D14', color: '#D49E35', border: '1px solid #2A354A', borderRadius: 6, fontSize: 11, fontWeight: 600, cursor: 'pointer'}}
                >
                  Sync Detailed Style & Continuity to All Scene Prompts
                </button>
              </div>
            )}
          </div>

          <div style={{background: '#131822', border: '1px solid #1E2738', borderRadius: 10, padding: 16}}>
            <h3 style={{margin: '0 0 10px', fontSize: 15, color: '#D49E35'}}>2. Create New Episode (สร้างตอนใหม่)</h3>
            <input
              value={customTopic}
              onChange={(e) => setCustomTopic(e.target.value)}
              placeholder="Enter story or mystery topic..."
              style={{width: '100%', boxSizing: 'border-box', padding: '9px 10px', background: '#0A0D14', border: '1px solid #2A354A', color: '#FFF', borderRadius: 6, marginBottom: 10}}
            />

            <div style={{display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 10}}>
              <span style={{fontSize: 12, color: '#9BA3B4'}}>Scenes:</span>
              <select
                value={sceneCount}
                onChange={(e) => setSceneCount(Number(e.target.value))}
                style={{background: '#0A0D14', color: '#FFF', border: '1px solid #2A354A', borderRadius: 5, padding: '4px 8px', fontSize: 12}}
              >
                {[5, 6, 7, 8, 10, 12, 15].map((n) => (
                  <option key={n} value={n}>
                    {n} scenes ({n >= 12 ? `~${Math.round(n * 4.5)}s fast-cut` : `~${n * 7}s`})
                  </option>
                ))}
              </select>
            </div>

            <div style={{display: 'flex', flexDirection: 'column', gap: 6, marginBottom: 12, background: '#0A0D14', padding: 10, borderRadius: 6, border: '1px solid #1E2738'}}>
              <label style={{display: 'flex', alignItems: 'center', gap: 8, fontSize: 12, cursor: 'pointer'}}>
                <input
                  type="radio"
                  name="creationMode"
                  checked={creationMode === 'template'}
                  onChange={() => {setCreationMode('template'); setScriptError('');}}
                />
                <span>Starter Template (Free • 6 scenes)</span>
              </label>
              <label style={{display: 'flex', alignItems: 'center', gap: 8, fontSize: 12, cursor: 'pointer', color: '#38BDF8'}}>
                <input
                  type="radio"
                  name="creationMode"
                  checked={creationMode === 'prompt'}
                  onChange={() => {setCreationMode('prompt'); setScriptError('');}}
                />
                <span>Copy Prompt / Import JSON (Free)</span>
              </label>
              <label style={{display: 'flex', alignItems: 'center', gap: 8, fontSize: 12, cursor: 'pointer', color: '#F59E0B'}}>
                <input
                  type="radio"
                  name="creationMode"
                  checked={creationMode === 'api'}
                  onChange={() => {setCreationMode('api'); setScriptError('');}}
                />
                <span>
                  Gemini API ({hasGeminiKey ? 'Key Ready' : 'No Key in .env'})
                </span>
              </label>
            </div>

            {scriptError && (
              <div style={{marginBottom: 10, padding: 8, background: 'rgba(201, 42, 42, 0.2)', border: '1px solid #C92A2A', borderRadius: 5, fontSize: 12, color: '#FCA5A5'}}>
                {scriptError}
              </div>
            )}

            {creationMode === 'template' && (
              <button
                onClick={() => customTopic.trim() && handleCreateEpisode(customTopic.trim(), customTopic.trim())}
                style={{width: '100%', padding: '9px', background: '#D49E35', color: '#0A0D14', fontWeight: 700, border: 'none', borderRadius: 6, cursor: 'pointer'}}
              >
                Create From Template
              </button>
            )}

            {creationMode === 'prompt' && (
              <div style={{display: 'flex', flexDirection: 'column', gap: 8}}>
                <button
                  onClick={handleBuildPrompt}
                  style={{width: '100%', padding: '8px', background: '#1E283B', color: '#38BDF8', fontWeight: 700, border: '1px solid #38BDF8', borderRadius: 6, cursor: 'pointer', fontSize: 12}}
                >
                  1. Generate Prompt for ChatGPT / Gemini
                </button>

                {generatedPrompt && (
                  <div style={{display: 'flex', flexDirection: 'column', gap: 6}}>
                    <textarea
                      readOnly
                      rows={4}
                      value={generatedPrompt}
                      style={{width: '100%', boxSizing: 'border-box', background: '#07090E', color: '#9BA3B4', border: '1px solid #2A354A', borderRadius: 6, padding: 7, fontSize: 11}}
                    />
                    <button
                      onClick={handleCopyPrompt}
                      style={{width: '100%', padding: '6px', background: '#0F172A', color: '#FFF', border: '1px solid #475569', borderRadius: 5, cursor: 'pointer', fontSize: 12}}
                    >
                      Copy Prompt to Clipboard
                    </button>
                  </div>
                )}

                <textarea
                  rows={4}
                  value={importJsonText}
                  onChange={(e) => setImportJsonText(e.target.value)}
                  placeholder="2. Paste JSON result from ChatGPT / Gemini here..."
                  style={{width: '100%', boxSizing: 'border-box', background: '#07090E', color: '#FFF', border: '1px solid #2A354A', borderRadius: 6, padding: 8, fontSize: 11}}
                />
                <button
                  onClick={handleImportJson}
                  disabled={isGeneratingScript}
                  style={{width: '100%', padding: '9px', background: '#38BDF8', color: '#0A0D14', fontWeight: 700, border: 'none', borderRadius: 6, cursor: 'pointer'}}
                >
                  {isGeneratingScript ? 'Importing...' : 'Import JSON & Create Episode'}
                </button>
              </div>
            )}

            {creationMode === 'api' && (
              <div style={{display: 'flex', flexDirection: 'column', gap: 8}}>
                <div style={{fontSize: 11, color: hasGeminiKey ? '#C8BFA7' : '#FCA5A5', lineHeight: 1.4}}>
                  {hasGeminiKey
                    ? `Ready (${maskedGeminiKey} • ${geminiModel}). Billed per token if paid billing is enabled.`
                    : 'No GEMINI_API_KEY saved yet.'}
                </div>
                {!hasGeminiKey && (
                  <button
                    onClick={() => setShowApiSettings(true)}
                    style={{width: '100%', padding: '7px', background: '#1E283B', color: '#F59E0B', border: '1px solid #F59E0B', borderRadius: 6, cursor: 'pointer', fontSize: 12, fontWeight: 600}}
                  >
                    + Enter & Save API Key
                  </button>
                )}
                <button
                  onClick={handleGenerateViaApi}
                  disabled={isGeneratingScript || !hasGeminiKey}
                  style={{
                    width: '100%',
                    padding: '9px',
                    background: hasGeminiKey ? '#F59E0B' : '#334155',
                    color: hasGeminiKey ? '#0A0D14' : '#94A3B8',
                    fontWeight: 700,
                    border: 'none',
                    borderRadius: 6,
                    cursor: hasGeminiKey ? 'pointer' : 'not-allowed',
                  }}
                >
                  {isGeneratingScript ? 'Generating via Gemini...' : `Generate ${sceneCount}-Scene AI Script`}
                </button>
              </div>
            )}
          </div>

          <div style={{background: '#131822', border: '1px solid #1E2738', borderRadius: 10, padding: 16}}>
            <h3 style={{margin: '0 0 10px', fontSize: 15, color: '#D49E35'}}>Episodes (เลือกตอนที่จะทำ)</h3>
            <div style={{display: 'flex', flexDirection: 'column', gap: 8, maxHeight: 260, overflowY: 'auto'}}>
              {episodes.map((ep) => (
                <button
                  key={ep.id}
                  onClick={() => setActiveEpId(ep.id)}
                  style={{
                    textAlign: 'left',
                    padding: '10px 12px',
                    borderRadius: 6,
                    cursor: 'pointer',
                    background: activeEpId === ep.id ? '#1E283B' : '#0D111A',
                    border: activeEpId === ep.id ? '1px solid #D49E35' : '1px solid #1E2738',
                    color: '#FFF',
                  }}
                >
                  <div style={{fontSize: 11, color: '#9BA3B4'}}>
                    {ep.id} • {ep.theme_id || 'mystery_25d'}
                  </div>
                  <div style={{fontSize: 14, fontWeight: 600}}>{ep.title}</div>
                </button>
              ))}
            </div>
          </div>

          <div style={{background: '#131822', border: '1px solid #1E2738', borderRadius: 10, padding: 16}}>
            <h3 style={{margin: '0 0 12px', fontSize: 15, color: '#D49E35'}}>4. Render &amp; Budget Settings (ตั้งค่างบ &amp; สั่งทำคลิป)</h3>

            <label style={{display: 'block', fontSize: 12, color: '#9BA3B4', marginBottom: 6}}>
              Budget & Production Tier (All Themes)
            </label>
            <select
              value={selectedBudgetTier}
              onChange={(e) => setSelectedBudgetTier(e.target.value)}
              style={{width: '100%', padding: 8, background: '#0A0D14', color: '#4ADE80', border: '1px solid #22C55E', borderRadius: 6, marginBottom: 8, fontWeight: 700, fontSize: 12}}
            >
              {budgetTiers.length > 0 ? (
                budgetTiers.map((tier) => (
                  <option key={tier.id} value={tier.id}>
                    {tier.name_th} ({tier.estimated_thb})
                  </option>
                ))
              ) : (
                <>
                  <option value="free_motion">ประหยัดสุด (0 - 0.20 บาท/คลิป)</option>
                  <option value="smart_ai_images">ภาพ AI คมชัด + Motion (~1 - 10 บาท/คลิป)</option>
                  <option value="hybrid_ai_video">Hybrid: วิดีโอ AI 2 ฉากสำคัญ (~18 - 25 บาท/คลิป)</option>
                  <option value="full_ai_cinema">จัดเต็ม: วิดีโอ AI ทุกฉาก (~67 - 500+ บาท/คลิป)</option>
                  <option value="comfyui_pinokio">Pinokio &gt; ComfyUI อัตโนมัติ (ฟรี 0฿ • การ์ดจอเครื่อง)</option>
                  <option value="google_flow">Google Flow (flow.google.com) — ส่งคิว Prompt &amp; นำคลิปมาตัด</option>
                </>
              )}
            </select>

            <div style={{background: '#0A0D14', border: '1px solid #223047', borderRadius: 6, padding: 10, marginBottom: 12}}>
              <div style={{fontSize: 12, fontWeight: 700, color: '#4ADE80', marginBottom: 4}}>
                งบประมาณ: {clipEstimate.cost}
              </div>
              <div style={{fontSize: 11, color: '#C8BFA7', lineHeight: 1.45}}>
                {activeTier ? activeTier.description_th : clipEstimate.outcome}
              </div>
              <div style={{fontSize: 11, color: '#38BDF8', marginTop: 5, lineHeight: 1.4}}>
                ผลลัพธ์: {clipEstimate.outcome}
              </div>
              {selectedBudgetTier === 'comfyui_pinokio' && (
                <div style={{marginTop: 8, paddingTop: 8, borderTop: '1px solid #1E2738', display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 6}}>
                  <span style={{fontSize: 11, color: comfyStatus.checked ? (comfyStatus.online ? '#4ADE80' : '#FCA5A5') : '#F59E0B'}}>
                    {comfyStatus.checked
                      ? comfyStatus.online
                        ? `ComfyUI Ready (${comfyStatus.checkpoints.length} models)`
                        : 'Offline — Start ComfyUI in Pinokio'
                      : `Target: ${comfyuiUrl}`}
                  </span>
                  <button
                    type="button"
                    onClick={() => handleCheckComfyui()}
                    disabled={isCheckingComfy}
                    style={{background: '#1E283B', color: '#38BDF8', border: '1px solid #38BDF8', borderRadius: 4, padding: '3px 8px', fontSize: 11, fontWeight: 700, cursor: 'pointer'}}
                  >
                    {isCheckingComfy ? 'Checking...' : 'Check ComfyUI'}
                  </button>
                </div>
              )}
              {selectedBudgetTier === 'google_flow' && (
                <div style={{marginTop: 10, paddingTop: 10, borderTop: '1px solid #1E2738', display: 'flex', flexDirection: 'column', gap: 8}}>
                  <div style={{display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontSize: 11}}>
                    <span style={{color: '#38BDF8', fontWeight: 800}}>🌊 Google Flow Studio Handoff</span>
                    <span style={{color: '#4ADE80', fontWeight: 700}}>
                      เชื่อมคลิปแล้ว {(currentScript?.scenes || []).filter((s) => s.video_src || s.image_src).length}/{currentScript?.scenes?.length || 0} ฉาก
                    </span>
                  </div>
                  <div style={{display: 'flex', flexDirection: 'column', gap: 6}}>
                    <button
                      type="button"
                      onClick={() => handleCopyGoogleFlowQueue('economy')}
                      disabled={!activeEpId || isCopyingFlow}
                      title="ระบบจะวิเคราะห์ให้อัตโนมัติว่าฉากไหนควรเป็นวิดีโอ (Hook/จุดเคลื่อนไหว/ไคลแมกซ์/ปิดตอน) และฉากไหนควรเป็นภาพนิ่ง + ซูม 105%->115%"
                      style={{
                        width: '100%',
                        background: copiedFlowMode === 'economy' ? '#14532D' : 'linear-gradient(135deg, #065F46 0%, #0E7490 100%)',
                        color: '#ECFDF5',
                        border: '1px solid #34D399',
                        borderRadius: 5,
                        padding: '7px 10px',
                        fontSize: 11.5,
                        fontWeight: 800,
                        cursor: 'pointer',
                      }}
                    >
                      {copiedFlowMode === 'economy'
                        ? '✓ Copied Prompt ประหยัดเครดิตแล้ว!'
                        : isCopyingFlow
                          ? 'กำลังวิเคราะห์ฉาก...'
                          : '1A. 💰 Copy Prompt แบบประหยัดเครดิต (ระบุ Video/Image ให้)'}
                    </button>
                    <div style={{display: 'flex', gap: 6, flexWrap: 'wrap'}}>
                      <button
                        type="button"
                        onClick={() => handleCopyGoogleFlowQueue('all_video')}
                        disabled={!activeEpId || isCopyingFlow}
                        style={{flex: '1 1 120px', background: copiedFlowMode === 'all_video' ? '#14532D' : '#1E283B', color: copiedFlowMode === 'all_video' ? '#BBF7D0' : '#38BDF8', border: '1px solid #38BDF8', borderRadius: 5, padding: '6px 8px', fontSize: 11, fontWeight: 700, cursor: 'pointer'}}
                      >
                        {copiedFlowMode === 'all_video' ? '✓ Copied All Video!' : '1B. Copy วิดีโอทุกฉาก'}
                      </button>
                      <button
                        type="button"
                        onClick={() => window.open('https://flow.google.com', '_blank', 'noopener,noreferrer')}
                        style={{flex: '1 1 110px', background: '#0F172A', color: '#FACC15', border: '1px solid #D49E35', borderRadius: 5, padding: '6px 8px', fontSize: 11, fontWeight: 700, cursor: 'pointer'}}
                      >
                        2. เปิด Google Flow ↗
                      </button>
                    </div>
                  </div>
                  <div style={{display: 'flex', gap: 6, flexWrap: 'wrap'}}>
                    {activeEpId && (
                      <button
                        type="button"
                        onClick={() => handleDownloadGoogleFlowQueue(lastFlowMode)}
                        style={{background: '#131822', color: '#C8BFA7', border: '1px solid #2A354A', borderRadius: 5, padding: '6px 9px', fontSize: 11, fontWeight: 600, cursor: 'pointer'}}
                      >
                        ⬇ ไฟล์คิว .txt
                      </button>
                    )}
                    <label
                      style={{
                        flex: 1,
                        textAlign: 'center',
                        background: '#0F2419',
                        color: '#4ADE80',
                        border: '1px solid #22C55E',
                        borderRadius: 5,
                        padding: '6px 8px',
                        fontSize: 11,
                        fontWeight: 700,
                        cursor: isBatchUploadingFlow ? 'wait' : 'pointer',
                      }}
                      title="เลือกไฟล์ .mp4 และ .png จาก Google Flow พร้อมกันหลายไฟล์ได้ทันที (ตั้งชื่อ scene_01, 02 หรือเรียงตามลำดับ)"
                    >
                      {isBatchUploadingFlow ? 'กำลังอัปโหลดไฟล์...' : '3. 📥 อัปโหลดคลิป/ภาพจาก Flow รวดเดียว (.MP4 / .PNG)'}
                      <input
                        type="file"
                        multiple
                        accept=".mp4,.mov,.webm,.png,.jpg,.jpeg,.webp"
                        style={{display: 'none'}}
                        onChange={(e) => {
                          if (e.target.files?.length) handleBatchFlowUpload(e.target.files);
                          e.target.value = '';
                        }}
                      />
                    </label>
                  </div>
                  <div style={{fontSize: 10.5, color: '#9BA3B4', lineHeight: 1.4}}>
                    ขั้นตอน: กด Copy คิว → เปิด flow.google.com เจนคลิป → กดอัปโหลดไฟล์ .mp4 กลับมา → กด <strong>▶ 4. Run Full Pipeline</strong> ด้านล่างเพื่อตัดรวมเสียง+ซับครับ
                  </div>
                  {flowQueuePreview && (
                    <textarea
                      readOnly
                      rows={6}
                      value={flowQueuePreview}
                      onFocus={(e) => e.target.select()}
                      style={{width: '100%', boxSizing: 'border-box', background: '#07090E', color: '#93C5FD', border: '1px solid #242E42', borderRadius: 5, padding: 6, fontSize: 10.5, lineHeight: 1.4}}
                    />
                  )}
                </div>
              )}
            </div>

            <label style={{display: 'block', fontSize: 12, color: '#9BA3B4', marginBottom: 6}}>Languages</label>
            <select
              value={selectedLangs}
              onChange={(e) => setSelectedLangs(e.target.value as 'both' | 'th' | 'en')}
              style={{width: '100%', padding: 8, background: '#0A0D14', color: '#FFF', border: '1px solid #2A354A', borderRadius: 6, marginBottom: 12}}
            >
              <option value="both">Both (TH + EN)</option>
              <option value="th">Thai Only (TH)</option>
              <option value="en">English Only (EN)</option>
            </select>

            <label style={{display: 'block', fontSize: 12, color: '#9BA3B4', marginBottom: 6}}>Aspect Ratios</label>
            <select
              value={selectedRatios}
              onChange={(e) => setSelectedRatios(e.target.value as 'both' | '16x9' | '9x16')}
              style={{width: '100%', padding: 8, background: '#0A0D14', color: '#FFF', border: '1px solid #2A354A', borderRadius: 6, marginBottom: 14}}
            >
              <option value="both">Both (16:9 + 9:16)</option>
              <option value="16x9">Landscape 16:9</option>
              <option value="9x16">Vertical 9:16</option>
            </select>

            <label style={{display: 'block', fontSize: 12, color: '#9BA3B4', marginBottom: 6}}>
              Subtitles (ฝังซับไตเติลในวิดีโอ)
            </label>
            <select
              value={embedSubtitles ? 'burn' : 'srt_only'}
              onChange={(e) => setEmbedSubtitles(e.target.value === 'burn')}
              style={{width: '100%', padding: 8, background: '#0A0D14', color: embedSubtitles ? '#4ADE80' : '#FACC15', border: '1px solid #2A354A', borderRadius: 6, marginBottom: 14, fontWeight: 600, fontSize: 12}}
            >
              <option value="burn">ฝังซับ Word-Pop ลงในวิดีโอ + ไฟล์ .srt (แนะนำ)</option>
              <option value="srt_only">ไม่ฝังซับในวิดีโอ (คลิปคลีน + ได้ไฟล์ .srt แยก)</option>
            </select>

            <button
              onClick={handleRunPipeline}
              disabled={!activeEpId || jobStatus === 'running'}
              style={{width: '100%', padding: '11px', background: '#C92A2A', color: '#FFF', fontWeight: 700, border: 'none', borderRadius: 6, cursor: 'pointer'}}
            >
              {jobStatus === 'running' ? '4. Pipeline Running...' : '▶ 4. Run Full Pipeline (สร้างเสียง/ภาพ/เรนเดอร์คลิป)'}
            </button>

            {jobLogs.length > 0 && (
              <pre style={{marginTop: 12, maxHeight: 180, overflow: 'auto', background: '#07090E', padding: 10, borderRadius: 6, fontSize: 11, color: '#C8BFA7'}}>
                {jobLogs.slice(-25).join('\n')}
              </pre>
            )}
          </div>
        </aside>

        {/* Main Panel: Bilingual Script, Pose/Prompt Editor, Per-Scene Upload & Previews */}
        <main style={{display: 'flex', flexDirection: 'column', gap: 20}}>
          <div style={{background: '#131822', border: '1px solid #1E2738', borderRadius: 10, padding: 20}}>
            <div style={{fontSize: 15, fontWeight: 700, color: '#D49E35', marginBottom: 10}}>
              3. Script, Visual Prompts &amp; Scene Editor (ตรวจสอบ/แก้บท พากย์ และไฟล์ภาพ-คลิป)
            </div>
            <div style={{display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 16}}>
              <div style={{display: 'flex', gap: 8}}>
                {(['th', 'en'] as const).map((l) => (
                  <button
                    key={l}
                    onClick={() => setActiveLangTab(l)}
                    style={{
                      padding: '8px 16px',
                      borderRadius: 6,
                      border: 'none',
                      cursor: 'pointer',
                      fontWeight: 700,
                      background: activeLangTab === l ? '#D49E35' : '#0A0D14',
                      color: activeLangTab === l ? '#0A0D14' : '#9BA3B4',
                    }}
                  >
                    {l === 'th' ? 'Thai Script (TH)' : 'English Script (EN)'}
                  </button>
                ))}
              </div>
              <div style={{display: 'flex', gap: 8, flexWrap: 'wrap', alignItems: 'center'}}>
                {currentScript && (
                  <>
                    <select
                      title="Background Music"
                      value={currentScript.bgm || 'investigation_loop'}
                      onChange={(e) => setCurrentScript({...currentScript, bgm: e.target.value})}
                      style={{background: '#0A0D14', color: '#C8BFA7', border: '1px solid #2A354A', padding: '7px 10px', borderRadius: 6, fontSize: 12}}
                    >
                      <option value="investigation_loop">BGM: Investigation</option>
                      <option value="dramatic_climax">BGM: Dramatic Climax</option>
                      <option value="creepy_ambient">BGM: Creepy Ambient</option>
                      {currentScript.bgm && !['investigation_loop', 'dramatic_climax', 'creepy_ambient'].includes(currentScript.bgm) && (
                        <option value={currentScript.bgm}>BGM: {currentScript.bgm}</option>
                      )}
                    </select>
                    <label
                      style={{background: '#0A0D14', color: '#9BA3B4', border: '1px solid #2A354A', padding: '7px 10px', borderRadius: 6, cursor: 'pointer', fontSize: 12}}
                      title="Upload custom BGM .mp3/.wav for this episode"
                    >
                      {isUploadingBgm ? 'Uploading...' : 'Upload BGM'}
                      <input
                        type="file"
                        accept=".mp3,.wav,.m4a,.ogg"
                        style={{display: 'none'}}
                        onChange={(e) => {
                          const f = e.target.files?.[0];
                          if (f) handleBgmUpload(f);
                          e.target.value = '';
                        }}
                      />
                    </label>
                    <button
                      type="button"
                      onClick={handleHumanizeScript}
                      disabled={isHumanizing}
                      title="ปรับภาษาให้เป็นธรรมชาติเหมือนคนพูด (ใช้ Gemini Text API เสียค่า API เล็กน้อย)"
                      style={{background: '#172554', color: '#93C5FD', border: '1px solid #3B82F6', padding: '7px 12px', borderRadius: 6, cursor: 'pointer', fontWeight: 700, fontSize: 12}}
                    >
                      {isHumanizing ? 'Humanizing...' : 'Humanize Script (Gemini API)'}
                    </button>
                  </>
                )}
                <button
                  onClick={handleSaveScripts}
                  style={{background: '#1E283B', color: '#FFF', border: '1px solid #D49E35', padding: '8px 16px', borderRadius: 6, cursor: 'pointer', fontWeight: 600}}
                >
                  3. Save Script Changes (บันทึกบท)
                </button>
              </div>
            </div>

            {currentScript ? (
              <div style={{display: 'flex', flexDirection: 'column', gap: 14}}>
                <div style={{display: 'grid', gridTemplateColumns: '1fr 1fr 220px', gap: 10}}>
                  <div>
                    <label style={{display: 'block', fontSize: 11, color: '#9BA3B4', marginBottom: 4}}>
                      พาดหัวหลักหน้าปก (Cover Title)
                    </label>
                    <input
                      value={currentScript.cover?.title || ''}
                      onChange={(e) => setCurrentScript({...currentScript, cover: {...currentScript.cover, title: e.target.value}})}
                      placeholder="พาดหัวหลักบนหน้าปก..."
                      style={{width: '100%', boxSizing: 'border-box', padding: 9, background: '#0A0D14', color: '#FFF', border: '1px solid #2A354A', borderRadius: 6}}
                    />
                  </div>
                  <div>
                    <label style={{display: 'block', fontSize: 11, color: '#9BA3B4', marginBottom: 4}}>
                      พาดหัวรองหน้าปก (Cover Subtitle)
                    </label>
                    <input
                      value={currentScript.cover?.subtitle || ''}
                      onChange={(e) => setCurrentScript({...currentScript, cover: {...currentScript.cover, subtitle: e.target.value}})}
                      placeholder="คำโปรยรองบนปก..."
                      style={{width: '100%', boxSizing: 'border-box', padding: 9, background: '#0A0D14', color: '#FFF', border: '1px solid #2A354A', borderRadius: 6}}
                    />
                  </div>
                  <div>
                    <label style={{display: 'block', fontSize: 11, color: '#9BA3B4', marginBottom: 4}}>
                      ป้ายแท็กมุมปก (Badge)
                    </label>
                    <input
                      value={currentScript.cover?.topic_badge || ''}
                      onChange={(e) => setCurrentScript({...currentScript, cover: {...currentScript.cover, topic_badge: e.target.value}})}
                      placeholder="Badge"
                      style={{width: '100%', boxSizing: 'border-box', padding: 9, background: '#0A0D14', color: '#FFF', border: '1px solid #2A354A', borderRadius: 6}}
                    />
                  </div>
                </div>

                {/* Typography & Text Customization Panel (Subtitles + Headlines) */}
                {(() => {
                  const ts = currentScript.text_style || {};
                  const subFontObj = FONT_CHOICES.find((f) => f.id === (ts.subtitle_font || 'default')) || FONT_CHOICES[0];
                  const headFontObj = FONT_CHOICES.find((f) => f.id === (ts.headline_font || 'default')) || FONT_CHOICES[0];
                  const subScale = SIZE_CHOICES.find((s) => s.id === (ts.subtitle_size || 'md'))?.scale || 1;
                  const headScale = SIZE_CHOICES.find((s) => s.id === (ts.headline_size || 'md'))?.scale || 1;
                  const subBgMode = ts.subtitle_bg_mode || 'theme';
                  return (
                    <div style={{background: '#0A0D14', border: '1px solid #26334A', borderRadius: 8, padding: 14}}>
                      <div style={{display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 8, marginBottom: 10}}>
                        <div style={{fontSize: 13, fontWeight: 700, color: '#38BDF8'}}>
                          🔤 ปรับแต่งฟอนต์ สี และสไตล์ ซับไตเติล + พาดหัว (Subtitle &amp; Headline Studio)
                        </div>
                        <div style={{display: 'flex', gap: 6}}>
                          <button
                            type="button"
                            onClick={syncTextStyleBothLangs}
                            style={{background: '#172554', color: '#93C5FD', border: '1px solid #3B82F6', borderRadius: 5, padding: '4px 10px', fontSize: 11, fontWeight: 700, cursor: 'pointer'}}
                          >
                            🌐 ใช้สไตล์นี้กับทั้ง TH + EN
                          </button>
                          <button
                            type="button"
                            onClick={() => setCurrentScript({...currentScript, text_style: {}})}
                            style={{background: '#1E283B', color: '#CBD5E1', border: '1px solid #334155', borderRadius: 5, padding: '4px 10px', fontSize: 11, cursor: 'pointer'}}
                          >
                            รีเซ็ตค่าธีมเดิม
                          </button>
                        </div>
                      </div>

                      <div style={{display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(280px, 1fr))', gap: 12, marginBottom: 12}}>
                        {/* Subtitles Style Controls */}
                        <div style={{background: '#131822', border: '1px solid #1E2738', borderRadius: 6, padding: 10}}>
                          <div style={{fontSize: 12, fontWeight: 700, color: '#FDE68A', marginBottom: 8}}>
                            💬 ซับไตเติล (Word-Pop Subtitles)
                          </div>
                          <div style={{display: 'grid', gridTemplateColumns: '1fr 115px', gap: 8, marginBottom: 8}}>
                            <select
                              value={ts.subtitle_font || 'default'}
                              onChange={(e) => updateTextStyle({subtitle_font: e.target.value})}
                              style={{background: '#0A0D14', color: '#FFF', border: '1px solid #2A354A', borderRadius: 5, padding: '6px 8px', fontSize: 12}}
                            >
                              {FONT_CHOICES.map((f) => (
                                <option key={f.id} value={f.id}>{f.label}</option>
                              ))}
                            </select>
                            <select
                              value={ts.subtitle_size || 'md'}
                              onChange={(e) => updateTextStyle({subtitle_size: e.target.value as TextStyleConfig['subtitle_size']})}
                              style={{background: '#0A0D14', color: '#FFF', border: '1px solid #2A354A', borderRadius: 5, padding: '6px 8px', fontSize: 12}}
                            >
                              {SIZE_CHOICES.map((s) => (
                                <option key={s.id} value={s.id}>{s.label}</option>
                              ))}
                            </select>
                          </div>
                          <div style={{display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8, marginBottom: 8}}>
                            <select
                              value={subBgMode}
                              onChange={(e) => updateTextStyle({subtitle_bg_mode: e.target.value as TextStyleConfig['subtitle_bg_mode']})}
                              style={{background: '#0A0D14', color: '#E2E8F0', border: '1px solid #2A354A', borderRadius: 5, padding: '6px 8px', fontSize: 11.5}}
                            >
                              <option value="theme">กรอบ: ตามธีม</option>
                              <option value="dark">กรอบ: พื้นดำโปร่งแสง</option>
                              <option value="light">กรอบ: พื้นขาวตัวเข้ม</option>
                              <option value="outline">กรอบ: ไม่มีพื้น + ขอบดำหนา</option>
                              <option value="none">กรอบ: โปร่งใส + เงา</option>
                            </select>
                            <select
                              value={ts.subtitle_position || 'bottom'}
                              onChange={(e) => updateTextStyle({subtitle_position: e.target.value as TextStyleConfig['subtitle_position']})}
                              style={{background: '#0A0D14', color: '#E2E8F0', border: '1px solid #2A354A', borderRadius: 5, padding: '6px 8px', fontSize: 11.5}}
                            >
                              <option value="bottom">ตำแหน่ง: ด้านล่าง (มาตรฐาน)</option>
                              <option value="center">ตำแหน่ง: กลางจอ</option>
                              <option value="top">ตำแหน่ง: ด้านบน</option>
                            </select>
                          </div>
                          <div style={{display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap', fontSize: 11, color: '#9BA3B4'}}>
                            <label style={{display: 'flex', alignItems: 'center', gap: 4}}>
                              สีตัวอักษร:
                              <input
                                type="color"
                                value={ts.subtitle_color || '#FFFFFF'}
                                onChange={(e) => updateTextStyle({subtitle_color: e.target.value})}
                                style={{width: 26, height: 22, padding: 0, border: 'none', background: 'transparent', cursor: 'pointer'}}
                              />
                              {ts.subtitle_color && (
                                <button type="button" onClick={() => updateTextStyle({subtitle_color: ''})} style={{background: 'none', border: 'none', color: '#64748B', cursor: 'pointer', fontSize: 10}}>✕</button>
                              )}
                            </label>
                            <label style={{display: 'flex', alignItems: 'center', gap: 4}}>
                              สีคำไฮไลต์:
                              <input
                                type="color"
                                value={ts.subtitle_active_color || '#FACC15'}
                                onChange={(e) => updateTextStyle({subtitle_active_color: e.target.value})}
                                style={{width: 26, height: 22, padding: 0, border: 'none', background: 'transparent', cursor: 'pointer'}}
                              />
                              {ts.subtitle_active_color && (
                                <button type="button" onClick={() => updateTextStyle({subtitle_active_color: ''})} style={{background: 'none', border: 'none', color: '#64748B', cursor: 'pointer', fontSize: 10}}>✕</button>
                              )}
                            </label>
                          </div>
                        </div>

                        {/* Headlines Style Controls */}
                        <div style={{background: '#131822', border: '1px solid #1E2738', borderRadius: 6, padding: 10}}>
                          <div style={{fontSize: 12, fontWeight: 700, color: '#FDE68A', marginBottom: 8}}>
                            🏷 พาดหัวบนคลิป &amp; หน้าปก (Headlines)
                          </div>
                          <div style={{display: 'grid', gridTemplateColumns: '1fr 115px', gap: 8, marginBottom: 8}}>
                            <select
                              value={ts.headline_font || 'default'}
                              onChange={(e) => updateTextStyle({headline_font: e.target.value})}
                              style={{background: '#0A0D14', color: '#FFF', border: '1px solid #2A354A', borderRadius: 5, padding: '6px 8px', fontSize: 12}}
                            >
                              {FONT_CHOICES.map((f) => (
                                <option key={f.id} value={f.id}>{f.label}</option>
                              ))}
                            </select>
                            <select
                              value={ts.headline_size || 'md'}
                              onChange={(e) => updateTextStyle({headline_size: e.target.value as TextStyleConfig['headline_size']})}
                              style={{background: '#0A0D14', color: '#FFF', border: '1px solid #2A354A', borderRadius: 5, padding: '6px 8px', fontSize: 12}}
                            >
                              {SIZE_CHOICES.map((s) => (
                                <option key={s.id} value={s.id}>{s.label}</option>
                              ))}
                            </select>
                          </div>
                          <div style={{display: 'flex', alignItems: 'center', gap: 12, flexWrap: 'wrap', fontSize: 11, color: '#9BA3B4', marginBottom: 8}}>
                            <label style={{display: 'flex', alignItems: 'center', gap: 4}}>
                              สีตัวอักษรพาดหัว:
                              <input
                                type="color"
                                value={ts.headline_color || '#FDE047'}
                                onChange={(e) => updateTextStyle({headline_color: e.target.value})}
                                style={{width: 26, height: 22, padding: 0, border: 'none', background: 'transparent', cursor: 'pointer'}}
                              />
                              {ts.headline_color && (
                                <button type="button" onClick={() => updateTextStyle({headline_color: ''})} style={{background: 'none', border: 'none', color: '#64748B', cursor: 'pointer', fontSize: 10}}>✕</button>
                              )}
                            </label>
                            <label style={{display: 'flex', alignItems: 'center', gap: 4}}>
                              สีพื้นหลังป้ายพาดหัว:
                              <input
                                type="color"
                                value={ts.headline_bg_color || '#111827'}
                                onChange={(e) => updateTextStyle({headline_bg_color: e.target.value})}
                                style={{width: 26, height: 22, padding: 0, border: 'none', background: 'transparent', cursor: 'pointer'}}
                              />
                              {ts.headline_bg_color && (
                                <button type="button" onClick={() => updateTextStyle({headline_bg_color: ''})} style={{background: 'none', border: 'none', color: '#64748B', cursor: 'pointer', fontSize: 10}}>✕</button>
                              )}
                            </label>
                          </div>
                          <div style={{fontSize: 10.5, color: '#64748B'}}>
                            * ข้อความพาดหัวแต่ละฉาก แก้ไขได้ที่ช่อง <strong>&ldquo;พาดหัวบนฉาก&rdquo;</strong> ในการ์ด SCENE ด้านล่าง
                          </div>
                        </div>
                      </div>

                      {/* Live Font & Style Preview */}
                      <div style={{background: 'linear-gradient(135deg, #0F172A 0%, #1E293B 100%)', borderRadius: 6, padding: '10px 14px', display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 12}}>
                        <div
                          style={{
                            fontFamily: headFontObj.css,
                            fontSize: Math.round(16 * headScale),
                            fontWeight: 800,
                            color: ts.headline_color || '#FDE047',
                            background: ts.headline_bg_color || 'rgba(15, 23, 42, 0.9)',
                            borderLeft: '4px solid #D49E35',
                            padding: '5px 12px',
                            borderRadius: 6,
                          }}
                        >
                          {currentScript.scenes?.[0]?.on_screen_keyword || currentScript.cover?.title || 'ตัวอย่างพาดหัว Headline'}
                        </div>
                        <div
                          style={{
                            fontFamily: subFontObj.css,
                            fontSize: Math.round(15 * subScale),
                            fontWeight: 800,
                            color: ts.subtitle_color || (subBgMode === 'light' ? '#141414' : '#FFFFFF'),
                            background:
                              subBgMode === 'light'
                                ? '#FFFFFF'
                                : subBgMode === 'outline' || subBgMode === 'none'
                                  ? 'transparent'
                                  : 'rgba(10, 13, 20, 0.9)',
                            padding: '5px 12px',
                            borderRadius: 8,
                            border: subBgMode === 'light' ? '2px solid #141414' : subBgMode === 'dark' || subBgMode === 'theme' ? '1px solid rgba(255,255,255,0.2)' : 'none',
                            textShadow: subBgMode === 'outline' ? '0 2px 0 #000, -1px -1px 0 #000, 1px -1px 0 #000' : 'none',
                          }}
                        >
                          ตัวอย่างซับไตเติล{' '}
                          <span style={{color: ts.subtitle_active_color || '#FACC15'}}>Word-Pop</span>
                        </div>
                      </div>
                    </div>
                  );
                })()}

                {currentScript.scenes.map((sc, idx) => (
                  <div key={sc.id} style={{background: '#0B0F17', border: '1px solid #20293A', borderRadius: 8, padding: 14}}>
                    <div style={{display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 10, flexWrap: 'wrap', gap: 8}}>
                      <div style={{display: 'flex', alignItems: 'center', gap: 10}}>
                        <span style={{color: '#D49E35', fontWeight: 700, fontSize: 13}}>
                          SCENE {sc.id}
                        </span>
                        {currentScript.scenes.length > 1 && (
                          <button
                            type="button"
                            onClick={() => removeScene(idx)}
                            title="ลบ Scene นี้ (หากมีบทพากย์หรือข้อความขึ้นจอ ระบบจะถามก่อนว่าต้องการย้ายไป Scene ถัดไปหรือไม่)"
                            style={{background: '#2B151A', color: '#FCA5A5', border: '1px solid #7F1D1D', borderRadius: 4, padding: '2px 8px', fontSize: 11, fontWeight: 600, cursor: 'pointer'}}
                          >
                            ลบ Scene
                          </button>
                        )}
                      </div>
                      <div style={{display: 'flex', gap: 8, flexWrap: 'wrap', alignItems: 'center'}}>
                        <select
                          title="Scene Type Override"
                          value={sc.scene_type || ''}
                          onChange={(e) => {
                            const nextOverride = e.target.value || undefined;
                            const effThemeId = nextOverride || selectedThemeId;
                            const themeObj = themes.find((t) => t.theme_id === effThemeId);
                            const formattedPrompt = formatThemedVisualPrompt({
                              rawPrompt: sc.visual_prompt,
                              theme: themeObj,
                              themeId: effThemeId,
                              sceneId: sc.id,
                              sceneIndex: idx,
                              totalScenes: currentScript.scenes.length,
                            });
                            updateScene(idx, {scene_type: nextOverride, visual_prompt: formattedPrompt});
                          }}
                          style={{background: '#131822', color: '#38BDF8', border: '1px solid #2A354A', borderRadius: 4, padding: '4px 8px', fontSize: 12}}
                        >
                          <option value="">Theme Default ({selectedThemeId})</option>
                          {themes.map((t) => (
                            <option key={t.theme_id} value={t.theme_id}>
                              Override: {t.theme_id}
                            </option>
                          ))}
                        </select>

                        <select
                          title="Character Pose (Stick Figure)"
                          value={sc.character_pose || 'explain'}
                          onChange={(e) => updateScene(idx, {character_pose: e.target.value})}
                          style={{background: '#131822', color: '#F59E0B', border: '1px solid #2A354A', borderRadius: 4, padding: '4px 8px', fontSize: 12}}
                        >
                          {POSE_KEYS.map((p) => <option key={p} value={p}>Pose: {p}</option>)}
                        </select>

                        {(sc.scene_type || selectedThemeId) === 'stick_horror' && (
                          <select
                            title="Style Block Preset (เฉพาะธีม stick_horror: ปัจจุบันหลอน / ไทยโบราณ / ความทรงจำอบอุ่น)"
                            value={sc.style_preset || ''}
                            onChange={(e) => {
                              const nextPreset = e.target.value || undefined;
                              const effThemeId = sc.scene_type || selectedThemeId;
                              const themeObj = themes.find((t) => t.theme_id === effThemeId);
                              const formattedPrompt = formatThemedVisualPrompt({
                                rawPrompt: sc.visual_prompt,
                                theme: themeObj,
                                themeId: effThemeId,
                                sceneId: sc.id,
                                sceneIndex: idx,
                                totalScenes: currentScript.scenes.length,
                                stylePreset: nextPreset || '',
                              });
                              updateScene(idx, {style_preset: nextPreset, visual_prompt: formattedPrompt});
                            }}
                            style={{background: '#131822', color: '#D9F99D', border: '1px solid #2A354A', borderRadius: 4, padding: '4px 8px', fontSize: 12}}
                          >
                            <option value="">Style: Default</option>
                            <option value="modern_haunting">ปัจจุบัน หลอน (Dark Teal)</option>
                            <option value="thai_mural">อดีต ไทยโบราณ (Sepia Mural)</option>
                            <option value="warm_memory">ความทรงจำอบอุ่น (Warm Memory)</option>
                          </select>
                        )}

                        <select
                          title="Prop Icon (Stick Figure)"
                          value={sc.prop_icon || ''}
                          onChange={(e) => updateScene(idx, {prop_icon: e.target.value || undefined})}
                          style={{background: '#131822', color: '#C8BFA7', border: '1px solid #2A354A', borderRadius: 4, padding: '4px 8px', fontSize: 12}}
                        >
                          {PROP_KEYS.map((p) => <option key={p || 'auto'} value={p}>Prop: {p || 'auto'}</option>)}
                        </select>

                        <select
                          value={sc.camera_movement || 'zoom_slow_in'}
                          onChange={(e) => updateScene(idx, {camera_movement: e.target.value as Scene['camera_movement']})}
                          style={{background: '#131822', color: '#FFF', border: '1px solid #2A354A', borderRadius: 4, padding: '4px 8px', fontSize: 12}}
                        >
                          {CAM_KEYS.map((c) => <option key={c} value={c}>{c}</option>)}
                        </select>

                        <select
                          value={sc.sfx_cue || 'impact_sub'}
                          onChange={(e) => updateScene(idx, {sfx_cue: e.target.value})}
                          style={{background: '#131822', color: '#FFF', border: '1px solid #2A354A', borderRadius: 4, padding: '4px 8px', fontSize: 12}}
                        >
                          {SFX_KEYS.map((s) => <option key={s} value={s}>{s}</option>)}
                        </select>

                        <input
                          value={sc.on_screen_keyword || ''}
                          onChange={(e) => updateScene(idx, {on_screen_keyword: e.target.value})}
                          placeholder="พาดหัวบนฉาก (Headline)"
                          title="ข้อความพาดหัว / Keyword ที่ขึ้นบนฉากนี้"
                          style={{background: '#131822', color: '#D49E35', border: '1px solid #2A354A', borderRadius: 4, padding: '4px 8px', fontSize: 12, width: 200}}
                        />
                      </div>
                    </div>

                    <label style={{display: 'block', fontSize: 11, color: '#9BA3B4', marginBottom: 4}}>บทพากย์ &amp; ซับไตเติล (Narration / Subtitle Text)</label>
                    <textarea
                      rows={2}
                      value={sc.narration}
                      onChange={(e) => updateScene(idx, {narration: e.target.value})}
                      style={{width: '100%', boxSizing: 'border-box', background: '#07090E', color: '#FFF', border: '1px solid #242E42', borderRadius: 6, padding: 8, fontSize: 14, marginBottom: 8}}
                    />

                    <div style={{display: 'grid', gridTemplateColumns: '1fr auto', gap: 10, alignItems: 'end'}}>
                      <div>
                        <div style={{display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 4}}>
                          <label style={{fontSize: 11, color: '#9BA3B4'}}>
                            Visual / AI Video Prompt{' '}
                            <span style={{color: '#D49E35', fontWeight: 600}}>
                              ({sc.scene_type || selectedThemeId} • Gemini Continuity Ready)
                            </span>
                          </label>
                          <button
                            type="button"
                            onClick={() => handleCopyScenePrompt(sc.id, sc.visual_prompt || '')}
                            style={{
                              background: copiedSceneKey === `${activeLangTab}_${sc.id}` ? '#166534' : '#1E283B',
                              color: copiedSceneKey === `${activeLangTab}_${sc.id}` ? '#BBF7D0' : '#38BDF8',
                              border: '1px solid #2A354A',
                              borderRadius: 4,
                              padding: '2px 8px',
                              fontSize: 11,
                              fontWeight: 600,
                              cursor: 'pointer',
                            }}
                          >
                            {copiedSceneKey === `${activeLangTab}_${sc.id}` ? 'Copied!' : 'Copy Prompt (Gemini)'}
                          </button>
                        </div>
                        <textarea
                          rows={5}
                          value={sc.visual_prompt || ''}
                          onChange={(e) => updateScene(idx, {visual_prompt: e.target.value})}
                          placeholder="Describe scene visuals or AI video motion..."
                          style={{width: '100%', boxSizing: 'border-box', background: '#07090E', color: '#C8BFA7', border: '1px solid #242E42', borderRadius: 6, padding: '7px 9px', fontSize: 12, lineHeight: 1.45, fontFamily: 'inherit'}}
                        />
                        <div style={{marginTop: 6, display: 'flex', flexDirection: 'column', gap: 5}}>
                          <div style={{display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap'}}>
                            <span style={{fontSize: 11, color: '#9BA3B4'}}>Negative Prompt:</span>
                            <input
                              value={sc.negative_prompt || ''}
                              onChange={(e) => updateScene(idx, {negative_prompt: e.target.value})}
                              placeholder="Optional exclusions (e.g. head, face, blood, gore, amulet...)"
                              style={{flex: '1 1 240px', background: '#07090E', color: '#FCA5A5', border: '1px solid #2A354A', borderRadius: 5, padding: '4px 8px', fontSize: 11.5}}
                            />
                          </div>
                          <div style={{display: 'flex', gap: 5, flexWrap: 'wrap'}}>
                            {NEGATIVE_QUICK_TAGS.map((tag) => (
                              <button
                                key={tag.label}
                                type="button"
                                onClick={() => appendNegativeTag(idx, tag.token)}
                                style={{background: '#181E2B', color: '#CBD5E1', border: '1px solid #2A354A', borderRadius: 99, padding: '2px 8px', fontSize: 10.5, cursor: 'pointer'}}
                              >
                                {tag.label}
                              </button>
                            ))}
                          </div>
                        </div>
                      </div>

                      <label
                        style={{
                          background: '#1E283B',
                          color: '#FFF',
                          border: '1px solid #38BDF8',
                          padding: '7px 12px',
                          borderRadius: 6,
                          fontSize: 12,
                          fontWeight: 600,
                          cursor: 'pointer',
                          whiteSpace: 'nowrap',
                        }}
                      >
                        {uploadingSceneId === sc.id ? 'Uploading...' : 'Upload .MP4 / .PNG'}
                        <input
                          type="file"
                          accept=".mp4,.mov,.webm,.png,.jpg,.jpeg,.webp"
                          style={{display: 'none'}}
                          onChange={(e) => {
                            const f = e.target.files?.[0];
                            if (f) handleSceneUpload(sc.id, f);
                            e.target.value = '';
                          }}
                        />
                      </label>
                    </div>

                    {(sc.video_src || sc.image_src) && (
                      <div style={{marginTop: 8, fontSize: 11, color: '#38BDF8'}}>
                        Attached Asset: {sc.video_src ? `Video (${sc.video_src})` : `Image (${sc.image_src})`}
                      </div>
                    )}
                  </div>
                ))}

                <button
                  onClick={addScene}
                  style={{alignSelf: 'flex-start', background: '#1E283B', color: '#D49E35', border: '1px dashed #D49E35', padding: '9px 18px', borderRadius: 6, cursor: 'pointer', fontWeight: 700, fontSize: 13}}
                >
                  + Add Scene ({currentScript.scenes.length} total)
                </button>
              </div>
            ) : (
              <p style={{color: '#9BA3B4'}}>Select or create an episode to edit its bilingual script.</p>
            )}
          </div>

          {/* Output Previews */}
          <div style={{background: '#131822', border: '1px solid #1E2738', borderRadius: 10, padding: 20}}>
            <div style={{display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 14, flexWrap: 'wrap', gap: 10}}>
              <h3 style={{margin: 0, fontSize: 16, color: '#D49E35'}}>5. Rendered Outputs, Audio Previews &amp; Publish Pack (ตรวจงาน &amp; โหลดไฟล์ลงช่อง)</h3>
              {epFiles.includes('publish_pack.md') && (
                <a
                  href={`/outputs/${activeEpId}/publish_pack.md`}
                  download
                  style={{background: '#14532D', color: '#BBF7D0', border: '1px solid #22C55E', padding: '6px 12px', borderRadius: 6, fontSize: 12, fontWeight: 700, textDecoration: 'none'}}
                >
                  Download publish_pack.md (A/B Titles &amp; Credits)
                </a>
              )}
            </div>

            {currentScript && effectivePostPack && (
              <div style={{background: '#0A0D14', border: '1px solid #D49E35', borderRadius: 10, padding: 16, marginBottom: 18}}>
                <div style={{display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 8, marginBottom: 12}}>
                  <div>
                    <div style={{fontSize: 14, fontWeight: 800, color: '#FDE68A'}}>
                      📣 Title &amp; Caption สำหรับเวลาโพสต์ ({activeLangTab.toUpperCase()})
                    </div>
                    <div style={{fontSize: 11.5, color: '#9BA3B4', marginTop: 2}}>
                      เลือก/แก้ชื่อคลิปและแคปชันพร้อมแฮชแท็ก แล้วกด Copy ไปวางตอนลง TikTok / YouTube / Reels ได้เลย
                    </div>
                  </div>
                  <div style={{display: 'flex', gap: 6, flexWrap: 'wrap'}}>
                    <button
                      type="button"
                      onClick={() => handlePostCopyAction('free')}
                      disabled={isGeneratingPostCopy}
                      style={{background: '#0F2419', color: '#4ADE80', border: '1px solid #22C55E', borderRadius: 6, padding: '6px 10px', fontSize: 11.5, fontWeight: 700, cursor: 'pointer'}}
                    >
                      ✨ สร้างใหม่ฟรี (0฿)
                    </button>
                    <button
                      type="button"
                      onClick={() => handlePostCopyAction('gemini')}
                      disabled={isGeneratingPostCopy}
                      style={{background: '#1E283B', color: '#38BDF8', border: '1px solid #38BDF8', borderRadius: 6, padding: '6px 10px', fontSize: 11.5, fontWeight: 700, cursor: 'pointer'}}
                    >
                      {isGeneratingPostCopy ? 'กำลังคิด...' : '⚡ ให้ Gemini คิดให้ไวรัล'}
                    </button>
                    <button
                      type="button"
                      onClick={() => handlePostCopyAction('save')}
                      disabled={isGeneratingPostCopy}
                      style={{background: '#2B2212', color: '#FDE68A', border: '1px solid #D49E35', borderRadius: 6, padding: '6px 10px', fontSize: 11.5, fontWeight: 700, cursor: 'pointer'}}
                    >
                      💾 บันทึก
                    </button>
                  </div>
                </div>

                <div style={{marginBottom: 12}}>
                  <div style={{fontSize: 11.5, color: '#9BA3B4', marginBottom: 6}}>
                    ตัวเลือก Title (คลิกเพื่อเลือกใช้):
                  </div>
                  <div style={{display: 'flex', gap: 6, flexWrap: 'wrap', marginBottom: 8}}>
                    {effectivePostPack.ab_titles.map((t, idx) => {
                      const isPicked = effectivePostPack.post_title === t;
                      const label = idx === 0 ? 'A (หลัก)' : idx === 1 ? 'B (ชวนสงสัย)' : 'C (หักมุม)';
                      return (
                        <button
                          key={`${idx}-${t}`}
                          type="button"
                          onClick={() => setCurrentScript({...currentScript, post_title: t})}
                          style={{
                            textAlign: 'left',
                            background: isPicked ? '#3B2F15' : '#131822',
                            color: isPicked ? '#FDE68A' : '#CBD5E1',
                            border: `1px solid ${isPicked ? '#D49E35' : '#242E42'}`,
                            borderRadius: 6,
                            padding: '5px 10px',
                            fontSize: 11.5,
                            cursor: 'pointer',
                          }}
                        >
                          <strong style={{color: '#D49E35'}}>{label}:</strong> {t}
                        </button>
                      );
                    })}
                  </div>
                  <div style={{display: 'flex', gap: 8, alignItems: 'center'}}>
                    <input
                      type="text"
                      value={currentScript.post_title ?? effectivePostPack.post_title}
                      onChange={(e) => setCurrentScript({...currentScript, post_title: e.target.value})}
                      placeholder="ชื่อคลิปสำหรับโพสต์ (Title)..."
                      style={{flex: 1, background: '#131822', color: '#F3EFE0', border: '1px solid #2A3548', borderRadius: 6, padding: '8px 10px', fontSize: 13, fontWeight: 700}}
                    />
                    <button
                      type="button"
                      onClick={() => handleCopyPostText('title')}
                      style={{
                        background: copiedPostKey === 'title' ? '#14532D' : '#1E283B',
                        color: copiedPostKey === 'title' ? '#BBF7D0' : '#E2E8F0',
                        border: '1px solid #38BDF8',
                        borderRadius: 6,
                        padding: '8px 12px',
                        fontSize: 12,
                        fontWeight: 700,
                        cursor: 'pointer',
                        whiteSpace: 'nowrap',
                      }}
                    >
                      {copiedPostKey === 'title' ? '✓ คัดลอก Title แล้ว' : '📋 Copy Title'}
                    </button>
                  </div>
                </div>

                <div>
                  <div style={{display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 6, flexWrap: 'wrap', gap: 6}}>
                    <div style={{display: 'flex', gap: 6}}>
                      <button
                        type="button"
                        onClick={() => setPostPlatformMode('short')}
                        style={{
                          background: postPlatformMode === 'short' ? '#0E7490' : '#131822',
                          color: postPlatformMode === 'short' ? '#FFFFFF' : '#9BA3B4',
                          border: '1px solid #2A3548',
                          borderRadius: 5,
                          padding: '4px 10px',
                          fontSize: 11.5,
                          fontWeight: 700,
                          cursor: 'pointer',
                        }}
                      >
                        📱 Caption สั้น (TikTok / Reels / Shorts)
                      </button>
                      <button
                        type="button"
                        onClick={() => setPostPlatformMode('youtube')}
                        style={{
                          background: postPlatformMode === 'youtube' ? '#991B1B' : '#131822',
                          color: postPlatformMode === 'youtube' ? '#FFFFFF' : '#9BA3B4',
                          border: '1px solid #2A3548',
                          borderRadius: 5,
                          padding: '4px 10px',
                          fontSize: 11.5,
                          fontWeight: 700,
                          cursor: 'pointer',
                        }}
                      >
                        ▶ YouTube Description (ยาว + แหล่งอ้างอิง)
                      </button>
                    </div>
                  </div>
                  <textarea
                    rows={postPlatformMode === 'youtube' ? 6 : 4}
                    value={
                      postPlatformMode === 'youtube'
                        ? (currentScript.youtube_description ?? activeYoutubeDesc)
                        : (currentScript.post_caption ?? effectivePostPack.post_caption)
                    }
                    onChange={(e) => {
                      if (postPlatformMode === 'youtube') {
                        setCurrentScript({...currentScript, youtube_description: e.target.value});
                      } else {
                        setCurrentScript({...currentScript, post_caption: e.target.value});
                      }
                    }}
                    style={{
                      width: '100%',
                      boxSizing: 'border-box',
                      background: '#131822',
                      color: '#E2E8F0',
                      border: '1px solid #2A3548',
                      borderRadius: 6,
                      padding: 10,
                      fontSize: 12.5,
                      lineHeight: 1.5,
                      resize: 'vertical',
                      marginBottom: 8,
                    }}
                  />
                  <div style={{display: 'flex', gap: 8, alignItems: 'center', flexWrap: 'wrap'}}>
                    <input
                      type="text"
                      value={currentScript.post_hashtags ?? effectivePostPack.post_hashtags}
                      onChange={(e) => setCurrentScript({...currentScript, post_hashtags: e.target.value})}
                      placeholder="#Hashtags..."
                      style={{flex: '1 1 260px', background: '#131822', color: '#93C5FD', border: '1px solid #2A3548', borderRadius: 6, padding: '7px 10px', fontSize: 12}}
                    />
                    <button
                      type="button"
                      onClick={() => handleCopyPostText('caption')}
                      style={{
                        background: copiedPostKey === 'caption' ? '#14532D' : '#1E283B',
                        color: copiedPostKey === 'caption' ? '#BBF7D0' : '#38BDF8',
                        border: '1px solid #38BDF8',
                        borderRadius: 6,
                        padding: '7px 12px',
                        fontSize: 12,
                        fontWeight: 700,
                        cursor: 'pointer',
                      }}
                    >
                      {copiedPostKey === 'caption' ? '✓ คัดลอก Caption แล้ว' : '📋 Copy Caption + Tags'}
                    </button>
                    <button
                      type="button"
                      onClick={() => handleCopyPostText('all')}
                      style={{
                        background: copiedPostKey === 'all' ? '#14532D' : '#D49E35',
                        color: copiedPostKey === 'all' ? '#BBF7D0' : '#0A0D14',
                        border: 'none',
                        borderRadius: 6,
                        padding: '7px 14px',
                        fontSize: 12,
                        fontWeight: 800,
                        cursor: 'pointer',
                      }}
                    >
                      {copiedPostKey === 'all' ? '✓ คัดลอกทั้งหมดแล้ว!' : '📋 Copy Title + Caption'}
                    </button>
                  </div>
                </div>
              </div>
            )}
            {epFiles.some((f) => f.endsWith('.mp3') || f.endsWith('.wav')) && (
              <div style={{display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(290px, 1fr))', gap: 12, marginBottom: 16}}>
                {epFiles
                  .filter((f) => f.startsWith('voice_') || f.startsWith('master_audio_'))
                  .map((f) => {
                    const meta = voiceMeta[f];
                    const isPureVoice = f.startsWith('voice_');
                    return (
                      <div key={f} style={{background: '#0A0D14', border: `1px solid ${isPureVoice ? '#38BDF8' : '#20293A'}`, borderRadius: 8, padding: 12, display: 'flex', flexDirection: 'column', gap: 8}}>
                        <div>
                          <div style={{fontSize: 12.5, fontWeight: 700, color: isPureVoice ? '#38BDF8' : '#D49E35'}}>
                            {isPureVoice ? `🎙 เสียงพากย์ล้วน (${f})` : `🎚 เสียงรวม BGM (-14 LUFS • ${f})`}
                          </div>
                          {meta?.voiceLabel && (
                            <div style={{fontSize: 11, color: '#9BA3B4', marginTop: 2}}>
                              ประเภทเสียง: <strong style={{color: '#E2E8F0'}}>{meta.voiceLabel}</strong>
                            </div>
                          )}
                        </div>
                        <audio controls style={{width: '100%', height: 34}} src={`/outputs/${activeEpId}/${f}`} />
                        <div style={{display: 'flex', gap: 6, flexWrap: 'wrap'}}>
                          <a
                            href={`/api/episodes/${activeEpId}/voice-download/${encodeURIComponent(f)}`}
                            download={meta?.downloadName || f}
                            title={meta?.downloadName ? `จะเซฟเป็น: ${meta.downloadName}` : 'ดาวน์โหลดไฟล์เสียง'}
                            style={{
                              background: '#0F2419',
                              color: '#4ADE80',
                              border: '1px solid #22C55E',
                              borderRadius: 5,
                              padding: '5px 10px',
                              fontSize: 11.5,
                              fontWeight: 700,
                              textDecoration: 'none',
                            }}
                          >
                            ⬇ เซฟลงเครื่อง (ชื่อเรื่อง+เสียง)
                          </a>
                          <button
                            type="button"
                            onClick={() => handleSaveVoiceToLibrary(f)}
                            disabled={savingVoiceFile === f}
                            title="เก็บไฟล์ชื่อ 'ชื่อเรื่อง - ประเภทเสียง' ลงโฟลเดอร์ assets/voice-library/ และซิงก์เข้า Google Drive"
                            style={{
                              background: '#172554',
                              color: '#93C5FD',
                              border: '1px solid #3B82F6',
                              borderRadius: 5,
                              padding: '5px 10px',
                              fontSize: 11.5,
                              fontWeight: 700,
                              cursor: savingVoiceFile === f ? 'wait' : 'pointer',
                            }}
                          >
                            {savingVoiceFile === f ? 'กำลังเซฟ...' : '💾 เก็บเข้าคลังเสียง'}
                          </button>
                        </div>
                        {meta?.downloadName && (
                          <div style={{fontSize: 10.5, color: '#64748B', wordBreak: 'break-all'}}>
                            ชื่อไฟล์: {meta.downloadName}
                          </div>
                        )}
                      </div>
                    );
                  })}
              </div>
            )}
            {mp4Files.length === 0 && pngFiles.length === 0 ? (
              <p style={{color: '#9BA3B4', margin: 0}}>No rendered videos or covers yet for this episode.</p>
            ) : (
              <div style={{display: 'flex', flexDirection: 'column', gap: 18}}>
                <div style={{display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(320px, 1fr))', gap: 16}}>
                  {mp4Files.map((f) => (
                    <div key={f} style={{background: '#0A0D14', border: '1px solid #20293A', borderRadius: 8, padding: 12}}>
                      <div style={{fontSize: 13, fontWeight: 700, marginBottom: 8}}>{f}</div>
                      <video controls style={{width: '100%', maxHeight: 280, borderRadius: 6}} src={`/outputs/${activeEpId}/${f}`} />
                      <a href={`/outputs/${activeEpId}/${f}`} download style={{display: 'inline-block', marginTop: 8, color: '#D49E35', fontSize: 12}}>Download MP4</a>
                    </div>
                  ))}
                </div>
                <div style={{display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: 14}}>
                  {pngFiles.map((f) => (
                    <div key={f} style={{background: '#0A0D14', border: '1px solid #20293A', borderRadius: 8, padding: 10}}>
                      <div style={{fontSize: 12, fontWeight: 700, marginBottom: 6}}>{f}</div>
                      <img src={`/outputs/${activeEpId}/${f}`} alt={f} style={{width: '100%', borderRadius: 6}} />
                      <a href={`/outputs/${activeEpId}/${f}`} download style={{display: 'inline-block', marginTop: 6, color: '#D49E35', fontSize: 12}}>Download Cover PNG</a>
                    </div>
                  ))}
                </div>
                {srtFiles.length > 0 && (
                  <div style={{display: 'flex', gap: 12, flexWrap: 'wrap'}}>
                    {srtFiles.map((f) => (
                      <a key={f} href={`/outputs/${activeEpId}/${f}`} download style={{background: '#0A0D14', border: '1px solid #D49E35', color: '#D49E35', padding: '6px 12px', borderRadius: 6, fontSize: 13, textDecoration: 'none'}}>
                        Download {f}
                      </a>
                    ))}
                  </div>
                )}
              </div>
            )}
          </div>
        </main>
      </div>

      {pendingDeleteScene && (
        <div
          style={{
            position: 'fixed',
            inset: 0,
            background: 'rgba(5, 7, 12, 0.78)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            padding: 16,
            zIndex: 1000,
          }}
          onClick={() => setPendingDeleteScene(null)}
        >
          <div
            style={{
              background: '#131822',
              border: '1px solid #F59E0B',
              borderRadius: 12,
              padding: 20,
              maxWidth: 520,
              width: '100%',
              boxShadow: '0 20px 50px rgba(0, 0, 0, 0.65)',
              color: '#F3EFE0',
            }}
            onClick={(e) => e.stopPropagation()}
          >
            <div style={{fontSize: 16, fontWeight: 800, color: '#F59E0B', marginBottom: 6}}>
              ลบ SCENE {pendingDeleteScene.sceneId} — ต้องการย้ายข้อความไปแทรกในฉาก{pendingDeleteScene.isLastScene ? 'ก่อนหน้า' : 'ถัดไป'}ไหม?
            </div>
            <div style={{fontSize: 12, color: '#9BA3B4', marginBottom: 12}}>
              ฉากนี้มีข้อมูลบทพากย์ / ข้อความขึ้นจออยู่ คุณสามารถเลือกย้ายไปแทรกใน{' '}
              <strong style={{color: '#38BDF8'}}>SCENE {pendingDeleteScene.neighborId}</strong>{' '}
              ({pendingDeleteScene.isLastScene ? 'ต่อท้ายฉากก่อนหน้า' : 'แทรกด้านหน้าฉากถัดไป'}) ก่อนลบได้:
            </div>

            <div style={{background: '#0A0D14', border: '1px solid #242E42', borderRadius: 8, padding: 12, display: 'flex', flexDirection: 'column', gap: 10, marginBottom: 14}}>
              {pendingDeleteScene.narration && (
                <label style={{display: 'flex', alignItems: 'flex-start', gap: 8, cursor: 'pointer', fontSize: 12.5}}>
                  <input
                    type="checkbox"
                    checked={pendingDeleteScene.moveNarration}
                    onChange={(e) =>
                      setPendingDeleteScene({...pendingDeleteScene, moveNarration: e.target.checked})
                    }
                    style={{marginTop: 3}}
                  />
                  <div>
                    <div style={{fontWeight: 700, color: '#93C5FD'}}>ย้ายบทพากย์ (Narration)</div>
                    <div style={{color: '#CBD5E1', marginTop: 2, lineHeight: 1.4}}>
                      &ldquo;{pendingDeleteScene.narration}&rdquo;
                    </div>
                  </div>
                </label>
              )}

              {pendingDeleteScene.keyword && (
                <label style={{display: 'flex', alignItems: 'flex-start', gap: 8, cursor: 'pointer', fontSize: 12.5}}>
                  <input
                    type="checkbox"
                    checked={pendingDeleteScene.moveKeyword}
                    onChange={(e) =>
                      setPendingDeleteScene({...pendingDeleteScene, moveKeyword: e.target.checked})
                    }
                    style={{marginTop: 3}}
                  />
                  <div>
                    <div style={{fontWeight: 700, color: '#D49E35'}}>ย้ายข้อความขึ้นจอ (On-screen Keyword)</div>
                    <div style={{color: '#FDE68A', marginTop: 2}}>
                      &ldquo;{pendingDeleteScene.keyword}&rdquo;
                    </div>
                  </div>
                </label>
              )}
            </div>

            <div style={{display: 'flex', gap: 8, flexWrap: 'wrap', justifyContent: 'flex-end'}}>
              <button
                type="button"
                onClick={() => setPendingDeleteScene(null)}
                style={{background: 'transparent', color: '#9BA3B4', border: '1px solid #334155', borderRadius: 6, padding: '8px 14px', fontSize: 12.5, cursor: 'pointer'}}
              >
                ยกเลิก
              </button>
              <button
                type="button"
                onClick={() =>
                  executeRemoveScene(pendingDeleteScene.index, {moveNarration: false, moveKeyword: false})
                }
                style={{background: '#7F1D1D', color: '#FECACA', border: '1px solid #DC2626', borderRadius: 6, padding: '8px 14px', fontSize: 12.5, fontWeight: 700, cursor: 'pointer'}}
              >
                ลบทิ้งเลย (ไม่ย้าย)
              </button>
              {(pendingDeleteScene.moveNarration || pendingDeleteScene.moveKeyword) && (
                <button
                  type="button"
                  onClick={() =>
                    executeRemoveScene(pendingDeleteScene.index, {
                      moveNarration: pendingDeleteScene.moveNarration,
                      moveKeyword: pendingDeleteScene.moveKeyword,
                    })
                  }
                  style={{background: '#22C55E', color: '#07090E', border: 'none', borderRadius: 6, padding: '8px 16px', fontSize: 12.5, fontWeight: 800, cursor: 'pointer'}}
                >
                  ย้ายไป SCENE {pendingDeleteScene.neighborId} &amp; ลบฉากนี้
                </button>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
