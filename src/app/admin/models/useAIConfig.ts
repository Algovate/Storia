
import { useState, useEffect } from "react";
import { AIModels } from "@/lib/config/loader";

// We partially mirror the types we need
export interface AIConfigState {
    models: AIModels;
}

export function useAIConfig() {
    const [config, setConfig] = useState<AIConfigState | null>(null);
    const [isLoading, setIsLoading] = useState(true);
    const [isSaving, setIsSaving] = useState(false);

    const fetchConfig = async () => {
        setIsLoading(true);
        try {
            const res = await fetch("/api/admin/config/ai");
            if (!res.ok) throw new Error("Failed to fetch config");
            const data = await res.json();
            setConfig(data);
        } catch (error) {
            console.error("Error fetching AI config:", error);
        } finally {
            setIsLoading(false);
        }
    };

    useEffect(() => {
        fetchConfig();
    }, []);

    const updateModelMapping = async (modelKey: keyof AIModels, modelId: string | null) => {
        if (!config) return;

        // Optimistic update
        const previousConfig = { ...config };
        setConfig({
            ...config,
            models: {
                ...config.models,
                [modelKey]: modelId
            }
        });

        setIsSaving(true);
        try {
            const res = await fetch("/api/admin/config/ai", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({
                    models: {
                        [modelKey]: modelId
                    }
                })
            });

            if (!res.ok) throw new Error("Failed to update config");

            // Reload to ensure sync? Or just rely on optimistic?
            // Let's keep optimistic for responsiveness
        } catch (error) {
            console.error("Error updating config:", error);
            // Revert
            setConfig(previousConfig);
            alert("更新配置失败，请重试");
        } finally {
            setIsSaving(false);
        }
    };

    return {
        config,
        isLoading,
        isSaving,
        updateModelMapping,
        refreshConfig: fetchConfig
    };
}
