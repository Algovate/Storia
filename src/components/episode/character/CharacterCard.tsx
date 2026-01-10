import { useState, useRef } from "react";
import Image from "next/image";
import { Button, Badge } from "@/components/ui";
import { Loader2, Check, Wand2, ChevronDown, ChevronUp, Edit2, Eye, Mic, Palette, User, Sparkles, Play, Pause } from "lucide-react";
import { cn } from "@/lib/utils";
import type { Character, VoiceConfig } from "@/types/episode";
import { VOICES } from "@/config/voice";
import { VOLCENGINE_VOICES } from "@/lib/ttsAdapters/volcengineVoices";
import { CharacterEditForm } from "./CharacterEditForm";
import { AttributeTag } from "./components/AttributeTag";
import { DetailGroup } from "./components/DetailGroup";
import { DetailItem } from "./components/DetailItem";
import { CharacterImprovementSection } from "./components/CharacterImprovementSection";

interface CharacterCardProps {
    character: Character;
    isGenerating: boolean;
    isExpanded: boolean;
    onGenerate: (appearanceData?: { appearance?: string; clothing?: string; colors?: string; characterName?: string; improvementNote?: string }) => void;
    onConfirm: (imageId?: string) => void;
    onImageClick?: () => void;
    onToggleExpand: () => void;
    onUpdate?: (updates: Partial<Character>) => void;
    onRevert?: () => void;
    ttsModel?: string;
}

export function CharacterCard({
    character,
    isGenerating,
    isExpanded,
    onGenerate,
    onConfirm,
    onImageClick,
    onToggleExpand,
    onUpdate,
    onRevert,
    ...rest
}: CharacterCardProps) {
    const [isEditing, setIsEditing] = useState(false);
    const [improvementNote, setImprovementNote] = useState("");
    const [isPreviewLoading, setIsPreviewLoading] = useState(false);
    const [isPlayingPreview, setIsPlayingPreview] = useState(false);
    const activeAudioRef = useRef<HTMLAudioElement | null>(null);

    const handlePlayPreview = async (e: React.MouseEvent) => {
        e.stopPropagation();

        // precise voice ID lookup
        const voiceId = character.voiceConfig?.voiceId || character.voiceId;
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

            const data = await response.json();
            const audio = new Audio(`data:audio/mp3;base64,${data.audio}`);

            audio.onended = () => {
                setIsPlayingPreview(false);
                activeAudioRef.current = null;
            };

            audio.onpause = () => {
                // handled by state update in click handler, but nice to rely on this if external pause happened
            }

            activeAudioRef.current = audio;
            await audio.play();
            setIsPlayingPreview(true);
        } catch (error) {
            console.error("Preview failed:", error);
            // Optional: show toast
        } finally {
            setIsPreviewLoading(false);
        }
    };

    // Initialize voiceConfig from character, or create from voiceId for backward compatibility
    const initialVoiceConfig: VoiceConfig = character.voiceConfig ||
        (character.voiceId ? { voiceId: character.voiceId } : { voiceId: "Puck" });

    const [editData, setEditData] = useState({
        name: character.name,
        description: character.description || "",
        appearance: character.appearance || "",
        clothing: character.clothing || "",
        colors: character.colors || "",
        gender: character.gender || "",
        ageRange: character.ageRange || "",
        voiceConfig: initialVoiceConfig,
    });

    const hasImage = (character.referenceImages && character.referenceImages.length > 0) || false;
    const confirmedImages = character.referenceImages?.filter(img => img.isConfirmed) || [];
    const allImages = character.referenceImages || [];

    const confirmedImage =
        confirmedImages.find(img => img.imageType === "portrait") ||
        confirmedImages.find(img => img.imageType === "sheet") ||
        confirmedImages[0];

    const latestImage = allImages.length > 0
        ? [...allImages].sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime())[0]
        : null;

    const displayImage = latestImage;
    const isConfirmed = displayImage?.isConfirmed || false;
    const hasUnconfirmedVersion = !isConfirmed && confirmedImage !== undefined;

    const handleSave = () => {
        // Convert voiceConfig to the format expected by API
        const updates: Partial<Character> = {
            name: editData.name,
            description: editData.description || null,
            appearance: editData.appearance,
            clothing: editData.clothing,
            colors: editData.colors,
            gender: editData.gender || null,
            ageRange: editData.ageRange || null,
            voiceConfig: editData.voiceConfig,
        };
        onUpdate?.(updates);
        setIsEditing(false);
    };

    const handleCancel = () => {
        const initialVoiceConfig: VoiceConfig = character.voiceConfig ||
            (character.voiceId ? { voiceId: character.voiceId } : { voiceId: "Puck" });
        setEditData({
            name: character.name,
            description: character.description ?? "",
            appearance: character.appearance || "",
            clothing: character.clothing || "",
            colors: character.colors || "",
            gender: character.gender ?? "",
            ageRange: character.ageRange ?? "",
            voiceConfig: initialVoiceConfig,
        });
        setIsEditing(false);
    };

    return (
        <div
            className={cn(
                "relative rounded-xl overflow-hidden border",
                "bg-card card-hover",
                isConfirmed && "ring-1 ring-green-500/50 border-green-500/50 bg-green-50/5 dark:bg-green-900/10",
                isExpanded && "ring-1 ring-primary/20",
                "group"
            )}
        >
            {/* Collapsed Header */}
            <div
                className="flex items-center gap-3 p-3 cursor-pointer hover:bg-muted/30 transition-colors"
                onClick={onToggleExpand}
            >
                {/* Thumbnail */}
                <div className="relative h-14 w-14 rounded-full overflow-hidden shrink-0 border bg-muted/50 shadow-sm ring-2 ring-background group-hover:scale-105 transition-transform duration-300">
                    {displayImage && displayImage.thumbnailUrl ? (
                        <Image
                            src={displayImage.thumbnailUrl}
                            alt={character.name}
                            fill
                            className="object-cover"
                            sizes="56px"
                        />
                    ) : (
                        <div className="absolute inset-0 flex items-center justify-center bg-muted/30">
                            {isGenerating ? (
                                <Loader2 className="h-5 w-5 animate-spin text-primary" />
                            ) : (
                                <User className="h-6 w-6 text-muted-foreground/20" />
                            )}
                        </div>
                    )}
                    {/* Status indicator */}
                    {isConfirmed && (
                        <div className="absolute bottom-0 right-0 h-4 w-4 rounded-full bg-green-500 flex items-center justify-center border-[1.5px] border-white dark:border-zinc-900 shadow-sm">
                            <Check className="h-2.5 w-2.5 text-white" />
                        </div>
                    )}
                    {hasImage && !isConfirmed && (
                        <div className="absolute bottom-0 right-0 h-4 w-4 rounded-full bg-amber-400 flex items-center justify-center border-[1.5px] border-white dark:border-zinc-900 animate-pulse shadow-sm" />
                    )}
                </div>

                {/* Info */}
                <div className="flex-1 min-w-0 flex flex-col justify-center gap-1.5">
                    <div className="flex items-center gap-2">
                        <h4 className="font-bold text-sm truncate text-foreground/90">{character.name}</h4>
                        {character.isMain && (
                            <Badge variant="secondary" className="h-4 px-1 text-[9px] uppercase font-bold tracking-wider bg-amber-500/10 text-amber-600 border-amber-200 dark:border-amber-800">
                                主角
                            </Badge>
                        )}
                    </div>

                    <div className="flex flex-col gap-1 text-xs text-muted-foreground">
                        {(character.voiceConfig?.voiceId || character.voiceId) && (
                            <div className="flex items-center gap-1 text-indigo-600/80 bg-indigo-500/5 px-1.5 py-0.5 rounded-full border border-indigo-500/10 shrink-0 whitespace-nowrap w-fit">
                                <Mic className="h-2.5 w-2.5" />
                                <span className="font-semibold text-[9px]">
                                    {VOICES.find(v => v.id === (character.voiceConfig?.voiceId || character.voiceId))?.name ||
                                        VOLCENGINE_VOICES.find(v => v.id === (character.voiceConfig?.voiceId || character.voiceId))?.name ||
                                        (character.voiceConfig?.voiceId || character.voiceId)}
                                </span>
                                <div
                                    className="ml-1 pl-1 border-l border-indigo-500/20 flex items-center cursor-pointer hover:text-indigo-800 transition-colors"
                                    onClick={handlePlayPreview}
                                    title="试听音色"
                                >
                                    {isPreviewLoading ? (
                                        <Loader2 className="h-2.5 w-2.5 animate-spin" />
                                    ) : isPlayingPreview ? (
                                        <Pause className="h-2.5 w-2.5" />
                                    ) : (
                                        <Play className="h-2.5 w-2.5" />
                                    )}
                                </div>
                            </div>
                        )}
                        <span className="line-clamp-2 opacity-70 text-[11px] leading-snug">
                            {character.description || "未提供描述"}
                        </span>
                    </div>
                </div>

                {/* Actions */}
                <div className="flex items-center gap-1 shrink-0 opacity-0 group-hover:opacity-100 transition-opacity duration-200">
                    <Button
                        size="icon"
                        variant="ghost"
                        className="h-8 w-8 rounded-full hover:bg-muted"
                        onClick={(e) => {
                            e.stopPropagation();
                            onGenerate();
                        }}
                        disabled={isGenerating}
                        title="完全重新生成"
                    >
                        {isGenerating ? <Loader2 className="h-4 w-4 animate-spin" /> : <Wand2 className="h-4 w-4" />}
                    </Button>
                    {hasImage && (
                        <Button
                            size="icon"
                            variant="ghost"
                            className="h-8 w-8 rounded-full hover:bg-blue-100 dark:hover:bg-blue-900/30"
                            onClick={(e) => {
                                e.stopPropagation();
                                if (!isExpanded) {
                                    onToggleExpand();
                                }
                                // Focus on improvement input after expansion
                                setTimeout(() => {
                                    const textarea = document.querySelector('[placeholder*="改进方向"]') as HTMLTextAreaElement;
                                    textarea?.focus();
                                }, 100);
                            }}
                            title="快速调整（AI编辑模式）"
                        >
                            <svg className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M11 5H6a2 2 0 00-2 2v11a2 2 0 002 2h11a2 2 0 002-2v-5m-1.414-9.414a2 2 0 112.828 2.828L11.828 15H9v-2.828l8.586-8.586z" />
                            </svg>
                        </Button>
                    )}
                    {hasImage && (
                        <Button
                            size="icon"
                            variant="ghost"
                            className={`h-8 w-8 rounded-full ${isConfirmed
                                ? 'bg-green-100 dark:bg-green-900/30 text-green-600'
                                : 'hover:bg-green-100 text-green-600'
                                }`}
                            onClick={(e) => {
                                e.stopPropagation();
                                if (!isConfirmed && displayImage?.id) {
                                    onConfirm(displayImage.id);
                                }
                            }}
                            disabled={isConfirmed}
                            title={isConfirmed ? "已确认" : "确认外观"}
                        >
                            <Check className="h-4 w-4" />
                        </Button>
                    )}
                    <div className="w-px h-4 bg-border/50 mx-1"></div>
                    {isExpanded ? (
                        <ChevronUp className="h-4 w-4 text-muted-foreground" />
                    ) : (
                        <ChevronDown className="h-4 w-4 text-muted-foreground" />
                    )}
                </div>
            </div>

            {/* Expanded Content */}
            {isExpanded && (
                <div className="border-t p-4 space-y-6 animate-in slide-in-from-top-2 duration-300 bg-muted/10">
                    {/* Full Reference Image (Large) */}
                    {displayImage && displayImage.imageUrl && (
                        <div
                            className="relative w-full aspect-video rounded-xl overflow-hidden bg-muted cursor-zoom-in group/image shadow-sm ring-1 ring-border/50"
                            onClick={onImageClick}
                        >
                            <Image
                                src={displayImage.imageUrl}
                                alt={character.name}
                                fill
                                className="object-cover group-hover/image:scale-105 transition-transform duration-700"
                                sizes="(max-width: 360px) 100vw, 360px"
                            />
                            <div className="absolute inset-0 flex items-center justify-center bg-black/0 group-hover/image:bg-black/20 transition-all duration-300">
                                <Eye className="h-8 w-8 text-white/0 group-hover/image:text-white/100 scale-90 group-hover/image:scale-100 transition-all duration-300 drop-shadow-md" />
                            </div>

                            {/* Floating Stats */}
                            {isConfirmed && (
                                <div className="absolute top-3 right-3 bg-green-500/90 backdrop-blur-sm text-white text-[10px] px-2.5 py-1 rounded-full font-bold shadow-sm flex items-center gap-1.5 border border-white/20">
                                    <Check className="h-3 w-3" /> 已确认
                                </div>
                            )}
                            {!isConfirmed && hasUnconfirmedVersion && (
                                <div className="absolute top-3 left-3 bg-amber-500/90 backdrop-blur-sm text-white text-[10px] px-2.5 py-1 rounded-full font-bold shadow-sm flex items-center gap-1.5 border border-white/20">
                                    待确认新版本
                                </div>
                            )}
                        </div>
                    )}

                    {/* Version Comparison - when unconfirmed version exists */}
                    {hasUnconfirmedVersion && confirmedImage && displayImage && (
                        <div className="space-y-3 p-4 bg-gradient-to-br from-amber-50/50 to-orange-50/50 dark:from-amber-950/20 dark:to-orange-950/20 rounded-xl border border-amber-200/50 dark:border-amber-800/30">
                            <div className="flex items-center gap-2 text-sm font-semibold text-amber-800 dark:text-amber-200">
                                <svg className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 16h-1v-4h-1m1-4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
                                </svg>
                                版本对比
                            </div>

                            <div className="grid grid-cols-2 gap-3">
                                <div className="space-y-1.5">
                                    <div className="text-[10px] font-bold text-amber-700 dark:text-amber-300 uppercase tracking-wider">新版本</div>
                                    <div className="relative aspect-video rounded-lg overflow-hidden bg-muted ring-2 ring-amber-400">
                                        <Image
                                            src={displayImage.imageUrl}
                                            alt="新版本"
                                            fill
                                            className="object-cover"
                                            sizes="180px"
                                        />
                                    </div>
                                </div>

                                <div className="space-y-1.5">
                                    <div className="text-[10px] font-bold text-green-700 dark:text-green-300 uppercase tracking-wider">当前确认版本</div>
                                    <div className="relative aspect-video rounded-lg overflow-hidden bg-muted ring-2 ring-green-400">
                                        <Image
                                            src={confirmedImage.imageUrl}
                                            alt="已确认版本"
                                            fill
                                            className="object-cover"
                                            sizes="180px"
                                        />
                                    </div>
                                </div>
                            </div>



                            <div className="flex gap-2 pt-2">
                                <Button
                                    size="sm"
                                    className="flex-1 bg-green-600 hover:bg-green-700 text-white"
                                    onClick={() => {
                                        if (displayImage?.id) {
                                            onConfirm(displayImage.id);
                                        }
                                    }}
                                >
                                    <Check className="h-3.5 w-3.5 mr-1.5" />
                                    确认新版
                                </Button>
                                {onRevert && (
                                    <Button
                                        size="sm"
                                        variant="outline"
                                        className="flex-1 border-amber-300 hover:bg-amber-50 dark:hover:bg-amber-950/30"
                                        onClick={onRevert}
                                    >
                                        ↩️ 恢复旧版
                                    </Button>
                                )}
                            </div>
                        </div>
                    )}

                    {/* Standalone Improvement Section - Always visible if there is an image */}
                    {displayImage && (
                        <CharacterImprovementSection
                            improvementNote={improvementNote}
                            onImprovementNoteChange={setImprovementNote}
                            onGenerate={onGenerate}
                            isGenerating={isGenerating}
                            character={character}
                        />
                    )}

                    {/* Character Info / Edit Form */}
                    {isEditing ? (
                        <CharacterEditForm
                            editData={editData}
                            onEditDataChange={setEditData}
                            onSave={handleSave}
                            onCancel={handleCancel}
                            ttsModel={rest.ttsModel}
                        />
                    ) : (
                        <div className="space-y-6">
                            {/* Quick Stats Row */}
                            <div className="flex flex-wrap gap-2 pb-2 border-b border-border/40">
                                <AttributeTag icon={User} label="性别" value={character.gender === 'male' ? '男' : character.gender === 'female' ? '女' : character.gender} />
                                <AttributeTag icon={Sparkles} label="年龄" value={character.ageRange} />
                            </div>

                            {/* Main Descriptions */}
                            <div className="space-y-4">
                                <DetailGroup icon={Palette} title="视觉外观">
                                    <div className="grid grid-cols-1 gap-3">
                                        <DetailItem label="外貌特征" content={character.appearance} />
                                        <DetailItem label="服装" content={character.clothing} />
                                        <DetailItem label="配色方案" content={character.colors} />
                                    </div>
                                </DetailGroup>

                                <DetailGroup icon={Sparkles} title="性格与背景">
                                    <div className="space-y-2">
                                        <DetailItem label="核心性格" content={character.personality} />
                                        <DetailItem label="背景故事" content={character.description} />
                                    </div>
                                </DetailGroup>
                            </div>

                            {/* Voice Section */}
                            {(character.voiceConfig?.voiceId || character.voiceId) && (
                                <div className="bg-gradient-to-br from-indigo-500/5 to-blue-500/5 rounded-xl p-3 border border-indigo-500/10 space-y-3 relative overflow-hidden">
                                    <div className="absolute top-0 right-0 w-16 h-16 bg-indigo-500/5 rounded-bl-3xl -mr-4 -mt-4"></div>

                                    <div className="flex items-center gap-2 text-xs font-bold text-indigo-700/80 dark:text-indigo-300">
                                        <Mic className="h-3.5 w-3.5" />
                                        <span>语音模型</span>
                                    </div>

                                    <div className="grid grid-cols-2 gap-y-3 gap-x-4 text-[11px]">
                                        <div className="flex flex-col gap-0.5">
                                            <span className="opacity-50 uppercase tracking-wider text-[9px] font-semibold">配音演员</span>
                                            <span className="font-medium text-foreground">
                                                {VOICES.find(v => v.id === (character.voiceConfig?.voiceId || character.voiceId))?.name ||
                                                    VOLCENGINE_VOICES.find(v => v.id === (character.voiceConfig?.voiceId || character.voiceId))?.name ||
                                                    (character.voiceConfig?.voiceId || character.voiceId)}
                                            </span>
                                        </div>
                                        {character.voiceConfig?.timbre && (
                                            <div className="flex flex-col gap-0.5">
                                                <span className="opacity-50 uppercase tracking-wider text-[9px] font-semibold">音色</span>
                                                <span className="font-medium text-foreground capitalize">{character.voiceConfig.timbre}</span>
                                            </div>
                                        )}
                                        {character.voiceConfig?.speed && (
                                            <div className="flex flex-col gap-0.5">
                                                <span className="opacity-50 uppercase tracking-wider text-[9px] font-semibold">语速</span>
                                                <span className="font-medium text-foreground capitalize">{character.voiceConfig.speed}</span>
                                            </div>
                                        )}
                                        {character.voiceConfig?.emotionVariation && (
                                            <div className="flex flex-col gap-0.5">
                                                <span className="opacity-50 uppercase tracking-wider text-[9px] font-semibold">动态</span>
                                                <span className="font-medium text-foreground">已启用</span>
                                            </div>
                                        )}
                                    </div>

                                    {character.voiceConfig?.speechHabits && (
                                        <div className="pt-2 border-t border-indigo-500/10 mt-1">
                                            <p className="text-[10px] text-indigo-800/70 dark:text-indigo-300/70 italic px-1 leading-relaxed">
                                                &ldquo;{character.voiceConfig.speechHabits}&rdquo;
                                            </p>
                                        </div>
                                    )}
                                </div>
                            )}

                            {onUpdate && (
                                <Button
                                    size="sm"
                                    variant="outline"
                                    className="w-full h-9 text-xs font-medium border-dashed hover:border-solid hover:bg-muted/50 transition-all"
                                    onClick={() => setIsEditing(true)}
                                >
                                    <Edit2 className="h-3.5 w-3.5 mr-2 opacity-50" />
                                    编辑角色资料
                                </Button>
                            )}
                        </div>
                    )}
                </div>
            )}
        </div>
    );
}

