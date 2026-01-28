"use client";

import { useState } from "react";
import { ChevronDown, Check } from "lucide-react";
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
    const [isOpen, setIsOpen] = useState(false);

    return (
        <div className="relative">
            <button
                onClick={() => setIsOpen(!isOpen)}
                className={`flex items-center gap-1.5 px-2 py-1 h-7 rounded-md border border-input bg-background hover:bg-muted/50 text-xs transition-all ${isOpen ? "ring-1 ring-primary/20 border-primary/60" : ""
                    }`}
                title="选择模型"
            >
                <span className="font-medium">{selectedModel?.name || "选择模型"}</span>
                {selectedModel?.provider && (
                    <span className="text-[9px] bg-primary/20 text-primary px-1 py-0.5 rounded">
                        {selectedModel.provider}
                    </span>
                )}
                <ChevronDown className={`h-3 w-3 text-muted-foreground shrink-0 transition-transform ${isOpen ? "rotate-180" : ""}`} />
            </button>

            {isOpen && (
                <>
                    <div
                        className="fixed inset-0 z-40"
                        onClick={() => setIsOpen(false)}
                        aria-hidden="true"
                    />
                    <div
                        className="absolute right-0 z-[60] mt-2 min-w-[280px] border border-gray-200 rounded-lg shadow-xl max-h-[400px] overflow-auto py-1"
                        style={{ backgroundColor: '#ffffff', opacity: 1 }}
                    >
                        {models.map(model => (
                            <button
                                key={model.id}
                                onClick={() => {
                                    onModelChange(model);
                                    setIsOpen(false);
                                }}
                                className={`w-full flex items-center justify-between gap-3 px-3 py-2 text-sm text-left transition-colors ${selectedModel?.id === model.id ? "bg-blue-50" : "hover:bg-gray-50"
                                    }`}
                                style={{ color: '#000000', fontWeight: 600, opacity: 1 }}
                            >
                                <div className="flex-1 min-w-0" style={{ opacity: 1 }}>
                                    <div className="flex items-center gap-2">
                                        <span className="truncate" style={{ color: '#000000', fontWeight: 600, opacity: 1 }}>
                                            {model.name}
                                        </span>
                                        {model.provider && (
                                            <span className="text-[9px] bg-primary/15 text-primary px-1.5 py-0.5 rounded font-medium">
                                                {model.provider}
                                            </span>
                                        )}
                                    </div>
                                </div>
                                {selectedModel?.id === model.id && (
                                    <Check className="h-3.5 w-3.5 text-primary flex-shrink-0" />
                                )}
                            </button>
                        ))}
                    </div>
                </>
            )}
        </div>
    );
}
