/**
 * Configuration Loader
 * 
 * Loads YAML configuration files from the config/ directory.
 * Provides typed configuration access with environment variable support.
 */

import * as fs from "node:fs";
import * as path from "node:path";
import yaml from "js-yaml";
import "dotenv/config";

// =============================================================================
// Types
// =============================================================================

// App Config Types
export interface ServerConfig {
    hostname: string;
    port: number;
    socket_path: string;
    socket_url?: string;  // Optional: Socket.io server URL (if different from current origin)
    cors_origin: string;
    ping_timeout: number;
    ping_interval: number;
}

export interface StorageConfig {
    public_images_path: string;
    public_video_path?: string;      // Optional: Video storage path
    public_audio_path?: string;       // Optional: Audio storage path
    public_exports_path?: string;    // Optional: Exports storage path
    thumbnail: {
        width: number;
        height: number;
    };
}

export interface AspectRatio {
    label: string;
    value: string;
    width: number;
    height: number;
}

export interface StylePreset {
    label: string;
    value: string;
    color: string;
}

export interface AudioConfig {
    enabled: boolean; // Audio features enabled/disabled
}

export interface ArtifactCleanupConfig {
    auto_cleanup: boolean;
    cleanup_on_save: boolean;
    batch_cleanup_interval: number;
    preserve_active: boolean;
    preserve_recent_days: number;
    preserve_favorites: boolean;
}

export interface ArtifactLimitsConfig {
    character_reference: number;
    scene_reference: number;
    location_reference: number;
    item_reference: number;
    panel_image: number;
    end_frame: number;
    grid_image: number;
    video: number;
    ai_video: number;
    episode_thumbnail: number;
    style_reference: number;
}

export interface ArtifactManagementConfig {
    enabled: boolean;
    limits: ArtifactLimitsConfig;
    cleanup: ArtifactCleanupConfig;
}

export interface ArtifactConfig {
    artifact_management: ArtifactManagementConfig;
}

export interface AppConfig {
    server: ServerConfig;
    storage: StorageConfig;
    aspect_ratios: AspectRatio[];
    style_presets: StylePreset[];
    audio?: AudioConfig; // Audio feature toggle
}

// Providers Config Types
export interface VolcengineTTSConfig {
    api_url: string;
    default_cluster: string;
}

export interface VolcengineVideoConfig {
    api_url: string;
    models: {
        seedance_1_5_pro: string;
        seedance_pro_fast: string;
        seedance_1_0_pro: string;
    };
    capabilities: {
        max_duration: number;
        min_duration: number;
        resolutions: string[];
    };
}

export interface VolcengineImageConfig {
    api_url: string;
    default_model: string;
    min_pixels: number;
    resolution_map?: Record<string, string>;
}

export interface SunoConfig {
    api_url: string;
    default_model: string;
    callback_url: string;
}

export interface OpenAISora2Config {
    api_url: string;
    default_resolution: string;
    default_duration: number;
    default_aspect_ratio: string;
}

export interface GptprotoSora2Config {
    api_url: string;
    default_resolution: string;
    default_duration: number;
}

export interface ApimartSora2Config {
    api_url: string;
    default_resolution: string;
    default_duration: number;
    default_aspect_ratio: string;
}

export interface ApimartWan26Config {
    api_url: string;
    default_resolution: string;
    default_duration: number;
    default_aspect_ratio: string;
}

export interface ApimartVeo3Config {
    api_url: string;
    default_resolution: string;
    default_duration: number;
    default_aspect_ratio: string;
}

export interface ApimartHailuoConfig {
    api_url: string;
    default_resolution: string;
    default_duration: number;
    default_aspect_ratio: string;
}

export interface ApimartSeedanceConfig {
    api_url: string;
    default_resolution: string;
    default_duration: number;
    default_aspect_ratio: string;
}

export interface ApimartDoubaoConfig {
    api_url: string;
    default_resolution: string;
    default_duration: number;
    default_aspect_ratio: string;
}

export interface JimengVideoConfig {
    api_url: string;
    default_resolution: string;
    default_duration: number;
    default_aspect_ratio: string;
    default_region?: string;
    timeout_ms?: number;
}

export interface JimengImageConfig {
    generations_api_url: string;
    compositions_api_url: string;
    default_resolution: "1k" | "2k" | "4k";
    default_aspect_ratio: string;
    default_region?: string;
    timeout_ms?: number;
}

export interface AlibabaTextConfig {
    api_url: string;
    models: Record<string, string>;
    default_model: string;
    default_temperature: number;
    default_max_tokens: number;
}

export interface AlibabaTTSConfig {
    api_url: string;
    default_model: string;
    default_format: string;
    default_sample_rate: number;
    max_text_length: number;
}

export interface MinimaxTTSConfig {
    api_url: string;
    default_model: string;
    default_format: "mp3" | "pcm" | "flac" | "wav";
    default_sample_rate: number;
    default_bitrate: number;
    max_text_length: number;
    timeout_ms?: number;
    default_speed?: number;
    default_pitch?: number;
    default_volume?: number;
}

export interface AlibabaImageConfig {
    api_url: string;
}

export interface ApimartImageConfig {
    api_url: string;
    models?: Record<string, {
        name: string;
        max_reference_images?: number;
        supported_sizes?: string[];
    }>;
}

export interface ProvidersConfig {
    volcengine: {
        tts: VolcengineTTSConfig;
        video: VolcengineVideoConfig;
        image: VolcengineImageConfig;
    };
    suno: SunoConfig;
    openai: {
        sora2: OpenAISora2Config;
    };
    gptproto?: {
        sora2: GptprotoSora2Config;
    };
    apimart?: {
        sora2: ApimartSora2Config;
        'wan2.6': ApimartWan26Config;
        veo3: ApimartVeo3Config;
        hailuo: ApimartHailuoConfig;
        seedance: ApimartSeedanceConfig;
        doubao: ApimartDoubaoConfig;
    };
    apimart_image?: ApimartImageConfig;
    jimeng?: {
        image: JimengImageConfig;
        video: JimengVideoConfig;
    };
    alibaba?: {
        text: AlibabaTextConfig;
        tts?: AlibabaTTSConfig;
        image?: AlibabaImageConfig;
    };
    minimax?: {
        tts?: MinimaxTTSConfig;
    };
}

// AI Config Types


export interface AIModels {
    story_parse: string | null;
    story_generation: string | null;
    story_improvement: string | null;
    story_script: string | null;
    action_analysis: string | null;
    image_generation: string | null;
    high_fidelity_image_generation: string | null;
    video_generation: string | null;
    character_ref_video: string | null;
    similarity_check: string | null;
    comic_mode_detection: string | null;
    video_perception: string | null;
    video_director: string | null;
    audio_director: string | null;
    video_prompt_generation: string | null;
    tts: string | null;
    image_edit: string | null;
    content_sanitizer: string | null;
    shot_timeline_analysis: string | null;
}

export interface RetryConfig {
    max_retries: number;
    base_delay_ms: number;
    max_delay_ms: number;
    panel_generation_max_retries: number;
}

export interface SimilarityConfig {
    default_score: number;
    character_threshold: number;
    color_threshold: number;
    continuity_vision_threshold: number;
    continuity_color_threshold: number;
    relaxed_threshold_multiplier: number;
}

export interface SanitizationWhitelistPattern {
    pattern: string; // 正则表达式字符串
    max_length: number; // 最大长度限制
}

export interface SanitizationWhitelist {
    enabled: boolean;
    patterns: SanitizationWhitelistPattern[];
}

export interface SanitizationConfig {
    min_length: number;
    enabled: boolean;
    whitelist?: SanitizationWhitelist;
}

export interface AIConfig {

    models: AIModels;
    retry: RetryConfig;
    similarity: SimilarityConfig;
    image_generation: {
        default_aspect_ratio: string;
        reference_sheet_aspect_ratio: string;
        default_edit_model: string;
        limits: {
            max_character_references: number;
        };
        prompts: {
            strict_negative: string;
            strict_instruction: string;
            style_reference_exclusion?: string;
        };
        style_reference?: {
            strength: "light" | "medium" | "strong";
            max_images_for_character: number;
            feature_exclusion: boolean;
        };
        end_frame: {
            duration_threshold_significant: number;
            duration_threshold_moderate: number;
            duration_threshold_subtle: number;
        };
        base_styles: Record<string, { positive: string; negative: string }>;
        camera_angles: Record<string, string>;
        camera_motion: Record<string, string>;
    };
    proxy?: {
        enabled: boolean;
        preferred_method: "undici" | "global-agent";
        fallback_enabled: boolean;
    };
    sanitization?: SanitizationConfig;
}

// Audio Config Types
export interface AudioMixConfig {
    voice_volume: number;
    bgm_volume: number;
    bgm_ducking_volume: number;
    sfx_volume: number;
    fade_default_ms: number;
    fade_in_duration: number;
    fade_out_duration: number;
    ducking: {
        threshold: number;
        ratio: number;
        attack: number;
        release: number;
    };
}

export interface AudioTTSConfig {
    default_voice: string;
    volcengine: {
        default_voice: string;
        default_narrator_voice: string;
    };
}

export interface SoundDesignConfig {
    default_bgm_mood: string;
    default_bpm_range: [number, number];
    default_climax_ratio: number;
    default_video_duration: number;
    default_audio_style: string;
    default_mood_description: string;
    default_sfx_description: string;
    default_intensity: string;
}

export interface SubtitleConfig {
    in_delay: number;
    out_buffer: number;
    min_duration: number;
}

export interface SoundEffectConfig {
    type: string;
    intensity: string;
    start_offset: number;
    duration: number;
}

export interface AudioConfig {
    mix: AudioMixConfig;
    tts: AudioTTSConfig;
    sound_design: SoundDesignConfig;
    subtitle: SubtitleConfig;
    sound_effect: SoundEffectConfig;
    polling: {
        default_interval: number;
    };
}

// Analysis Config Types
export interface AdaptiveThresholdConfig {
    low: number;
    medium: number;
    high: number;
}

export interface EnrichPanelConfig {
    enabled: boolean;
    min_action_len: number;
    model: string | null;
    temperature: number;
    response_mime_type: string;
    adaptive_threshold?: AdaptiveThresholdConfig;
}

export interface ActionExpansionConfig {
    auto_expand: boolean;
    quality_threshold: number;
    fallback_to_template: boolean;
}

export interface StartFrameExpansionConfig {
    auto_expand: boolean;
    quality_threshold: number;
    fallback_to_template: boolean;
}

export interface PerceptionImageConfig {
    enabled: boolean;
    max_width: number;
    max_height: number;
    format: string;
    quality: number;
}

export interface DurationBudgetConfig {
    buffer_seconds: number;
    default_target_seconds: number;
}

export interface ScriptDetailLevelConfig {
    min_words: number;
    max_words: number;
    description: string;
}

export interface ScriptDetailLevelsConfig {
    low: ScriptDetailLevelConfig;
    medium: ScriptDetailLevelConfig;
    high: ScriptDetailLevelConfig;
}

export interface AIAnalysisConfig {
    batch_size: number;
    concurrency: number;
    max_panel_duration: number;
    skip_dialogue: boolean;
    min_dialogue_len: number;
    enable_visual_analysis: boolean;
    enrich_panel: EnrichPanelConfig;
    action_expansion?: ActionExpansionConfig;
    start_frame_expansion?: StartFrameExpansionConfig;
    perception_image: PerceptionImageConfig;
    duration_budget: DurationBudgetConfig;
    script_detail_levels?: ScriptDetailLevelsConfig;
}

export interface AnalysisConfig {
    ai_analysis: AIAnalysisConfig;
}

// Logging Config Types
export interface LogRotationConfig {
    max_size: string;
    max_files: string;
    zipped_archive: boolean;
}

export interface LoggingConfig {
    level: string;
    directory: string;
    rotation: LogRotationConfig;
}

// Sora Templates Config Types
export interface SoraTemplatesConfig {
    templates: Record<string, string>;
}

export interface StandardTemplatesConfig {
    templates: Record<string, string>;
}

export interface StoryParseTemplatesConfig {
    templates: Record<string, string>;
}

// Grid Reference Sheet Templates Config Types
export interface GridTemplatesConfig {
    template: string;
    layoutSemantics: {
        '4grid': string;
        '6grid': string;
        '9grid': string;
    };
    defaultStyle: string;
    blackFrameNote: string;
    blackFrameDescription: string;
}

// =============================================================================
// Configuration Loading
// =============================================================================

const CONFIG_DIR = path.join(process.cwd(), "config");

/**
 * Load a YAML configuration file
 */
function loadYaml<T>(filename: string): T {
    const filepath = path.join(CONFIG_DIR, filename);

    if (!fs.existsSync(filepath)) {
        throw new Error(`Configuration file not found: ${filepath}`);
    }

    const content = fs.readFileSync(filepath, "utf-8");
    return yaml.load(content) as T;
}

// Lazy-loaded config cache
let _appConfig: AppConfig | null = null;
let _providersConfig: ProvidersConfig | null = null;
let _aiConfig: AIConfig | null = null;
let _audioConfig: AudioConfig | null = null;
let _analysisConfig: AnalysisConfig | null = null;
let _loggingConfig: LoggingConfig | null = null;
let _artifactConfig: ArtifactConfig | null = null;
let _soraTemplatesConfig: SoraTemplatesConfig | null = null;
let _standardTemplatesConfig: StandardTemplatesConfig | null = null;
let _storyParseTemplatesConfig: StoryParseTemplatesConfig | null = null;

/**
 * Get application configuration
 */
export function getAppConfig(): AppConfig {
    if (!_appConfig) {
        _appConfig = loadYaml<AppConfig>("app.yaml");
    }
    return _appConfig;
}

/**
 * Get providers configuration
 */
export function getProvidersConfig(): ProvidersConfig {
    if (!_providersConfig) {
        _providersConfig = loadYaml<ProvidersConfig>("providers.yaml");
    }
    return _providersConfig;
}

/**
 * Get AI configuration
 */
export function getAIConfig(): AIConfig {
    if (!_aiConfig) {
        _aiConfig = loadYaml<AIConfig>("ai.yaml");
    }
    return _aiConfig;
}

/**
 * Get audio configuration
 */
export function getAudioConfig(): AudioConfig {
    if (!_audioConfig) {
        _audioConfig = loadYaml<AudioConfig>("audio.yaml");
    }
    return _audioConfig;
}

/**
 * Get artifact management configuration
 */
export function getArtifactConfig(): ArtifactConfig {
    if (!_artifactConfig) {
        _artifactConfig = loadYaml<ArtifactConfig>("artifact.yaml");
    }
    return _artifactConfig;
}

/**
 * Get analysis configuration
 */
export function getAnalysisConfig(): AnalysisConfig {
    if (!_analysisConfig) {
        _analysisConfig = loadYaml<AnalysisConfig>("analysis.yaml");

        // Backward-compatible env overrides (non敏感开关)
        const cfg = _analysisConfig.ai_analysis;
        const envBatch = process.env.AI_ANALYSIS_BATCH_SIZE;
        const envConcurrency = process.env.AI_ANALYSIS_CONCURRENCY;
        const envSkipDialogue = process.env.AI_ANALYSIS_SKIP_DIALOGUE;
        const envMinDialogue = process.env.AI_ANALYSIS_MIN_DIALOGUE_LEN;

        if (envBatch && !isNaN(Number(envBatch))) {
            cfg.batch_size = Math.max(1, Math.floor(Number(envBatch)));
        }
        if (envConcurrency && !isNaN(Number(envConcurrency))) {
            cfg.concurrency = Math.max(1, Math.floor(Number(envConcurrency)));
        }
        if (envSkipDialogue === "1" || envSkipDialogue === "true") {
            cfg.skip_dialogue = true;
        }
        if (envMinDialogue && !isNaN(Number(envMinDialogue))) {
            cfg.min_dialogue_len = Math.max(1, Math.floor(Number(envMinDialogue)));
        }

        if (!cfg.perception_image) {
            cfg.perception_image = {
                enabled: false,
                max_width: 768,
                max_height: 768,
                format: "jpeg",
                quality: 65,
            };
        }

        if (!cfg.max_panel_duration) {
            cfg.max_panel_duration = 15;
        }
    }
    return _analysisConfig;
}

/**
 * Get logging configuration
 */
export function getLoggingConfig(): LoggingConfig {
    if (!_loggingConfig) {
        try {
            _loggingConfig = loadYaml<LoggingConfig>("logging.yaml");
        } catch (e) {
            // Fallback defaults if file is missing (maintain backward compatibility during migration)
            console.warn("Failed to load logging.yaml, using defaults", e);
            _loggingConfig = {
                level: "info",
                directory: "logs",
                rotation: {
                    max_size: "20m",
                    max_files: "14d",
                    zipped_archive: true
                }
            };
        }

        // Environment variable override
        const envLevel = process.env.LOG_LEVEL;
        if (envLevel) {
            _loggingConfig.level = envLevel;
        }
    }
    return _loggingConfig;
}

/**
 * Get Sora templates configuration
 */
export function getSoraTemplatesConfig(): SoraTemplatesConfig {
    if (!_soraTemplatesConfig) {
        const templates: Record<string, string> = {};

        // Load templates from individual files in config/templates/
        const TEMPLATES_DIR = path.join(CONFIG_DIR, "templates");
        if (fs.existsSync(TEMPLATES_DIR)) {
            const templateFiles = fs.readdirSync(TEMPLATES_DIR)
                .filter(file => file.endsWith('.yaml') || file.endsWith('.yml'));

            const soraMapping: Record<string, string> = {
                'sora-product-macro.yaml': 'PRODUCT_MACRO',
                'sora-abstract-dynamic.yaml': 'ABSTRACT_DYNAMIC',
                'sora-narrative-cinema.yaml': 'NARRATIVE_CINEMA',
                'sora-vintage-realism.yaml': 'VINTAGE_REALISM',
                'sora-world-environment.yaml': 'WORLD_ENVIRONMENT',
            };

            for (const filename of templateFiles) {
                const templateName = soraMapping[filename];
                if (!templateName) continue;

                try {
                    const content = yaml.load(fs.readFileSync(path.join(TEMPLATES_DIR, filename), "utf-8")) as { template?: string };
                    if (content.template) {
                        templates[templateName] = content.template;
                    } else {
                        console.warn(`Template file ${filename} does not contain a 'template' field`);
                    }
                } catch (e) {
                    console.warn(`Failed to load Sora template ${filename}:`, e);
                }
            }
        }

        _soraTemplatesConfig = { templates };
    }
    return _soraTemplatesConfig;
}

/**
 * Get standard video models templates configuration
 */
export function getStandardTemplatesConfig(): StandardTemplatesConfig {
    if (!_standardTemplatesConfig) {
        const templates: Record<string, string> = {};

        // Load templates from individual files in config/templates/
        const TEMPLATES_DIR = path.join(CONFIG_DIR, "templates");
        if (fs.existsSync(TEMPLATES_DIR)) {
            const templateFiles = fs.readdirSync(TEMPLATES_DIR)
                .filter(file => file.endsWith('.yaml') || file.endsWith('.yml'));

            const standardMapping: Record<string, string> = {
                'standard-default.yaml': 'default',
            };

            for (const filename of templateFiles) {
                const templateName = standardMapping[filename];
                if (!templateName) continue;

                try {
                    const content = yaml.load(fs.readFileSync(path.join(TEMPLATES_DIR, filename), "utf-8")) as { template?: string };
                    if (content.template) {
                        templates[templateName] = content.template;
                    }
                } catch (e) {
                    console.warn(`Failed to load Standard template ${filename}:`, e);
                }
            }
        }

        _standardTemplatesConfig = { templates };
    }
    return _standardTemplatesConfig;
}

/**
 * Get story parse templates configuration
 * Loads templates from individual template files in config/templates/
 * Throws error if required templates are missing
 */
export function getStoryParseTemplatesConfig(): StoryParseTemplatesConfig {
    if (!_storyParseTemplatesConfig) {
        const templates: Record<string, string> = {};

        // Load templates from individual files in config/templates/
        const TEMPLATES_DIR = path.join(CONFIG_DIR, "templates");
        if (fs.existsSync(TEMPLATES_DIR)) {
            const templateFiles = fs.readdirSync(TEMPLATES_DIR)
                .filter(file => file.endsWith('.yaml') || file.endsWith('.yml'));

            // Map filename to template name (kebab-case to camelCase)
            const filenameToTemplateName: Record<string, string> = {
                // Existing mappings
                'generate-story.yaml': 'generateStory',
                'improve-story.yaml': 'improveStory',
                'comic-mode-detector.yaml': 'comicModeDetector',
                'analyze-character.yaml': 'analyzeCharacter',
                'action-planner.yaml': 'actionPlanner',
                'panel-enricher.yaml': 'panelEnricher',
                'variation-generator.yaml': 'variationGenerator',
                'episode-splitter.yaml': 'episodeSplitter',
                'audio-director-plan.yaml': 'audioDirectorPlan',
                'voice-recommend.yaml': 'voiceRecommend',
                'narrator-recommend.yaml': 'narratorRecommend',
                'dialogue-analysis.yaml': 'dialogueAnalysis',
                'visual-video-analysis.yaml': 'visualVideoAnalysis',
                'visual-audio-analysis.yaml': 'visualAudioAnalysis',
                'episode-shot-timeline-planner.yaml': 'episodeShotTimelinePlanner',
                'content-sanitizer.yaml': 'contentSanitizer',
                'panel-rules.yaml': 'panelRules',

                // New mappings for extracted templates
                'analyze-resources.yaml': 'analyzeResources',
                'split-scenes.yaml': 'splitScenes',
                'generate-panels-for-all-scenes.yaml': 'generatePanelsForAllScenes',
                'generate-script.yaml': 'generateScript',
                'expand-panel-actions-batch.yaml': 'expandPanelActionsBatch',
                'expand-start-frame-descriptions-batch.yaml': 'expandStartFrameDescriptionsBatch',
                'generate-gap-panels.yaml': 'generateGapPanels',
            };


            for (const filename of templateFiles) {
                const templateName = filenameToTemplateName[filename];
                if (!templateName) {
                    // Skip files that don't have a mapping (they might be other config files)
                    continue;
                }

                try {
                    const filepath = path.join(TEMPLATES_DIR, filename);
                    const content = yaml.load(fs.readFileSync(filepath, "utf-8")) as { template?: string };
                    if (content.template) {
                        templates[templateName] = content.template;
                    }
                } catch (e) {
                    throw new Error(`Failed to load template from ${filename}: ${e instanceof Error ? e.message : String(e)}`);
                }
            }
        }

        _storyParseTemplatesConfig = { templates };

        // Validate that all required templates exist
        const requiredTemplates = [
            'analyzeResources', 'splitScenes', 'generatePanelsForAllScenes', 'panelRules', 'generateScript', 'expandPanelActionsBatch',
            'generateStory', 'improveStory', 'comicModeDetector', 'analyzeCharacter', 'actionPlanner', 'panelEnricher',
            'variationGenerator', 'episodeSplitter', 'audioDirectorPlan', 'voiceRecommend', 'narratorRecommend',
            'dialogueAnalysis', 'visualVideoAnalysis', 'visualAudioAnalysis', 'episodeShotTimelinePlanner', 'contentSanitizer'
        ];

        const missingTemplates = requiredTemplates.filter(t => !templates[t]);

        if (missingTemplates.length > 0) {
            // Relax validation slightly if we are in transition, but for now strict.
            throw new Error(`Missing required templates: ${missingTemplates.join(', ')}`);
        }
    }
    return _storyParseTemplatesConfig;
}

// Grid Templates Config Cache
let _gridTemplatesConfig: GridTemplatesConfig | null = null;

/**
 * Get grid reference sheet templates configuration
 */
export function getGridTemplatesConfig(): GridTemplatesConfig {
    if (!_gridTemplatesConfig) {
        const TEMPLATES_DIR = path.join(CONFIG_DIR, "templates");
        const templateFile = path.join(TEMPLATES_DIR, "grid-reference-sheet.yaml");

        if (!fs.existsSync(templateFile)) {
            throw new Error(`Grid template file not found: ${templateFile}`);
        }

        try {
            const content = yaml.load(fs.readFileSync(templateFile, "utf-8")) as {
                template?: string;
                layoutSemantics?: {
                    '4grid'?: string;
                    '6grid'?: string;
                    '9grid'?: string;
                };
                defaultStyle?: string;
                blackFrameNote?: string;
                blackFrameDescription?: string;
            };

            if (!content.template) {
                throw new Error("Grid template file does not contain a 'template' field");
            }

            _gridTemplatesConfig = {
                template: content.template,
                layoutSemantics: {
                    '4grid': content.layoutSemantics?.['4grid'] || '',
                    '6grid': content.layoutSemantics?.['6grid'] || '',
                    '9grid': content.layoutSemantics?.['9grid'] || '',
                },
                defaultStyle: content.defaultStyle || '',
                blackFrameNote: content.blackFrameNote || '',
                blackFrameDescription: content.blackFrameDescription || '',
            };
        } catch (e) {
            throw new Error(`Failed to load grid template: ${e instanceof Error ? e.message : String(e)}`);
        }
    }
    return _gridTemplatesConfig;
}

// =============================================================================
// Environment Variable Helpers
// =============================================================================

/**
 * Sensitive environment variables that must remain in .env
 */
export const SENSITIVE_ENV_VARS = [
    { key: "LLM_API_KEY", required: true, description: "Gemini API密钥" },
    { key: "DATABASE_URL", required: true, description: "数据库连接字符串" },
    { key: "OPENAI_API_KEY", required: false, description: "OpenAI Sora2 API密钥" },
    { key: "GPTPROTO_API_KEY", required: false, description: "GPTProto Sora2 API密钥" },
    { key: "VOLCENGINE_API_KEY", required: false, description: "火山引擎视频生成密钥" },
    { key: "VOLCENGINE_ARK_API_KEY", required: false, description: "Doubao图像生成密钥" },
    { key: "VOLCENGINE_TTS_APPID", required: false, description: "火山TTS应用ID" },
    { key: "VOLCENGINE_TTS_TOKEN", required: false, description: "火山TTS Token" },
    { key: "SUNO_API_KEY", required: false, description: "Suno音乐生成密钥" },
    { key: "ALIBABA_API_KEY", required: false, description: "阿里云通义千问API密钥" },
    { key: "PUBLIC_BASE_URL", required: false, description: "应用公网URL（用于回调和Reverse API）" },
] as const;

/**
 * Get an environment variable with optional default value.
 */
export function getEnv(key: string, defaultValue?: string): string | undefined {
    return process.env[key] ?? defaultValue;
}

/**
 * Get a required environment variable. Throws if not set.
 */
export function getRequiredEnv(key: string): string {
    const value = process.env[key];
    if (!value) {
        throw new Error(`Missing required environment variable: ${key}`);
    }
    return value;
}

/**
 * Parse an integer from environment variable with fallback.
 */
export function getEnvInt(key: string, defaultValue: number): number {
    const value = process.env[key];
    if (!value) return defaultValue;
    const parsed = parseInt(value, 10);
    return isNaN(parsed) ? defaultValue : parsed;
}

/**
 * Parse a float from environment variable with fallback.
 */
export function getEnvFloat(key: string, defaultValue?: number): number | undefined {
    const value = process.env[key];
    if (!value) return defaultValue;
    const parsed = parseFloat(value);
    return isNaN(parsed) ? defaultValue : parsed;
}

/**
 * Validate that all required environment variables are set.
 */
export function validateRequiredEnvVars(): { valid: boolean; missing: string[] } {
    const missing: string[] = [];

    for (const envVar of SENSITIVE_ENV_VARS) {
        if (envVar.required && !process.env[envVar.key]) {
            missing.push(`${envVar.key} (${envVar.description})`);
        }
    }

    if (missing.length > 0) {
        console.warn("⚠️  Missing required environment variables:");
        for (const missingVar of missing) {
            console.warn(`   - ${missingVar}`);
        }
    }

    return { valid: missing.length === 0, missing };
}

/**
 * Check if a specific service is configured based on its required env vars.
 */
export function isServiceConfigured(service: "gemini" | "openai" | "volcengine" | "volcengine_tts" | "volcengine_image" | "suno"): boolean {
    switch (service) {
        case "gemini":
            return !!process.env.LLM_API_KEY;
        case "openai":
            return !!process.env.OPENAI_API_KEY;
        case "volcengine":
            return !!process.env.VOLCENGINE_API_KEY;
        case "volcengine_tts":
            return !!(process.env.VOLCENGINE_TTS_APPID && process.env.VOLCENGINE_TTS_TOKEN);
        case "volcengine_image":
            return !!process.env.VOLCENGINE_ARK_API_KEY;
        case "suno":
            return !!process.env.SUNO_API_KEY;
        default:
            return false;
    }
}

// =============================================================================
// AI Model Helpers
// =============================================================================

type ModelFunction = keyof AIModels;

/**
 * Get the effective model for a given function.
 * Returns the function-specific model if set, otherwise throws an error.
 */
export function getEffectiveModel(
    functionName: ModelFunction
): string {
    const aiConfig = getAIConfig();
    const override = aiConfig.models[functionName];

    if (!override) {
        throw new Error(`Model configuration missing for function: ${functionName}. Please check config/ai.yaml.`);
    }

    return override;
}

// =============================================================================
// Reload Configuration (for development)
// =============================================================================

/**
 * Clear cached configurations. Useful in development for hot-reloading.
 */
export function reloadConfig(): void {
    _appConfig = null;
    _providersConfig = null;
    _aiConfig = null;
    _audioConfig = null;
    _analysisConfig = null;
    _loggingConfig = null;
    _artifactConfig = null;
    _modelsConfig = null;
    _soraTemplatesConfig = null;
    _standardTemplatesConfig = null;
    _videoConfig = null;
}

// =============================================================================
// Models Config Loading (New)
// =============================================================================

export interface ModelConfig {
    name?: string;
    provider: string;
    model_id: string;
    badge?: string;     // Added for UI
    description?: string; // Added for UI
    enabled?: boolean;  // Future proofing
    [key: string]: any;
}

export interface ModelsConfig {
    image_models: Record<string, ModelConfig>;
    video_models: Record<string, ModelConfig>;
    tts_models: Record<string, ModelConfig>;
    text_models: Record<string, ModelConfig>;
    image_edit_models?: Record<string, ModelConfig>;
    aliases?: Record<string, string>;
}

let _modelsConfig: ModelsConfig | null = null;

export function getModelsConfig(): ModelsConfig {
    if (!_modelsConfig) {
        _modelsConfig = loadYaml<ModelsConfig>("models.yaml");
    }
    return _modelsConfig;
}

// =============================================================================
// Video Config Loading
// =============================================================================

export interface VideoEncodingConfig {
    video_codec: string;
    preset: string;
    crf: string;
    pixel_format: string;
    mov_flags: string;
    audio_codec: string;
    audio_bitrate: string;
    scale_filter: string;
}

export interface VideoStitchingConfig {
    default_transition_duration: number;
    min_transition_duration: number;
    max_transition_duration: number;
    cut_duration: number;
    transition_safety_margin: number;
    max_filter_complex_length: number;
    warn_filter_complex_length: number;
}

export interface VideoDurationsConfig {
    default_min: number;
    default_max: number;
    extension_min: number;
    extension_max: number;
    fast_rhythm_multiplier: number;
    slow_rhythm_multiplier: number;
    default_target: number;
}

export interface VideoProcessingConfig {
    chain_file_sync_delay_ms: number;
    task_timeout_ms: number;
    video_generation_estimate_ms: number;
}

export interface VideoGenerationConfig {
    default_size: string;
    default_aspect_ratio: string;
    size_map: Record<string, string>;
}

export interface GridConfig {
    resolution_map: Record<string, string>;
    default_resolution: string;
    default_aspect_ratio: string;
}

export interface VideoConfig {
    encoding: VideoEncodingConfig;
    stitching: VideoStitchingConfig;
    durations: VideoDurationsConfig;
    processing: VideoProcessingConfig;
    generation: VideoGenerationConfig;
    grid?: GridConfig;  // Optional for backward compatibility
}

let _videoConfig: VideoConfig | null = null;

export function getVideoConfig(): VideoConfig {
    if (!_videoConfig) {
        _videoConfig = loadYaml<VideoConfig>("video.yaml");
    }
    return _videoConfig;
}

let _gridConfig: GridConfig | null = null;

/**
 * Default grid configuration (used as fallback)
 * Optimized for Sora video input (1280x720 standard)
 */
const DEFAULT_GRID_CONFIG: GridConfig = {
    resolution_map: {
        "16:9": "1280x720",
        "9:16": "720x1280",
        "4:3": "1280x720",
        "3:4": "720x1280",
        "1:1": "1280x1280"
    },
    default_resolution: "1280x720",
    default_aspect_ratio: "16:9"
};

/**
 * Get grid reference sheet configuration
 * Returns grid-specific resolution mapping optimized for Sora video input
 */
export function getGridConfig(): GridConfig {
    if (!_gridConfig) {
        const videoConfig = getVideoConfig();
        _gridConfig = videoConfig.grid || DEFAULT_GRID_CONFIG;
    }
    return _gridConfig;
}
