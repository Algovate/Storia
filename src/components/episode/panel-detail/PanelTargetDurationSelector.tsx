"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { AlertTriangle, ChevronDown, Clock } from "lucide-react";
import { cn } from "@/lib/infra/utils";
import type { VideoModelCapabilities } from "@/lib/modelCapabilities/types";
import { isNativeGenerationEngine, type GenerationEngine } from "@/lib/video/utils/videoConfigUtils";
import { PanelTargetDurationPopover } from "./PanelTargetDurationPopover";
import {
    buildRecommendedDurationOptions,
    formatDurationSeconds,
    getCustomDurationError,
    getTargetDurationConfig,
    shouldAutoSelectDefaultDuration,
} from "./panelTargetDurationUtils";

interface PanelTargetDurationSelectorProps {
    videoModel?: string | null;
    modelCapabilities: VideoModelCapabilities | null;
    targetDuration: number | null;
    onTargetDurationChange?: (duration: number | null) => void;
    generationEngine?: GenerationEngine;
}

export function PanelTargetDurationSelector({
    videoModel,
    modelCapabilities,
    targetDuration,
    onTargetDurationChange,
    generationEngine,
}: PanelTargetDurationSelectorProps) {
    const [isOpen, setIsOpen] = useState(false);
    const [isUpdating, setIsUpdating] = useState(false);
    const [customDurationInput, setCustomDurationInput] = useState("");
    const [overlayPosition, setOverlayPosition] = useState<{ top: number; left: number } | null>(null);
    const triggerRef = useRef<HTMLButtonElement | null>(null);

    const config = useMemo(() => getTargetDurationConfig(modelCapabilities), [modelCapabilities]);
    const durationOptions = useMemo(() => buildRecommendedDurationOptions(config), [config]);
    const displayDuration = targetDuration ?? config.defaultDuration;
    const customDurationError = getCustomDurationError(customDurationInput, config);
    const isNativeEngine = isNativeGenerationEngine(generationEngine);

    useEffect(() => {
        if (shouldAutoSelectDefaultDuration(videoModel, targetDuration, onTargetDurationChange)) {
            onTargetDurationChange?.(config.defaultDuration);
        }
    }, [videoModel, targetDuration, onTargetDurationChange, config.defaultDuration]);

    useEffect(() => {
        if (!isOpen) return;
        setCustomDurationInput(formatDurationSeconds(displayDuration));
    }, [isOpen, displayDuration]);

    useEffect(() => {
        if (!isOpen) return;

        const updateOverlayPosition = () => {
            const rect = triggerRef.current?.getBoundingClientRect();
            if (!rect) return;

            setOverlayPosition({
                top: rect.bottom + 8,
                left: rect.left,
            });
        };

        updateOverlayPosition();
        window.addEventListener("resize", updateOverlayPosition);
        window.addEventListener("scroll", updateOverlayPosition, true);

        return () => {
            window.removeEventListener("resize", updateOverlayPosition);
            window.removeEventListener("scroll", updateOverlayPosition, true);
        };
    }, [isOpen]);

    const handleDurationChange = async (duration: number) => {
        if (isUpdating) return;

        setIsUpdating(true);
        try {
            onTargetDurationChange?.(duration);
            setIsOpen(false);
        } finally {
            setIsUpdating(false);
        }
    };

    const handleCustomDurationSubmit = async () => {
        if (isUpdating || customDurationError) return;

        const parsedDuration = Number(customDurationInput);
        if (!Number.isFinite(parsedDuration)) return;

        await handleDurationChange(parsedDuration);
    };

    const durationLabel = `${formatDurationSeconds(displayDuration)}s`;
    const exceedsModelLimit = isNativeEngine
        && config.maxDuration > 0
        && displayDuration > config.maxDuration;

    return (
        <div className="flex items-center gap-2">
            <div className="relative">
                <button
                    ref={triggerRef}
                    onClick={() => !isUpdating && setIsOpen((open) => !open)}
                    disabled={isUpdating}
                    className={cn(
                        "flex items-center gap-1.5 rounded border border-border bg-background px-2 py-1 text-xs transition-colors hover:bg-accent",
                        isUpdating && "cursor-not-allowed opacity-50",
                        exceedsModelLimit && "border-red-300 dark:border-red-700"
                    )}
                    type="button"
                >
                    <Clock className="h-3 w-3 text-muted-foreground" />
                    <span className="font-medium">目标时长</span>
                    <span className="font-mono text-[11px] opacity-70">{durationLabel}</span>
                    <ChevronDown className={cn("h-3 w-3 transition-transform", isOpen && "rotate-180")} />
                </button>

                {isOpen && overlayPosition && typeof document !== "undefined" && createPortal(
                    <>
                        <div className="fixed inset-0 z-[9998]" onClick={() => setIsOpen(false)} />
                        <div
                            className="fixed z-[9999]"
                            style={{ top: overlayPosition.top, left: overlayPosition.left }}
                        >
                            <PanelTargetDurationPopover
                                config={config}
                                customDurationError={customDurationError}
                                customDurationInput={customDurationInput}
                                displayDuration={displayDuration}
                                durationOptions={durationOptions}
                                isUpdating={isUpdating}
                                onCustomDurationChange={setCustomDurationInput}
                                onCustomDurationSubmit={() => void handleCustomDurationSubmit()}
                                onDurationSelect={(duration) => void handleDurationChange(duration)}
                            />
                        </div>
                    </>,
                    document.body
                )}
            </div>

            {exceedsModelLimit && (
                <div
                    className="group relative"
                    title={`设定的目标时长为 ${formatDurationSeconds(displayDuration)} 秒，但模型最大支持 ${formatDurationSeconds(config.maxDuration)} 秒。在原生单段引擎下，超出部分将无法生成或被截断。`}
                >
                    <AlertTriangle className="h-4 w-4 animate-pulse text-red-600 dark:text-red-400" />
                </div>
            )}
        </div>
    );
}
