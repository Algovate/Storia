"use client";

import { Badge } from "@/components/ui";
import { Music, Volume2 } from "lucide-react";
import { cn } from "@/lib/infra/utils";
import { useAudioSettings } from "@/hooks/useAudioSettings";

interface AudioStatusBadgeProps {
    hasAudio: boolean;
    hasSfx?: boolean;
    variant?: "default" | "compact";
    className?: string;
}

/**
 * AudioStatusBadge - Displays audio and SFX status badges
 * Automatically hidden when audio is disabled
 */
export function AudioStatusBadge({ 
    hasAudio, 
    hasSfx = false, 
    variant = "default",
    className 
}: AudioStatusBadgeProps) {
    const { audioEnabled, isLoading } = useAudioSettings();
    
    // 加载中时不渲染，避免闪烁
    if (isLoading || !audioEnabled) {
        return null;
    }
    
    const badgeClass = variant === "compact" 
        ? "p-1 rounded bg-black/60 backdrop-blur-sm"
        : "border gap-1 hover:text-white";
    
    const audioBadgeClass = variant === "compact"
        ? cn(badgeClass, hasAudio && "bg-purple-500/80")
        : cn(
            badgeClass,
            hasAudio 
                ? "bg-purple-600 text-white border-purple-400/60 hover:bg-purple-600" 
                : "bg-black/80 text-white/70 border-white/20 hover:bg-black/80"
        );
    
    const sfxBadgeClass = variant === "compact"
        ? cn(badgeClass, hasSfx && "bg-amber-500/80")
        : cn(
            badgeClass,
            hasSfx 
                ? "bg-amber-600 text-white border-amber-400/60 hover:bg-amber-600" 
                : "bg-black/80 text-white/70 border-white/20 hover:bg-black/80"
        );
    
    const iconSize = variant === "compact" ? "h-3 w-3" : "h-3 w-3";
    const textSize = variant === "compact" ? "" : "text-[10px]";
    
    return (
        <>
            <Badge
                variant="secondary"
                className={cn(audioBadgeClass, className)}
                title={hasAudio ? "已生成配音" : "未生成配音"}
            >
                <Music className={iconSize} />
                {variant !== "compact" && <span className={textSize}>音</span>}
            </Badge>
            {hasSfx !== undefined && (
                <Badge
                    variant="secondary"
                    className={cn(sfxBadgeClass, className)}
                    title={hasSfx ? "已生成音效" : "未生成音效"}
                >
                    <Volume2 className={iconSize} />
                    {variant !== "compact" && <span className={textSize}>效</span>}
                </Badge>
            )}
        </>
    );
}
