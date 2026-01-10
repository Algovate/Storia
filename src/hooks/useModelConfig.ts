import { useState, useEffect } from "react";
import { IMAGE_EDIT_MODELS as DEFAULT_IMAGE_EDIT_MODELS } from "@/lib/constants";

export interface ModelOption {
    value: string;
    label: string;
    badge?: string;
    description?: string;
}

interface ModelConfig {
    imageEditModels: ModelOption[];
    isLoading: boolean;
    error: Error | null;
}

export function useModelConfig(): ModelConfig {
    const [config, setConfig] = useState<ModelConfig>({
        imageEditModels: DEFAULT_IMAGE_EDIT_MODELS,
        isLoading: true,
        error: null,
    });

    useEffect(() => {
        async function fetchConfig() {
            try {
                const response = await fetch("/api/config/models");
                if (!response.ok) {
                    throw new Error("Failed to fetch model config");
                }
                const data = await response.json();

                // If the API returns empty list (e.g. no config loaded), fallback to default
                const imageEditModels = data.imageEditModels && data.imageEditModels.length > 0
                    ? data.imageEditModels
                    : DEFAULT_IMAGE_EDIT_MODELS;

                setConfig({
                    imageEditModels,
                    isLoading: false,
                    error: null,
                });
            } catch (err) {
                console.warn("Error fetching model config, using defaults:", err);
                setConfig(prev => ({
                    ...prev,
                    imageEditModels: DEFAULT_IMAGE_EDIT_MODELS,
                    isLoading: false,
                    error: err instanceof Error ? err : new Error(String(err)),
                }));
            }
        }

        fetchConfig();
    }, []);

    return config;
}
