"use client";

import { useState, useRef } from "react";
import { User, Wand2, Check, Loader2, Play, Pause, Link } from "lucide-react";
import { Button } from "@/components/ui";
import type { Character } from "@/types/episode";
import Image from "next/image";
import { cn } from "@/lib/infra/utils";

interface CharacterCardProps {
    character: Character;
    isGenerating: boolean;
    isSelected?: boolean;
    onGenerate: () => void;
    onDryRun?: () => void;
    // onConfirm removed
    onClick?: () => void;
    onPlayVoice?: () => void;
}

export function CharacterCard({
    character,
    isGenerating,
    isSelected = false,
    onGenerate,
    onDryRun,
    // onConfirm removed
    onClick,
    onPlayVoice
}: CharacterCardProps) {
    const [isHovered, setIsHovered] = useState(false);
    const [isPlayingPreview, setIsPlayingPreview] = useState(false);
    const [isPreviewLoading, setIsPreviewLoading] = useState(false);
    const activeAudioRef = useRef<HTMLAudioElement | null>(null);

    // Get display image - Direct field access (Priority: Face > Three-View > Others)
    const form = character.defaultForm;
    const mainImage = form?.faceSheetImageUrl
        || form?.threeViewImageUrl
        || form?.outfitDesignImageUrl
        || form?.actionPoseImageUrl
        || form?.itemDesignImageUrl
        || null;

    const hasImage = !!mainImage;

    const handlePlayPreview = async (e: React.MouseEvent) => {
        e.stopPropagation();
        const voiceId = character.voiceConfig?.voiceId;
        if (!voiceId) return;

        if (isPlayingPreview && activeAudioRef.current) {
            activeAudioRef.current.pause();
            setIsPlayingPreview(false);
            return;
        }

        try {
            setIsPreviewLoading(true);
            const response = await fetch("/api/voice/preview", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ voiceId }),
            });

            if (!response.ok) throw new Error("Failed to generate preview");

            const blob = await response.blob();
            const audio = new Audio(URL.createObjectURL(blob));

            audio.onended = () => {
                setIsPlayingPreview(false);
                activeAudioRef.current = null;
            };

            activeAudioRef.current = audio;
            await audio.play();
            setIsPlayingPreview(true);
        } catch (error) {
            console.error("Preview failed:", error);
        } finally {
            setIsPreviewLoading(false);
        }
    };

    const handleGenerate = (e: React.MouseEvent) => {
        e.stopPropagation();
        onGenerate();
    };

    const handleDryRun = (e: React.MouseEvent) => {
        e.stopPropagation();
        e.preventDefault();
        onDryRun?.();
    };

    /* confirm handler removed */

    return (
        <div
            className={cn(
                "flex items-center gap-3 p-3 rounded-lg cursor-pointer transition-all",
                "bg-card hover:bg-accent/50",
                isSelected && "ring-2 ring-primary bg-accent/30",
                isHovered && !isSelected && "bg-accent/30"
            )}
            onClick={onClick}
            onMouseEnter={() => setIsHovered(true)}
            onMouseLeave={() => setIsHovered(false)}
        >
            {/* Thumbnail */}
            <div className="w-14 h-14 rounded-md bg-muted flex items-center justify-center overflow-hidden flex-shrink-0 relative">
                {mainImage ? (
                    <Image
                        src={mainImage}
                        alt={character.name}
                        fill
                        className="object-cover"
                        sizes="56px"
                    />
                ) : (
                    <User className="w-6 h-6 text-muted-foreground/50" />
                )}
            </div>

            {/* Content */}
            <div className="flex-1 min-w-0">
                <div className="flex items-center gap-2">
                    <span className="font-medium text-sm truncate">{character.name}</span>
                    {character.seriesCharacterId && (
                        <div
                            className="text-muted-foreground"
                            title={`已关联系列角色\n上次同步: ${character.lastSyncedAt ? new Date(character.lastSyncedAt).toLocaleString() : '未知'}\n同步方向: ${character.lastSyncDirection === 'to-series' ? '提升到系列' : '从系列同步'}`}
                        >
                            <Link className="w-3 h-3" />
                        </div>
                    )}
                    {character.storyRole && (
                        <span className="px-1.5 py-0.5 text-[10px] font-medium bg-primary/10 text-primary rounded">
                            {character.storyRole}
                        </span>
                    )}
                </div>
                <p className="text-xs text-muted-foreground truncate mt-0.5">
                    {character.description || character.appearance || "暂无描述"}
                </p>
            </div>

            {/* Actions */}
            <div className="flex items-center gap-1 flex-shrink-0">
                {/* Voice preview */}
                {character.voiceConfig?.voiceId && (
                    <Button
                        variant="ghost"
                        size="icon"
                        className="h-7 w-7"
                        onClick={handlePlayPreview}
                        disabled={isPreviewLoading}
                        title="试听配音"
                    >
                        {isPreviewLoading ? (
                            <Loader2 className="w-3.5 h-3.5 animate-spin" />
                        ) : isPlayingPreview ? (
                            <Pause className="w-3.5 h-3.5" />
                        ) : (
                            <Play className="w-3.5 h-3.5" />
                        )}
                    </Button>
                )}

                {/* Generate */}
                <Button
                    variant="ghost"
                    size="icon"
                    className="h-7 w-7"
                    onClick={handleGenerate}
                    onContextMenu={handleDryRun}
                    disabled={isGenerating}
                    title="生成形象 (右键预览)"
                >
                    {isGenerating ? (
                        <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    ) : (
                        <Wand2 className="w-3.5 h-3.5" />
                    )}
                </Button>

            </div>
        </div>
    );
}
