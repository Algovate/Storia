"use client";

import { ChevronDown } from "lucide-react";
import type { ModelDefinition } from "@/app/admin/playground/types";

interface ModelSelectorProps {
    models: ModelDefinition[];
    selectedModel: ModelDefinition | null;
    onModelChange: (model: ModelDefinition | null) => void;
}

export function ModelSelector({
    models,
    selectedModel,
    onModelChange,
}: ModelSelectorProps) {
    const handleNextModel = () => {
        const currentIndex = models.findIndex(m => m.id === selectedModel?.id);
        const nextIndex = (currentIndex + 1) % models.length;
        onModelChange(models[nextIndex] || null);
    };

    return (
        <div className="relative">
            <button
                onClick={handleNextModel}
                className="flex items-center gap-1.5 px-2 py-1 h-7 rounded-md border border-input bg-background hover:bg-muted/50 text-xs transition-all"
                title="点击切换模型"
            >
                <span className="font-medium">{selectedModel?.name || "选择模型"}</span>
                {selectedModel?.provider && (
                    <span className="text-[9px] bg-primary/20 text-primary px-1 py-0.5 rounded">
                        {selectedModel.provider}
                    </span>
                )}
                <ChevronDown className="h-3 w-3 text-muted-foreground shrink-0" />
            </button>
        </div>
    );
}
