"use client";

import Link from "next/link";
import { ArrowLeft, LucideIcon } from "lucide-react";
import { Button } from "@/components/ui/Button";
import { ModelSelector } from "./ModelSelector";
import type { ModelDefinition } from "@/app/admin/playground/types";

interface PlaygroundHeaderProps {
    title: string;
    icon: LucideIcon;
    models: ModelDefinition[];
    selectedModel: ModelDefinition | null;
    onModelChange: (model: ModelDefinition | null) => void;
}

export function PlaygroundHeader({
    title,
    icon: Icon,
    models,
    selectedModel,
    onModelChange,
}: PlaygroundHeaderProps) {
    return (
        <div className="border-b bg-card/80 backdrop-blur-sm px-3 py-1.5 flex items-center justify-between shrink-0 shadow-sm">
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
                <ModelSelector
                    models={models}
                    selectedModel={selectedModel}
                    onModelChange={onModelChange}
                />
            </div>
        </div>
    );
}
