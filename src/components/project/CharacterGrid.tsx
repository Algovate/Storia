"use client";

import Image from "next/image";
import { useState } from "react";
import { Button, Textarea, Input, Badge } from "@/components/ui";
import {
    Loader2, Check, Wand2, Zap, Users, Star,
    ChevronDown, ChevronUp, Edit2, Save, X, Eye, Mic
} from "lucide-react";
import { cn } from "@/lib/utils";
import type { Character, VoiceConfig } from "@/types/project";

// ============================================================================
// Types
// ============================================================================

// Google Gemini Voices
const VOICES = [
    { id: "Puck", name: "Puck", gender: "male" },
    { id: "Charon", name: "Charon", gender: "male" },
    { id: "Kore", name: "Kore", gender: "female" },
    { id: "Fenrir", name: "Fenrir", gender: "male" },
    { id: "Aoede", name: "Aoede", gender: "female" },
] as const;

interface CharacterGridProps {
    characters: Character[];
    generatingId: string | null;
    onGenerate: (characterId: string) => void;
    onConfirm: (characterId: string) => void;
    onBatchGenerate: () => void;
    onBatchConfirm: () => void;
    isBatchGenerating?: boolean;
    onImageClick?: (characterId: string) => void;
    onCharacterUpdate?: (characterId: string, updates: Partial<Character>) => void;
    compact?: boolean;
}

interface CharacterCardProps {
    character: Character;
    isGenerating: boolean;
    isExpanded: boolean;
    onGenerate: () => void;
    onConfirm: () => void;
    onImageClick?: () => void;
    onToggleExpand: () => void;
    onUpdate?: (updates: Partial<Character>) => void;
}

// ============================================================================
// Sub-components
// ============================================================================

function EmptyState() {
    return (
        <div className="flex flex-col items-center justify-center py-8 text-center">
            <div className="h-12 w-12 rounded-full bg-muted/50 flex items-center justify-center mb-3">
                <Users className="h-6 w-6 text-muted-foreground/50" />
            </div>
            <p className="text-xs text-muted-foreground">
                解析故事后自动识别角色
            </p>
        </div>
    );
}

function CharacterCard({
    character,
    isGenerating,
    isExpanded,
    onGenerate,
    onConfirm,
    onImageClick,
    onToggleExpand,
    onUpdate,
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
                        <div className="space-y-3">
                            <div>
                                <label className="text-[10px] font-medium text-muted-foreground uppercase tracking-wider">名称</label>
                                <Input
                                    value={editData.name}
                                    onChange={(e) => setEditData({ ...editData, name: e.target.value })}
                                    className="h-8 text-sm mt-1"
                                />
                            </div>
                            <div>
                                <label className="text-[10px] font-medium text-muted-foreground uppercase tracking-wider">简介</label>
                                <Textarea
                                    value={editData.description}
                                    onChange={(e) => setEditData({ ...editData, description: e.target.value })}
                                    className="min-h-[60px] text-sm mt-1 resize-none"
                                />
                            </div>
                            <div>
                                <label className="text-[10px] font-medium text-muted-foreground uppercase tracking-wider">外貌</label>
                                <Textarea
                                    value={editData.appearance}
                                    onChange={(e) => setEditData({ ...editData, appearance: e.target.value })}
                                    className="min-h-[60px] text-sm mt-1 resize-none"
                                />
                            </div>
                            <div>
                                <label className="text-[10px] font-medium text-muted-foreground uppercase tracking-wider">服装</label>
                                <Input
                                    value={editData.clothing}
                                    onChange={(e) => setEditData({ ...editData, clothing: e.target.value })}
                                    className="h-8 text-sm mt-1"
                                />
                            </div>
                            <div>
                                <label className="text-[10px] font-medium text-muted-foreground uppercase tracking-wider">配色</label>
                                <Input
                                    value={editData.colors}
                                    onChange={(e) => setEditData({ ...editData, colors: e.target.value })}
                                    className="h-8 text-sm mt-1"
                                    placeholder="如: 蓝色, 白色"
                                />
                            </div>
                            <div>
                                <label className="text-[10px] font-medium text-muted-foreground uppercase tracking-wider">性别</label>
                                <select
                                    value={editData.gender}
                                    onChange={(e) => setEditData({ ...editData, gender: e.target.value })}
                                    className="flex h-8 w-full items-center justify-between rounded-md border border-input bg-background px-3 py-2 text-sm ring-offset-background placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-ring focus:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50 mt-1"
                                >
                                    <option value="">未设置</option>
                                    <option value="male">男</option>
                                    <option value="female">女</option>
                                    <option value="other">其他</option>
                                </select>
                            </div>
                            <div>
                                <label className="text-[10px] font-medium text-muted-foreground uppercase tracking-wider">年龄感</label>
                                <select
                                    value={editData.ageRange}
                                    onChange={(e) => setEditData({ ...editData, ageRange: e.target.value })}
                                    className="flex h-8 w-full items-center justify-between rounded-md border border-input bg-background px-3 py-2 text-sm ring-offset-background placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-ring focus:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50 mt-1"
                                >
                                    <option value="">未设置</option>
                                    <option value="child">儿童</option>
                                    <option value="teen">青少年</option>
                                    <option value="adult">成人</option>
                                    <option value="elder">老年</option>
                                </select>
                            </div>
                            
                            {/* Voice Configuration Section */}
                            <div className="pt-2 border-t">
                                <label className="text-[10px] font-medium text-muted-foreground uppercase tracking-wider mb-2 block">音线配置</label>
                                
                                <div className="space-y-2">
                                    <div>
                                        <label className="text-[10px] text-muted-foreground">基础音色</label>
                                        <select
                                            value={editData.voiceConfig.voiceId}
                                            onChange={(e) => setEditData({ 
                                                ...editData, 
                                                voiceConfig: { ...editData.voiceConfig, voiceId: e.target.value }
                                            })}
                                            className="flex h-8 w-full items-center justify-between rounded-md border border-input bg-background px-3 py-2 text-sm ring-offset-background placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-ring focus:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50 mt-1"
                                        >
                                            {VOICES.map(voice => (
                                                <option key={voice.id} value={voice.id}>
                                                    {voice.name} ({voice.gender === 'male' ? '男' : '女'})
                                                </option>
                                            ))}
                                        </select>
                                    </div>
                                    
                                    <div>
                                        <label className="text-[10px] text-muted-foreground">音色</label>
                                        <select
                                            value={editData.voiceConfig.timbre || ""}
                                            onChange={(e) => setEditData({ 
                                                ...editData, 
                                                voiceConfig: { 
                                                    ...editData.voiceConfig, 
                                                    timbre: e.target.value ? (e.target.value as 'light' | 'thick') : undefined 
                                                }
                                            })}
                                            className="flex h-8 w-full items-center justify-between rounded-md border border-input bg-background px-3 py-2 text-sm ring-offset-background placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-ring focus:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50 mt-1"
                                        >
                                            <option value="">默认</option>
                                            <option value="light">轻</option>
                                            <option value="thick">厚</option>
                                        </select>
                                    </div>
                                    
                                    <div>
                                        <label className="text-[10px] text-muted-foreground">语速</label>
                                        <select
                                            value={editData.voiceConfig.speed || ""}
                                            onChange={(e) => setEditData({ 
                                                ...editData, 
                                                voiceConfig: { 
                                                    ...editData.voiceConfig, 
                                                    speed: e.target.value ? (e.target.value as 'slow' | 'normal' | 'fast') : undefined 
                                                }
                                            })}
                                            className="flex h-8 w-full items-center justify-between rounded-md border border-input bg-background px-3 py-2 text-sm ring-offset-background placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-ring focus:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50 mt-1"
                                        >
                                            <option value="">默认 (normal)</option>
                                            <option value="slow">慢</option>
                                            <option value="normal">中</option>
                                            <option value="fast">快</option>
                                        </select>
                                    </div>
                                    
                                    <div className="flex items-center gap-2">
                                        <input
                                            type="checkbox"
                                            id="emotionVariation"
                                            checked={editData.voiceConfig.emotionVariation || false}
                                            onChange={(e) => setEditData({ 
                                                ...editData, 
                                                voiceConfig: { 
                                                    ...editData.voiceConfig, 
                                                    emotionVariation: e.target.checked 
                                                }
                                            })}
                                            className="h-4 w-4 rounded border-gray-300"
                                        />
                                        <label htmlFor="emotionVariation" className="text-[10px] text-muted-foreground">
                                            支持情绪变化
                                        </label>
                                    </div>
                                    
                                    <div>
                                        <label className="text-[10px] text-muted-foreground">说话习惯</label>
                                        <Input
                                            value={editData.voiceConfig.speechHabits || ""}
                                            onChange={(e) => setEditData({ 
                                                ...editData, 
                                                voiceConfig: { 
                                                    ...editData.voiceConfig, 
                                                    speechHabits: e.target.value || undefined 
                                                }
                                            })}
                                            className="h-8 text-sm mt-1"
                                            placeholder="如：喜欢用'嗯'开头"
                                        />
                                    </div>
                                </div>
                            </div>
                            <div className="flex gap-2 pt-2">
                                <Button size="sm" variant="outline" onClick={handleCancel} className="flex-1">
                                    <X className="h-3.5 w-3.5 mr-1" />
                                    取消
                                </Button>
                                <Button size="sm" onClick={handleSave} className="flex-1">
                                    <Save className="h-3.5 w-3.5 mr-1" />
                                    保存
                                </Button>
                            </div>
                        </div>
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

// ============================================================================
// Main Component
// ============================================================================

export function CharacterGrid({
    characters,
    generatingId,
    onGenerate,
    onConfirm,
    onBatchGenerate,
    onBatchConfirm,
    isBatchGenerating = false,
    onImageClick,
    onCharacterUpdate,
}: CharacterGridProps) {
    const [expandedId, setExpandedId] = useState<string | null>(null);

    const confirmedCount = characters.filter((c) => c.referenceImage?.isConfirmed).length;
    const allConfirmed = characters.length > 0 && characters.every((c) => c.referenceImage?.isConfirmed);
    const hasAnyImage = characters.some((c) => c.referenceImage?.imageUrl);
    const allHaveImages = characters.every((c) => c.referenceImage?.imageUrl);

    if (characters.length === 0) {
        return <EmptyState />;
    }

    return (
        <div className="space-y-3">
            {/* Header with stats and actions */}
            <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                    <span className="text-xs font-semibold text-foreground">角色列表</span>
                    <span className={cn(
                        "text-[10px] px-1.5 py-0.5 rounded-full font-medium",
                        allConfirmed
                            ? "bg-green-500/10 text-green-600"
                            : "bg-muted text-muted-foreground"
                    )}>
                        {confirmedCount} / {characters.length} 已确认
                    </span>
                </div>

                <div className="flex gap-1">
                    <Button
                        variant="ghost"
                        size="sm"
                        className="h-6 px-2 text-xs gap-1"
                        onClick={onBatchGenerate}
                        disabled={isBatchGenerating || allHaveImages}
                        title="批量生成"
                    >
                        {isBatchGenerating ? <Loader2 className="h-3 w-3 animate-spin" /> : <Zap className="h-3 w-3" />}
                        生成
                    </Button>
                    <Button
                        variant="ghost"
                        size="sm"
                        className="h-6 px-2 text-xs gap-1"
                        onClick={onBatchConfirm}
                        disabled={!hasAnyImage || allConfirmed}
                        title="批量确认"
                    >
                        <Check className="h-3 w-3" />
                        确认
                    </Button>
                </div>
            </div>

            {/* Progress bar */}
            {characters.length > 0 && (
                <div className="h-1 bg-muted rounded-full overflow-hidden">
                    <div
                        className={cn(
                            "h-full transition-all duration-500 rounded-full",
                            allConfirmed ? "bg-green-500" : "bg-primary"
                        )}
                        style={{ width: `${(confirmedCount / characters.length) * 100}%` }}
                    />
                </div>
            )}

            {/* Character List */}
            <div className="space-y-2">
                {characters.map((character) => (
                    <CharacterCard
                        key={character.id}
                        character={character}
                        isGenerating={generatingId === character.id}
                        isExpanded={expandedId === character.id}
                        onGenerate={() => onGenerate(character.id)}
                        onConfirm={() => onConfirm(character.id)}
                        onImageClick={onImageClick ? () => onImageClick(character.id) : undefined}
                        onToggleExpand={() => setExpandedId(expandedId === character.id ? null : character.id)}
                        onUpdate={onCharacterUpdate ? (updates) => onCharacterUpdate(character.id, updates) : undefined}
                    />
                ))}
            </div>

            {/* Status message */}
            {!allConfirmed && hasAnyImage && (
                <p className="text-[10px] text-center text-muted-foreground">
                    请确认所有角色设定以继续
                </p>
            )}
        </div>
    );
}
