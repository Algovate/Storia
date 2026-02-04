import React from "react";
import { User, Palette, Shirt, Sparkles } from "lucide-react";
import type { Character, SeriesCharacter, CharacterForm } from "@/types/episode";
import { ColorDisplay } from "./ColorDisplay";

interface BaseCharacterInfoProps {
    character: Character | SeriesCharacter;
    currentForm?: CharacterForm;
    mode?: 'compact' | 'full';
}

/**
 * Shared character information display component
 * Used by both Episode-level and Series-level character detail views
 */
export function BaseCharacterInfo({
    character,
    currentForm,
    mode = 'full'
}: BaseCharacterInfoProps) {
    // Resolve attributes (Form overrides Character)
    const appearance = currentForm?.appearance || character.appearance;
    const clothing = currentForm?.clothing || character.clothing;
    const colors = currentForm?.colors || character.colors;

    if (mode === 'compact') {
        return (
            <div className="space-y-2">
                {/* Basic Specs Grid */}
                <div className="grid grid-cols-2 gap-2">
                    {character.gender && (
                        <div className="flex items-center justify-between px-2.5 py-1.5 rounded-md bg-muted/20 border border-border/40">
                            <span className="text-[10px] text-muted-foreground font-medium">性别</span>
                            <span className="text-xs font-semibold">
                                {character.gender === "male" ? "男" : character.gender === "female" ? "女" : "其他"}
                            </span>
                        </div>
                    )}
                    {character.ageRange && (
                        <div className="flex items-center justify-between px-2.5 py-1.5 rounded-md bg-muted/20 border border-border/40">
                            <span className="text-[10px] text-muted-foreground font-medium">年龄段</span>
                            <span className="text-xs font-semibold">
                                {(() => {
                                    switch (character.ageRange) {
                                        case 'child': return '儿童';
                                        case 'teen': return '青少年';
                                        case 'adult': return '成年';
                                        case 'elder': return '中老年';
                                        default: return character.ageRange;
                                    }
                                })()}
                            </span>
                        </div>
                    )}
                </div>

                {/* Essential Visual Details */}
                {appearance && (
                    <div className="space-y-1">
                        <div className="flex items-center gap-1.5 text-muted-foreground">
                            <Sparkles className="w-3 h-3" />
                            <span className="text-[10px] font-bold uppercase tracking-wider">
                                {currentForm?.name ? `${currentForm.name}外貌` : "外貌描写"}
                            </span>
                        </div>
                        <p className="text-xs text-foreground/80 leading-relaxed bg-muted/10 p-2 rounded-md border border-border/30">
                            {appearance}
                        </p>
                    </div>
                )}
            </div>
        );
    }

    // Full mode
    return (
        <div className="space-y-4">
            {/* Basic Specs (Full) */}
            <div className="grid grid-cols-2 gap-2">
                {character.gender && (
                    <div className="flex items-center justify-between px-2.5 py-1.5 rounded-md bg-muted/20 border border-border/40">
                        <span className="text-[10px] text-muted-foreground font-medium">性别</span>
                        <span className="text-xs font-semibold">
                            {character.gender === "male" ? "男" : character.gender === "female" ? "女" : "其他"}
                        </span>
                    </div>
                )}
                {character.ageRange && (
                    <div className="flex items-center justify-between px-2.5 py-1.5 rounded-md bg-muted/20 border border-border/40">
                        <span className="text-[10px] text-muted-foreground font-medium">年龄段</span>
                        <span className="text-xs font-semibold">
                            {(() => {
                                switch (character.ageRange) {
                                    case 'child': return '儿童';
                                    case 'teen': return '青少年';
                                    case 'adult': return '成年';
                                    case 'elder': return '中老年';
                                    default: return character.ageRange;
                                }
                            })()}
                        </span>
                    </div>
                )}
            </div>

            {/* Visual & Meta Details */}
            <div className="space-y-4">
                {/* Highlights (Compact) */}
                <div className="grid grid-cols-1 gap-3">
                    {appearance && (
                        <div className="space-y-1">
                            <div className="flex items-center gap-1.5 text-muted-foreground">
                                <Sparkles className="w-3 h-3" />
                                <span className="text-[10px] font-bold uppercase tracking-wider">
                                    {currentForm?.name ? `${currentForm.name}外貌` : "外貌描写"}
                                </span>
                            </div>
                            <p className="text-xs text-foreground/80 leading-relaxed bg-muted/10 p-2 rounded-md border border-border/30">
                                {appearance}
                            </p>
                        </div>
                    )}

                    {clothing && (
                        <div className="space-y-1">
                            <div className="flex items-center gap-1.5 text-muted-foreground">
                                <Shirt className="w-3 h-3" />
                                <span className="text-[10px] font-bold uppercase tracking-wider">
                                    {currentForm?.name ? `${currentForm.name}服装` : "常用服装"}
                                </span>
                            </div>
                            <p className="text-xs text-foreground/80 leading-relaxed bg-muted/10 p-2 rounded-md border border-border/30">
                                {clothing}
                            </p>
                        </div>
                    )}
                </div>

                {/* Secondary Grid */}
                <div className="grid grid-cols-2 gap-4">
                    {character.personality && (
                        <div className="space-y-1">
                            <div className="flex items-center gap-1.5 text-muted-foreground">
                                <User className="w-3 h-3" />
                                <span className="text-[10px] font-bold uppercase tracking-wider">性格特征</span>
                            </div>
                            <p className="text-xs text-foreground/80 leading-relaxed">{character.personality}</p>
                        </div>
                    )}
                    {colors && (
                        <div className="space-y-1">
                            <div className="flex items-center gap-1.5 text-muted-foreground">
                                <Palette className="w-3 h-3" />
                                <span className="text-[10px] font-bold uppercase tracking-wider">代表色</span>
                            </div>
                            <ColorDisplay colors={colors} />
                        </div>
                    )}
                </div>
            </div>
        </div>
    );
}
