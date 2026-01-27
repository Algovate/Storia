
import React from "react";
import Image from "next/image";
import type { Character } from "@/types/episode";
import { Badge } from "@/components/ui/Badge";
import { ScrollArea } from "@/components/ui";
import { User, Palette, Shirt, Sparkles, History, ImageIcon, Pencil } from "lucide-react";
import { cn } from "@/lib/infra/utils";
import { Button } from "@/components/ui/Button";

interface ReferenceImageDisplay {
    id: string;
    imageUrl: string;
    thumbnailUrl: string | null;
    imageType: string;
    createdAt: Date;
}

interface CharacterDetailViewProps {
    character: Character;
    onImageClick?: (images: ReferenceImageDisplay[], index: number, title: string) => void;
    onEdit?: () => void;
}

export function CharacterDetailView({ character, onImageClick, onEdit }: CharacterDetailViewProps) {
    // Determine the main display image (Prioritize three_view/sheet)
    const defaultForm = character.defaultForm;
    const referenceImages: ReferenceImageDisplay[] = [];

    if (defaultForm) {
        if (defaultForm.threeViewImageUrl) referenceImages.push({ id: "three_view", imageUrl: defaultForm.threeViewImageUrl, imageType: "three_view", thumbnailUrl: null, createdAt: defaultForm.updatedAt });
        if (defaultForm.faceSheetImageUrl) referenceImages.push({ id: "sheet", imageUrl: defaultForm.faceSheetImageUrl, imageType: "sheet", thumbnailUrl: null, createdAt: defaultForm.updatedAt });
        if (defaultForm.itemDesignImageUrl) referenceImages.push({ id: "item_design", imageUrl: defaultForm.itemDesignImageUrl, imageType: "item_design", thumbnailUrl: null, createdAt: defaultForm.updatedAt });
        if (defaultForm.actionPoseImageUrl) referenceImages.push({ id: "action_pose", imageUrl: defaultForm.actionPoseImageUrl, imageType: "action_pose", thumbnailUrl: null, createdAt: defaultForm.updatedAt });
        if (defaultForm.outfitDesignImageUrl) referenceImages.push({ id: "outfit_design", imageUrl: defaultForm.outfitDesignImageUrl, imageType: "outfit_design", thumbnailUrl: null, createdAt: defaultForm.updatedAt });
    }

    const displayImage = referenceImages.length ? [...referenceImages].sort((x, y) => {
        const typeScore = (type: string) => {
            if (type === "three_view") return 3;
            if (type === "sheet") return 2;
            return 1;
        };
        const scoreDiff = typeScore(y.imageType) - typeScore(x.imageType);
        if (scoreDiff !== 0) return scoreDiff;
        return 0;
    })[0] : null;

    const mainImage = displayImage?.imageUrl || null;

    // Prioritize single form data if exists
    const singleForm = character.forms?.length === 1 ? character.forms[0] : null;

    // Resolve attributes (single form override > character base)
    const appearance = singleForm?.appearance || character.appearance;
    const clothing = singleForm?.clothing || character.clothing;
    const colors = singleForm?.colors || character.colors;

    return (
        <div className="flex flex-col h-full bg-background relative overflow-hidden">
            {/* 1. Hero Header */}
            <div className="relative w-full h-48 shrink-0 overflow-hidden">
                {/* Blurred Background Layer */}
                <div className="absolute inset-0 bg-muted">
                    {mainImage && (
                        <Image
                            src={mainImage}
                            alt="Background"
                            fill
                            className="object-cover opacity-30 blur-xl scale-110"
                        />
                    )}
                    <div className="absolute inset-0 bg-gradient-to-b from-transparent to-background/90" />
                </div>

                {/* Content Layer */}
                <div className="absolute bottom-0 left-0 right-0 p-6 flex items-end gap-4 z-10">
                    {/* Avatar */}
                    <div className="w-24 h-24 rounded-xl border-4 border-background bg-muted shadow-xl overflow-hidden shrink-0 relative group">
                        {mainImage ? (
                            <Image
                                src={mainImage}
                                alt={character.name}
                                fill
                                className="object-cover"
                            />
                        ) : (
                            <div className="w-full h-full flex items-center justify-center bg-secondary/50">
                                <User className="w-8 h-8 text-muted-foreground/50" />
                            </div>
                        )}
                    </div>

                    {/* Title & Role */}
                    <div className="flex-1 min-w-0 mb-1">
                        <div className="flex items-center gap-2 mb-1">
                            <h1 className="text-2xl font-bold tracking-tight text-foreground truncate shadow-sm">
                                {character.name}
                            </h1>
                            {character.storyRole && (
                                <Badge variant="secondary" className="bg-background/80 backdrop-blur-sm shadow-sm border-none">
                                    {character.storyRole}
                                </Badge>
                            )}
                        </div>
                        <p className="text-sm text-foreground/70 truncate font-medium">
                            {character.profession || "未设定职业"}
                        </p>
                    </div>

                    {/* Edit Button (Action) */}
                    {onEdit && (
                        <div className="mb-2 shrink-0">
                            <Button
                                variant="secondary"
                                size="sm"
                                onClick={onEdit}
                                className="h-8 w-8 p-0 rounded-full bg-background/50 hover:bg-background/80 backdrop-blur-md shadow-sm border-none transition-all"
                                title="编辑角色"
                            >
                                <Pencil className="w-3.5 h-3.5 text-foreground/80" />
                            </Button>
                        </div>
                    )}
                </div>
            </div>

            {/* 2. Scrollable Content */}
            <ScrollArea className="flex-1">
                <div className="p-6 space-y-8 pb-24 animate-in fade-in slide-in-from-bottom-4 duration-500">

                    {/* 2.1 Basic Stats Grid */}
                    <div className="grid grid-cols-2 gap-3">
                        {character.gender && (
                            <div className="bg-muted/30 p-3 rounded-lg border border-border/50">
                                < span className="text-[10px] uppercase text-muted-foreground font-semibold tracking-wider block mb-1">性别</span>
                                <span className="text-sm font-medium">{character.gender === "male" ? "男" : character.gender === "female" ? "女" : character.gender}</span>
                            </div>
                        )}
                        {(character.age || character.ageRange) && (
                            <div className="bg-muted/30 p-3 rounded-lg border border-border/50">
                                <span className="text-[10px] uppercase text-muted-foreground font-semibold tracking-wider block mb-1">年龄</span>
                                <span className="text-sm font-medium">{character.age || character.ageRange}</span>
                            </div>
                        )}
                    </div>

                    {/* 2.2 Description / Story */}
                    {(character.description || character.background || character.personality) && (
                        <div className="space-y-6">
                            {character.description && (
                                <div>
                                    <div className="flex items-center gap-2 mb-2 text-muted-foreground">
                                        <Sparkles className="w-4 h-4" />
                                        <h3 className="text-xs font-semibold uppercase tracking-wider">简介</h3>
                                    </div>
                                    <p className="text-sm leading-relaxed text-foreground/90 bg-muted/20 p-4 rounded-lg border border-border/40">
                                        {character.description}
                                    </p>
                                </div>
                            )}

                            {character.personality && (
                                <div>
                                    <div className="flex items-center gap-2 mb-2 text-muted-foreground">
                                        <User className="w-4 h-4" />
                                        <h3 className="text-xs font-semibold uppercase tracking-wider">性格特征</h3>
                                    </div>
                                    <p className="text-sm leading-relaxed text-foreground/90">
                                        {character.personality}
                                    </p>
                                </div>
                            )}

                            {character.background && (
                                <div>
                                    <div className="flex items-center gap-2 mb-2 text-muted-foreground">
                                        <History className="w-4 h-4" />
                                        <h3 className="text-xs font-semibold uppercase tracking-wider">背景故事</h3>
                                    </div>
                                    <p className="text-sm leading-relaxed text-foreground/80 italic border-l-2 pl-4 border-primary/20">
                                        {character.background}
                                    </p>
                                </div>
                            )}
                        </div>
                    )}

                    {/* 2.3 Visual Identity Section */}
                    {(appearance || clothing || colors) && (
                        <div className="space-y-4">
                            <div className="flex items-center gap-2 mb-2 text-muted-foreground border-b pb-2">
                                <Palette className="w-4 h-4" />
                                <h3 className="text-xs font-semibold uppercase tracking-wider">视觉设定</h3>
                            </div>

                            <dl className="space-y-4">
                                {appearance && (
                                    <div className="grid grid-cols-[60px_1fr] gap-4">
                                        <dt className="text-xs text-muted-foreground font-medium pt-1">外貌</dt>
                                        <dd className="text-sm text-foreground/90 leading-relaxed">{appearance}</dd>
                                    </div>
                                )}
                                {clothing && (
                                    <div className="grid grid-cols-[60px_1fr] gap-4">
                                        <dt className="text-xs text-muted-foreground font-medium pt-1 flex items-center gap-1">
                                            <Shirt className="w-3 h-3" /> 服装
                                        </dt>
                                        <dd className="text-sm text-foreground/90 leading-relaxed">{clothing}</dd>
                                    </div>
                                )}
                                {colors && (
                                    <div className="grid grid-cols-[60px_1fr] gap-4">
                                        <dt className="text-xs text-muted-foreground font-medium pt-1">配色</dt>
                                        <dd className="text-sm text-foreground/90 leading-relaxed flex flex-wrap gap-2 items-center">
                                            {/* Try to parse standard "Red, Blue" or Hex if possible, otherwise just text */}
                                            {colors}
                                        </dd>
                                    </div>
                                )}
                            </dl>
                        </div>
                    )}

                    {/* 2.4 Reference Gallery */}
                    {referenceImages.length > 0 && (
                        <div>
                            <div className="flex items-center justify-between mb-3">
                                <div className="flex items-center gap-2 text-muted-foreground">
                                    <ImageIcon className="w-4 h-4" />
                                    <h3 className="text-xs font-semibold uppercase tracking-wider">参考图库</h3>
                                </div>
                                <span className="text-[10px] text-muted-foreground/70 bg-muted px-2 py-0.5 rounded-full">
                                    {referenceImages.length}
                                </span>
                            </div>

                            <div className="grid grid-cols-3 gap-2">
                                {referenceImages.map((img, idx) => {
                                    const getTypeLabel = (type: string) => {
                                        switch (type) {
                                            case "three_view": return "三视图";
                                            case "sheet": return "面部特写";
                                            case "item_design": return "物品";
                                            case "action_pose": return "动作";
                                            case "outfit_design": return "服饰";
                                            default: return type;
                                        }
                                    };
                                    return (
                                        <button
                                            key={img.id}
                                            onClick={() => onImageClick?.(referenceImages, idx, character.name)}
                                            className="relative aspect-square rounded-lg overflow-hidden bg-muted group hover:ring-2 hover:ring-primary/50 transition-all focus:outline-none focus:ring-2 focus:ring-primary"
                                        >
                                            <Image
                                                src={img.imageUrl || img.thumbnailUrl || ''}
                                                alt={img.imageType || "Ref"}
                                                fill
                                                className="object-cover transition-transform duration-500 group-hover:scale-110"
                                            />
                                            <div className="absolute inset-0 bg-gradient-to-t from-black/60 via-transparent to-transparent opacity-0 group-hover:opacity-100 transition-opacity flex items-end p-2">
                                                <span className="text-[9px] text-white font-medium truncate w-full text-center">
                                                    {getTypeLabel(img.imageType)}
                                                </span>
                                            </div>
                                        </button>
                                    );
                                })}
                            </div>
                        </div>
                    )}
                </div>
            </ScrollArea>
        </div>
    );
}
