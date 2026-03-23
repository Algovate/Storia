import { useState } from "react";
import Image from "next/image";
import { cn } from "@/lib/infra/utils";
import type { Panel, Character, EpisodeItem, Scene, EpisodeLocation } from "@/types/episode";
import { ImageIcon, User, Package, MapPin, Film, MoreHorizontal, Video, Clapperboard } from "lucide-react";
import {
    parseAndMatchCharacters,
    formatCameraLabel,
    formatTransitionLabel
} from "@/lib/panels/utils";
import { VideoThumbnail } from "./VideoThumbnail";
import { PanelQuickActions } from "./PanelQuickActions";
import {
    HoverCard,
    HoverCardContent,
    HoverCardTrigger,
    Button
} from "@/components/ui";

interface PanelListItemProps {
    panel: Panel & { scene?: (Scene & { episodeLocation?: EpisodeLocation | null }) | null };
    index: number;
    isSelected: boolean;
    onClick: () => void;
    onDoubleClick?: () => void;
    aspectRatio?: string;
    characters?: Character[];
    items?: EpisodeItem[];
    onInspectCharacter?: (charId: string) => void;
    onInspectItem?: (itemId: string) => void;
    onPlayVideo?: () => void;
    // Actions
    onRegenerateImage?: () => void;
    onDryRunImage?: () => void;
    onGenerateVideo?: () => void;
    onDryRunVideo?: () => void;
    onDelete?: () => void;
    onInsertAfter?: () => void;
    isInserting?: boolean;
    isRegeneratingImage?: boolean;
    isDeleting?: boolean;
    isGenerating?: boolean;
    // Drag & Drop
    draggable?: boolean;
    onDragStart?: (e: React.DragEvent) => void;
    onDragOver?: (e: React.DragEvent) => void;
    onDragEnd?: (e: React.DragEvent) => void;
    onDrop?: (e: React.DragEvent) => void;
    onDragLeave?: (e: React.DragEvent) => void;
}

export function PanelListItem({
    panel,
    index,
    isSelected,
    onClick,
    onDoubleClick,
    aspectRatio = "16/9",
    characters = [],
    items = [],
    onInspectCharacter,
    onInspectItem,
    onPlayVideo,
    onRegenerateImage,
    onDryRunImage,
    onGenerateVideo,
    onDryRunVideo,
    onDelete,
    onInsertAfter,
    isInserting,
    isRegeneratingImage,
    isDeleting,
    isGenerating,
    draggable,
    onDragStart,
    onDragOver,
    onDragEnd,
    onDrop,
    onDragLeave
}: PanelListItemProps) {
    // Determine aspect ratio for the thumbnail container
    const ratio = aspectRatio.includes(":") ? aspectRatio.replace(":", "/") : aspectRatio;

    // Parse and match characters on screen
    const matchedCharacters = parseAndMatchCharacters(panel.charactersOnScreen, characters);
    const dialogueSpeakerName = panel.dialogueSpeakerName?.trim() || null;
    const displayDialogue = panel.dialogue
        ? (dialogueSpeakerName
            ? `${dialogueSpeakerName}：${panel.dialogue}`
            : panel.dialogue)
        : null;

    const shotCount = panel.shots?.length || (panel.shotTimelinePlanJson ? JSON.parse(panel.shotTimelinePlanJson).phases?.length : 0);

    // Get panel items - use panel.items if available, otherwise fallback to empty array
    const panelItems = panel.items && Array.isArray(panel.items) && panel.items.length > 0
        ? panel.items
        : [];

    return (
        <div
            draggable={draggable}
            onDragStart={onDragStart}
            onDragOver={onDragOver}
            onDragEnd={onDragEnd}
            onDrop={onDrop}
            onDragLeave={onDragLeave}
            onClick={onClick}
            onDoubleClick={onDoubleClick}
            className={cn(
                "group flex gap-3 p-3 rounded-lg cursor-pointer border transition-all hover:bg-muted/50 relative",
                draggable && "cursor-grab active:cursor-grabbing",
                isSelected
                    ? "bg-muted/60 border-primary/50 shadow-sm ring-1 ring-primary/20"
                    : "bg-background border-border/40 hover:border-border/80"
            )}
        >
            {/* Header / ID (Mobile or small screens might need this) */}
            <div className="shrink-0 flex flex-col gap-2">
                <div className="flex items-center justify-center h-6 w-6 rounded-full bg-muted text-[10px] font-medium text-muted-foreground border">
                    {index + 1}
                </div>
                {shotCount > 1 && (
                    <div 
                        className="flex items-center justify-center h-6 w-6 rounded-full bg-amber-500/10 text-amber-600 dark:text-amber-400 border border-amber-500/20"
                        title={`${shotCount} 个镜头`}
                    >
                        <Clapperboard className="h-3 w-3" />
                    </div>
                )}
            </div>

            {/* Thumbnail with Hover Zoom */}
            <HoverCard openDelay={200} closeDelay={100}>
                <HoverCardTrigger asChild>
                    <div
                        className="shrink-0 relative w-32 bg-muted/20 rounded-md overflow-hidden border border-border/20 group-hover:border-border/40 transition-colors"
                        style={{ aspectRatio: ratio }}
                    >
                        {panel.videoUrl ? (
                            <VideoThumbnail
                                videoUrl={panel.videoUrl}
                                posterUrl={panel.imageUrl}
                                onClick={() => {
                                    if (onPlayVideo) {
                                        onPlayVideo();
                                    }
                                }}
                                playButtonSize="md"
                            />
                        ) : panel.imageUrl ? (
                            <Image
                                src={panel.imageUrl}
                                alt={`Panel ${index + 1}`}
                                fill
                                priority={index === 0}
                                className="object-cover"
                                style={{
                                    filter: "contrast(1.1) saturate(1.15) brightness(1.03)",
                                }}
                                sizes="128px"
                            />
                        ) : (
                            <div className="absolute inset-0 flex items-center justify-center text-muted-foreground/30">
                                <ImageIcon className="h-6 w-6" />
                            </div>
                        )}
                    </div>
                </HoverCardTrigger>

                {/* Hover Content - Big Preview */}
                {(panel.imageUrl || panel.videoUrl) && (
                    <HoverCardContent
                        side="right"
                        align="start"
                        className="w-[400px] p-0 overflow-hidden border-border/50 shadow-xl"
                        sideOffset={16}
                    >
                        <div className="relative w-full aspect-video bg-black/90 flex items-center justify-center">
                            <Image
                                src={panel.imageUrl || ""}
                                alt={`Preview ${index + 1}`}
                                width={400}
                                height={225}
                                className="object-contain w-full h-full"
                            />
                            {panel.videoUrl && (
                                <div className="absolute inset-0 flex items-center justify-center">
                                    <div className="h-10 w-10 rounded-full bg-black/50 backdrop-blur-sm flex items-center justify-center text-white/90">
                                        <Video className="h-5 w-5 fill-current" />
                                    </div>
                                </div>
                            )}
                            <div className="absolute bottom-0 inset-x-0 p-3 bg-gradient-to-t from-black/80 to-transparent text-white">
                                <p className="text-xs font-medium line-clamp-2 opacity-90">
                                    {panel.action || panel.dialogue || "无描述"}
                                </p>
                            </div>
                        </div>
                    </HoverCardContent>
                )}
            </HoverCard>

            {/* Content Content */}
            <div className="flex-1 min-w-0 flex flex-col gap-1.5 pr-28">
                {/* Script Info */}
                <div className="grid grid-cols-[auto_1fr] gap-x-2 gap-y-1 text-sm">
                    {panel.action && (
                        <>
                            <span className="text-muted-foreground dark:text-muted-foreground/90 text-xs font-medium w-8 shrink-0 pt-0.5">动作</span>
                            <span className="text-foreground/90 dark:text-foreground leading-tighter line-clamp-2">{panel.action}</span>
                        </>
                    )}
                    {panel.dialogue && (
                        <>
                            <span className="text-muted-foreground dark:text-muted-foreground/90 text-xs font-medium w-8 shrink-0 pt-0.5">
                                对白
                            </span>
                            <span className="text-foreground/90 dark:text-foreground leading-tighter line-clamp-2">{displayDialogue}</span>
                        </>
                    )}
                </div>

                {/* Character & Item References */}
                {(matchedCharacters.length > 0 || panelItems.length > 0 || panel.scene) && (
                    <div className="flex flex-wrap gap-1.5 mt-1">
                        {/* Scene */}
                        {panel.scene && (
                            <div
                                className="flex items-center gap-1 px-1.5 py-0.5 rounded text-[10px] border bg-cyan-500/10 text-cyan-600 dark:text-cyan-300 border-cyan-200 dark:border-cyan-800"
                                title={panel.scene.description}
                            >
                                <Film className="h-3 w-3" />
                                <span className="max-w-[80px] truncate">{panel.scene.name || `场景 #${panel.scene.order + 1}`}</span>
                            </div>
                        )}

                        {/* Location */}
                        {panel.scene?.episodeLocation && (
                            <div
                                className="flex items-center gap-1 px-1.5 py-0.5 rounded text-[10px] border bg-teal-500/10 text-teal-600 dark:text-teal-300 border-teal-200 dark:border-teal-800"
                                title={panel.scene.episodeLocation.description || panel.scene.episodeLocation.setting || undefined}
                            >
                                <MapPin className="h-3 w-3" />
                                <span className="max-w-[80px] truncate">{panel.scene.episodeLocation.name}</span>
                            </div>
                        )}

                        {/* Characters */}
                        {matchedCharacters.length > 0 && matchedCharacters.map(char => {
                            const f = char.defaultForm;
                            const hasRefImage = !!(f && f.threeViewImageUrl);
                            const isConfirmed = hasRefImage;
                            return (
                                <div
                                    key={char.id}
                                    className={cn(
                                        "flex items-center gap-1 px-1.5 py-0.5 rounded text-[10px] border transition-colors cursor-pointer",
                                        isConfirmed
                                            ? "bg-green-500/10 text-green-600 dark:text-green-300 border-green-200 dark:border-green-800"
                                            : (hasRefImage
                                                ? "bg-amber-500/10 text-amber-600 dark:text-amber-300 border-amber-200 dark:border-amber-800"
                                                : "bg-muted text-muted-foreground border-border")
                                    )}
                                    onClick={(e) => {
                                        e.stopPropagation();
                                        if (onInspectCharacter) {
                                            onInspectCharacter(char.id);
                                        }
                                    }}
                                    title={char.name}
                                >
                                    <User className="h-3 w-3" />
                                    <span className="max-w-[60px] truncate">{char.name}</span>
                                </div>
                            );
                        })}

                        {/* Items */}
                        {panelItems.length > 0 && panelItems.map(item => {
                            const hasRefImage = !!item.imageUrl;
                            const isConfirmed = hasRefImage && item.isConfirmed;
                            return (
                                <div
                                    key={item.id}
                                    className={cn(
                                        "flex items-center gap-1 px-1.5 py-0.5 rounded text-[10px] border transition-colors cursor-pointer",
                                        isConfirmed
                                            ? "bg-green-500/10 text-green-600 dark:text-green-300 border-green-200 dark:border-green-800"
                                            : (hasRefImage
                                                ? "bg-amber-500/10 text-amber-600 dark:text-amber-300 border-amber-200 dark:border-amber-800"
                                                : "bg-muted text-muted-foreground border-border")
                                    )}
                                    onClick={(e) => {
                                        e.stopPropagation();
                                        if (onInspectItem) {
                                            onInspectItem(item.id);
                                        }
                                    }}
                                    title={item.name}
                                >
                                    <Package className="h-3 w-3" />
                                    <span className="max-w-[60px] truncate">{item.name}</span>
                                </div>
                            );
                        })}
                    </div>
                )}

                {/* Shot Info */}
                <div className="mt-auto pt-2 flex items-center gap-2 text-[10px] text-muted-foreground dark:text-muted-foreground/90">
                    {(panel.cameraType || panel.cameraAngle) && (
                        <div className="px-1.5 py-0.5 rounded border bg-background/50 dark:bg-background/70">
                            {[panel.cameraType, panel.cameraAngle].filter(Boolean).map(v => formatCameraLabel(v)).join(" · ")}
                        </div>
                    )}
                    {panel.transitionType && (
                        <div className="px-1.5 py-0.5 rounded border bg-background/50 dark:bg-background/70 uppercase">
                            {formatTransitionLabel(panel.transitionType)}
                        </div>
                    )}
                </div>
            </div>

            {/* Quick Actions (Absolute positioned) */}
            <PanelQuickActions
                className="absolute right-2 top-2"
                onPreview={onDoubleClick}
                onRegenerateImage={onRegenerateImage}
                onDryRunImage={onDryRunImage}
                onGenerateVideo={onGenerateVideo}
                onDryRunVideo={onDryRunVideo}
                onInsertAfter={onInsertAfter}
                isInserting={isInserting}
                isRegeneratingImage={isRegeneratingImage}
                onDelete={onDelete}
                isDeleting={isDeleting}
                isGenerating={isGenerating}
            />
        </div>
    );
}
