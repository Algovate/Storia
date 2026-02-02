import { useState, useEffect } from "react";
import { ModelType } from "@/lib/constants/model-types";

export interface ModelDefinition {
    id: string;
    name: string;
    provider: string;
    type: ModelType;
    description?: string;
    badge?: string;
    enabled: boolean;
    capabilities?: string[];
    detailedCapabilities?: Record<string, unknown>;
}

export function useModels() {
    const [models, setModels] = useState<ModelDefinition[]>([]);
    const [isLoading, setIsLoading] = useState(true);
    const [searchQuery, setSearchQuery] = useState("");
    const [selectedProvider, setSelectedProvider] = useState("all");

    const fetchModels = async () => {
        setIsLoading(true);
        try {
            const res = await fetch("/api/models?admin=true&capabilities=true");
            const data = await res.json();
            setModels(data.models);
        } catch (error) {
            console.error("获取模型失败:", error);
        } finally {
            setIsLoading(false);
        }
    };

    useEffect(() => {
        fetchModels();
    }, []);

    const toggleModel = async (model: ModelDefinition) => {
        try {
            const newState = !model.enabled;
            const res = await fetch("/api/models", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ id: model.id, enabled: newState }),
            });

            if (!res.ok) throw new Error("更新状态失败");

            setModels(models.map(m =>
                m.id === model.id ? { ...m, enabled: newState } : m
            ));
        } catch (error) {
            console.error("Error toggling model:", error);
            alert("更新模型状态失败");
        }
    };

    const providers = Array.from(new Set(models.map(m => m.provider))).sort();

    const getFilteredModels = (type: string) => {
        let filtered = type === "all" ? models : models.filter(m => m.type === type);

        if (selectedProvider !== "all") {
            filtered = filtered.filter(m => m.provider === selectedProvider);
        }

        if (searchQuery.trim()) {
            const query = searchQuery.toLowerCase();
            filtered = filtered.filter(m =>
                m.name.toLowerCase().includes(query) ||
                m.id.toLowerCase().includes(query) ||
                m.provider.toLowerCase().includes(query)
            );
        }
        return filtered;
    };

    return {
        models,
        isLoading,
        searchQuery,
        setSearchQuery,
        selectedProvider,
        setSelectedProvider,
        providers,
        fetchModels,
        toggleModel,
        getFilteredModels,
    };
}
