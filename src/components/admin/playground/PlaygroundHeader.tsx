"use client";

import Link from "next/link";
import { ArrowLeft, LucideIcon, Code } from "lucide-react";
import { Button } from "@/components/ui/Button";
import { ModelSelector } from "./ModelSelector";
import type { ModelDefinition } from "@/app/admin/playground/types";

interface PlaygroundHeaderProps {
    title: string;
    icon: LucideIcon;
    models: ModelDefinition[];
    selectedModel: ModelDefinition | null;
    onModelChange: (model: ModelDefinition | null) => void;
    onDebugToggle?: () => void;
    hasDebugData?: boolean;
}

export function PlaygroundHeader({
    title,
    icon: Icon,
    models,
    selectedModel,
    onModelChange,
    onDebugToggle,
    hasDebugData,
}: PlaygroundHeaderProps) {
    return (
        <div className="relative z-50 border-b bg-card/80 backdrop-blur-sm px-3 py-1.5 flex items-center justify-between shrink-0 shadow-sm">
            <div className="flex items-center gap-2">
                <Link href="/admin/playground">
                    <Button variant="ghost" size="icon" className="h-6 w-6">
                        <ArrowLeft className="h-3 w-3" />
                    </Button>
                </Link>
                <div>
                    <h1 className="font-semibold text-sm flex items-center gap-1.5">
                        <Icon className="h-3.5 w-3.5 text-primary" />
                        {title}
                    </h1>
                </div>
            </div>

            <div className="flex items-center gap-2">
                {onDebugToggle && (
                    <Button
                        variant="outline"
                        size="sm"
                        className="h-7 gap-1.5 text-[10px] font-medium"
                        onClick={onDebugToggle}
                    >
                        <span className={`w-1.5 h-1.5 rounded-full ${hasDebugData ? 'bg-green-500 shadow-[0_0_8px_rgba(34,197,94,0.6)]' : 'bg-muted-foreground/30'}`} />
                        DEBUG
                    </Button>
                )}
                <ModelSelector
                    models={models}
                    selectedModel={selectedModel}
                    onModelChange={onModelChange}
                />
            </div>
        </div>
    );
}
