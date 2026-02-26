
import * as fs from "fs";
// Reload config trigger
import * as path from "path";
import yaml from "js-yaml";

interface ModelConfig {
    provider: string;
    model_id: string;
    [key: string]: any;
}

interface ModelsYaml {
    text_models: Record<string, ModelConfig>;
    image_models?: Record<string, ModelConfig>;
    image_edit_models?: Record<string, ModelConfig>;
    video_models?: Record<string, ModelConfig>;
    tts_models?: Record<string, ModelConfig>;
    aliases?: Record<string, string>;
    [key: string]: any;
}

const CONFIG_PATH = path.join(process.cwd(), "config", "models.yaml");

let cachedConfig: ModelsYaml | null = null;

function loadConfig(): ModelsYaml {
    if (cachedConfig) return cachedConfig;

    if (!fs.existsSync(CONFIG_PATH)) {
        throw new Error(`Models config not found at ${CONFIG_PATH}`);
    }

    const content = fs.readFileSync(CONFIG_PATH, "utf-8");
    cachedConfig = yaml.load(content) as ModelsYaml;
    return cachedConfig;
}

export interface ResolvedModel {
    providerId: string;
    realModelId: string;
    modelName?: string;
}

export function resolveModelProvider(modelId: string): ResolvedModel {
    const config = loadConfig();

    // 1. Resolve alias
    let canonicalId = modelId;
    if (config.aliases && config.aliases[modelId]) {
        canonicalId = config.aliases[modelId];
    }

    // 2. Look up in text_models, image_models, image_edit_models, video_models, or tts_models
    const modelDef = config.text_models?.[canonicalId] ||
        config.image_models?.[canonicalId] ||
        config.image_edit_models?.[canonicalId] ||
        config.video_models?.[canonicalId] ||
        config.tts_models?.[canonicalId];
    if (modelDef) {
        return {
            providerId: modelDef.provider,
            realModelId: modelDef.model_id || canonicalId,
            modelName: modelDef.name as string | undefined
        };
    }

    // 3. Heuristics / Fallback
    if (modelId.startsWith("doubao") || modelId.startsWith("ep-") || modelId.startsWith("volcengine")) {
        return {
            providerId: "volcengine",
            realModelId: modelId // Best guess if not in config
        };
    }

    if (modelId.startsWith("jimeng-")) {
        return {
            providerId: "jimeng",
            realModelId: modelId
        };
    }

    // Default to google if unknown, assuming it's a Gemini model or system default
    return {
        providerId: "google",
        realModelId: canonicalId
    };
}
