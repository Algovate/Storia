import { useEffect, useState } from "react";
import type { ModelDefinition } from "@/app/admin/playground/types";

interface UsePlaygroundModelsOptions {
    type: "image" | "text" | "tts" | "video";
}

export function usePlaygroundModels({ type }: UsePlaygroundModelsOptions) {
    const [models, setModels] = useState<ModelDefinition[]>([]);
    const [isLoading, setIsLoading] = useState(true);
    const [selectedModel, setSelectedModel] = useState<ModelDefinition | null>(null);
    const [error, setError] = useState<string | null>(null);

    useEffect(() => {
        const fetchModels = async () => {
            try {
                const res = await fetch("/api/models?admin=true&capabilities=true");
                const data = await res.json();
                const filteredModels = data.models.filter((m: ModelDefinition) => {
                    if (type === "image") {
                        // Image page needs both "image" and "image_edit" types
                        return (m.type === "image" || m.type === "image_edit") && m.enabled;
                    }
                    return m.type === type && m.enabled;
                });
                setModels(filteredModels);
                if (filteredModels.length > 0) {
                    setSelectedModel(filteredModels[0]);
                }
            } catch (error) {
                console.error("Failed to fetch models:", error);
                setError("加载模型失败");
            } finally {
                setIsLoading(false);
            }
        };

        fetchModels();
    }, [type]);

    return {
        models,
        isLoading,
        selectedModel,
        setSelectedModel,
        error,
        setError,
    };
}
