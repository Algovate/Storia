import { getModelsConfig } from "@/lib/config/loader";
import { getModelStatus } from "./status";
import { getModelBadge } from "../video/modelFamily";

export interface ModelDefinition {
    id: string;
    name: string;
    provider: string;
    type: "image" | "video" | "tts" | "text" | "image_edit";
    description?: string;
    badge?: string;
    enabled: boolean;
    capabilities?: string[];
}

/**
 * Aggregates all models from the YAML configuration into a unified list.
 */
export function getAllModels(): ModelDefinition[] {
    const config = getModelsConfig();
    const statusOverrides = getModelStatus();
    const models: ModelDefinition[] = [];

    // Helper to map record to list
    const mapModels = (
        source: Record<string, any>,
        type: ModelDefinition["type"]
    ) => {
        Object.entries(source).forEach(([key, value]) => {
            // Check persistence first, then YAML config, default to true
            const isEnabled = statusOverrides[key] !== undefined
                ? statusOverrides[key]
                : (value.enabled !== false);

            models.push({
                id: key,
                name: value.name || key, // Fallback to key if name missing
                provider: value.provider,
                type: type,
                description: value.description || "",
                badge: getModelBadge(value, key),
                enabled: isEnabled,
                capabilities: value.features || [],
            });
        });
    };

    if (config.image_models) mapModels(config.image_models, "image");
    if (config.video_models) mapModels(config.video_models, "video");
    if (config.tts_models) mapModels(config.tts_models, "tts");
    if (config.text_models) mapModels(config.text_models, "text");
    if (config.image_edit_models) mapModels(config.image_edit_models, "image_edit");

    return models;
}

/**
 * Get active models of a specific type
 */
export function getActiveModels(type?: ModelDefinition["type"]): ModelDefinition[] {
    const all = getAllModels();
    if (!type) return all.filter(m => m.enabled);
    return all.filter(m => m.enabled && m.type === type);
}
