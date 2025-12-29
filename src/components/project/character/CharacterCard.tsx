import { useState } from "react";
import Image from "next/image";
import { Button, Badge } from "@/components/ui";
import { Loader2, Check, Wand2, Star, ChevronDown, ChevronUp, Edit2, Eye, Mic, Users } from "lucide-react";
import { cn } from "@/lib/utils";
import type { Character, VoiceConfig } from "@/types/project";
import { VOICES } from "@/config/voice";
import { CharacterEditForm } from "./CharacterEditForm";

interface CharacterCardProps {
    character: Character;
    isGenerating: boolean;
    isExpanded: boolean;
    onGenerate: () => void;
    onConfirm: () => void;
    onImageClick?: () => void;
    onToggleExpand: () => void;
    onUpdate?: (updates: Partial<Character>) => void;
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
    ...rest
}: CharacterCardProps) {
    const [isEditing, setIsEditing] = useState(false);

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

    const hasImage = !!character.referenceImage?.imageUrl;
    const isConfirmed = character.referenceImage?.isConfirmed;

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
                "relative rounded-xl overflow-hidden border transition-all duration-300",
                "bg-card hover:shadow-lg",
                isConfirmed && "ring-2 ring-green-500/30 border-green-500/50",
                isExpanded && "shadow-xl"
            )}
        >
            {/* Collapsed Header */}
            <div
                className="flex items-center gap-3 p-3 cursor-pointer hover:bg-muted/30 transition-colors"
                onClick={onToggleExpand}
            >
                {/* Thumbnail */}
                <div className="relative h-14 w-14 rounded-lg overflow-hidden shrink-0 border bg-muted/50">
                    {hasImage && character.referenceImage?.thumbnailUrl ? (
                        <Image
                            src={character.referenceImage.thumbnailUrl}
                            alt={character.name}
                            fill
                            className="object-cover"
                            sizes="56px"
                        />
                    ) : (
                        <div className="absolute inset-0 flex items-center justify-center">
                            {isGenerating ? (
                                <Loader2 className="h-4 w-4 animate-spin text-primary" />
                            ) : (
                                <Users className="h-5 w-5 text-muted-foreground/30" />
                            )}
                        </div>
                    )}
                    {/* Status indicator */}
                    {isConfirmed && (
                        <div className="absolute -top-1 -right-1 h-4 w-4 rounded-full bg-green-500 flex items-center justify-center border-2 border-card">
                            <Check className="h-2.5 w-2.5 text-white" />
                        </div>
                    )}
                    {hasImage && !isConfirmed && (
                        <div className="absolute -top-1 -right-1 h-3 w-3 rounded-full bg-yellow-500 animate-pulse border-2 border-card" />
                    )}
                </div>

                {/* Info */}
                <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2">
                        <h4 className="font-semibold text-sm truncate">{character.name}</h4>
                        {character.isMain && (
                            <Badge variant="secondary" className="h-4 px-1.5 text-[9px] bg-yellow-500/10 text-yellow-600 border-yellow-500/30">
                                <Star className="h-2.5 w-2.5 mr-0.5" />
                                主角
                            </Badge>
                        )}
                        {(character.voiceConfig?.voiceId || character.voiceId) && (
                            <Badge variant="secondary" className="h-4 px-1.5 text-[9px] bg-purple-500/10 text-purple-600 border-purple-500/30">
                                <Mic className="h-2.5 w-2.5 mr-0.5" />
                                {VOICES.find(v => v.id === (character.voiceConfig?.voiceId || character.voiceId))?.name || (character.voiceConfig?.voiceId || character.voiceId)}
                            </Badge>
                        )}
                    </div>
                    <p className="text-xs text-muted-foreground truncate mt-0.5">
                        {character.description || "暂无描述"}
                    </p>
                </div>

                {/* Actions */}
                <div className="flex items-center gap-1 shrink-0">
                    <Button
                        size="icon"
                        variant="ghost"
                        className="h-7 w-7"
                        onClick={(e) => {
                            e.stopPropagation();
                            onGenerate();
                        }}
                        disabled={isGenerating}
                        title={hasImage ? "重新生成" : "生成头像"}
                    >
                        {isGenerating ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Wand2 className="h-3.5 w-3.5" />}
                    </Button>
                    {hasImage && !isConfirmed && (
                        <Button
                            size="icon"
                            className="h-7 w-7 bg-green-600 hover:bg-green-700 text-white"
                            onClick={(e) => {
                                e.stopPropagation();
                                onConfirm();
                            }}
                            title="确认设定"
                        >
                            <Check className="h-3.5 w-3.5" />
                        </Button>
                    )}
                    {isExpanded ? (
                        <ChevronUp className="h-4 w-4 text-muted-foreground" />
                    ) : (
                        <ChevronDown className="h-4 w-4 text-muted-foreground" />
                    )}
                </div>
            </div>

            {/* Expanded Content */}
            {isExpanded && (
                <div className="border-t p-4 space-y-4 animate-in slide-in-from-top-2 duration-200">
                    {/* Full Reference Image */}
                    {hasImage && character.referenceImage?.imageUrl && (
                        <div
                            className="relative aspect-square rounded-lg overflow-hidden bg-muted cursor-pointer hover:opacity-90 transition-opacity"
                            onClick={onImageClick}
                        >
                            <Image
                                src={character.referenceImage.imageUrl}
                                alt={character.name}
                                fill
                                className="object-cover"
                                sizes="300px"
                            />
                            <div className="absolute inset-0 flex items-center justify-center bg-black/0 hover:bg-black/30 transition-colors">
                                <Eye className="h-8 w-8 text-white opacity-0 hover:opacity-100 transition-opacity" />
                            </div>
                        </div>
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
                        <div className="space-y-3">
                            {character.description && (
                                <div>
                                    <label className="text-[10px] font-medium text-muted-foreground uppercase tracking-wider">简介</label>
                                    <p className="text-sm text-foreground mt-1">{character.description}</p>
                                </div>
                            )}
                            {character.appearance && (
                                <div>
                                    <label className="text-[10px] font-medium text-muted-foreground uppercase tracking-wider">外貌</label>
                                    <p className="text-sm text-foreground mt-1">{character.appearance}</p>
                                </div>
                            )}
                            {character.clothing && (
                                <div>
                                    <label className="text-[10px] font-medium text-muted-foreground uppercase tracking-wider">服装</label>
                                    <p className="text-sm text-foreground mt-1">{character.clothing}</p>
                                </div>
                            )}
                            {character.colors && (
                                <div>
                                    <label className="text-[10px] font-medium text-muted-foreground uppercase tracking-wider">配色</label>
                                    <p className="text-sm text-foreground mt-1">{character.colors}</p>
                                </div>
                            )}
                            {character.gender && (
                                <div>
                                    <label className="text-[10px] font-medium text-muted-foreground uppercase tracking-wider">性别</label>
                                    <p className="text-sm text-foreground mt-1">
                                        {character.gender === 'male' ? '男' : character.gender === 'female' ? '女' : '其他'}
                                    </p>
                                </div>
                            )}
                            {character.ageRange && (
                                <div>
                                    <label className="text-[10px] font-medium text-muted-foreground uppercase tracking-wider">年龄感</label>
                                    <p className="text-sm text-foreground mt-1">
                                        {character.ageRange === 'child' ? '儿童' :
                                            character.ageRange === 'teen' ? '青少年' :
                                                character.ageRange === 'adult' ? '成人' :
                                                    character.ageRange === 'elder' ? '老年' : character.ageRange}
                                    </p>
                                </div>
                            )}
                            {(character.voiceConfig?.voiceId || character.voiceId) && (
                                <div>
                                    <label className="text-[10px] font-medium text-muted-foreground uppercase tracking-wider">配音</label>
                                    <div className="text-sm text-foreground mt-1 space-y-1">
                                        <p>
                                            {VOICES.find(v => v.id === (character.voiceConfig?.voiceId || character.voiceId))?.name || (character.voiceConfig?.voiceId || character.voiceId)}
                                            {VOICES.find(v => v.id === (character.voiceConfig?.voiceId || character.voiceId))?.gender === 'male' ? ' (男)' : ' (女)'}
                                        </p>
                                        {character.voiceConfig && (
                                            <div className="text-xs text-muted-foreground space-y-0.5">
                                                {character.voiceConfig.timbre && (
                                                    <p>音色: {character.voiceConfig.timbre === 'light' ? '轻' : '厚'}</p>
                                                )}
                                                {character.voiceConfig.speed && (
                                                    <p>语速: {character.voiceConfig.speed === 'slow' ? '慢' : character.voiceConfig.speed === 'fast' ? '快' : '中'}</p>
                                                )}
                                                {character.voiceConfig.emotionVariation && (
                                                    <p>支持情绪变化</p>
                                                )}
                                                {character.voiceConfig.speechHabits && (
                                                    <p>说话习惯: {character.voiceConfig.speechHabits}</p>
                                                )}
                                            </div>
                                        )}
                                    </div>
                                </div>
                            )}
                            {onUpdate && (
                                <Button
                                    size="sm"
                                    variant="outline"
                                    className="w-full mt-2"
                                    onClick={() => setIsEditing(true)}
                                >
                                    <Edit2 className="h-3.5 w-3.5 mr-1.5" />
                                    编辑角色信息
                                </Button>
                            )}
                        </div>
                    )}
                </div>
            )}
        </div>
    );
}
