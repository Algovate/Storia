"use client";

import { ReactNode } from "react";
import { PlaygroundHeader } from "./PlaygroundHeader";
import { DebugSheet } from "./DebugSheet";
import type { ModelDefinition } from "@/app/admin/playground/types";
import { LucideIcon } from "lucide-react";

interface PlaygroundLayoutProps {
    title: string;
    icon: LucideIcon;
    models: ModelDefinition[];
    selectedModel: ModelDefinition | null;
    onModelChange: (model: ModelDefinition | null) => void;
    leftPanel: ReactNode;
    rightPanel: ReactNode;
    debugSheet?: {
        open: boolean;
        onOpenChange: (open: boolean) => void;
        request?: Record<string, unknown> | null;
        response?: Record<string, unknown> | null;
    };
}

export function PlaygroundLayout({
    title,
    icon,
    models,
    selectedModel,
    onModelChange,
    leftPanel,
    rightPanel,
    debugSheet,
}: PlaygroundLayoutProps) {
    return (
        <div className="min-h-screen bg-gradient-to-br from-background via-background to-muted/20 flex flex-col h-screen overflow-hidden">
            <PlaygroundHeader
                title={title}
                icon={icon}
                models={models}
                selectedModel={selectedModel}
                onModelChange={onModelChange}
                onDebugToggle={debugSheet ? () => debugSheet.onOpenChange(true) : undefined}
                hasDebugData={!!(debugSheet?.request || debugSheet?.response)}
            />

            <div className="flex-1 flex overflow-hidden">
                <div className="w-[640px] border-r bg-card/50 backdrop-blur-sm flex flex-col overflow-y-auto shrink-0">
                    {leftPanel}
                </div>

                <div className="flex-1 bg-gradient-to-br from-muted/20 via-background to-background flex flex-col overflow-hidden relative">
                    {rightPanel}
                </div>
            </div>

            {debugSheet && (
                <DebugSheet
                    open={debugSheet.open}
                    onOpenChange={debugSheet.onOpenChange}
                    request={debugSheet.request}
                    response={debugSheet.response}
                />
            )}
        </div>
    );
}
