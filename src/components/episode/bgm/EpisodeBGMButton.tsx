"use client";

import { useState } from "react";
import { Button } from "@/components/ui";
import { Music2, Loader2, Check } from "lucide-react";
import { cn } from "@/lib/infra/utils";
import { useEpisodeBGM } from "@/hooks/useEpisodeBGM";
import { EpisodeBGMConfig } from "./EpisodeBGMConfig";

interface EpisodeBGMButtonProps {
    episodeId: string;
}

/**
 * A toolbar button that opens a popover for episode-level BGM configuration.
 * Shows status indicator for BGM generation state.
 */
export function EpisodeBGMButton({ episodeId }: EpisodeBGMButtonProps) {
    const [isOpen, setIsOpen] = useState(false);
    const { bgmStatus, audioUrl } = useEpisodeBGM({ episodeId: episodeId });

    const isReady = bgmStatus === 'ready' && audioUrl;
    const isGenerating = bgmStatus === 'generating';

    return (
        <div className="relative">
            <Button
                onClick={() => setIsOpen(!isOpen)}
                variant="ghost"
                size="sm"
                className={cn(
                    "gap-1.5 h-8 px-2.5 text-muted-foreground transition-colors",
                    "hover:text-amber-600 hover:bg-amber-50",
                    isReady && "text-amber-600",
                    isOpen && "bg-amber-50 text-amber-600"
                )}
                title="剧集背景音乐设置"
            >
                {isGenerating ? (
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                ) : (
                    <Music2 className="h-3.5 w-3.5" />
                )}
                {isReady && <Check className="h-2.5 w-2.5 -ml-0.5" />}
                <span className="hidden lg:inline">BGM</span>
            </Button>

            {/* Popover Panel */}
            {isOpen && (
                <>
                    {/* Backdrop */}
                    <div
                        className="fixed inset-0 z-40"
                        onClick={() => setIsOpen(false)}
                    />

                    {/* Panel */}
                    <div className="absolute top-full right-0 mt-2 w-[340px] bg-popover/95 backdrop-blur-xl rounded-xl shadow-xl shadow-black/10 border border-border/50 z-50 animate-in fade-in-0 zoom-in-95 duration-200">
                        <EpisodeBGMConfig
                            episodeId={episodeId}
                            onClose={() => setIsOpen(false)}
                        />
                    </div>
                </>
            )}
        </div>
    );
}
