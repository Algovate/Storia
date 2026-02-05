import React from "react";
import Image from "next/image";
import { ImageIcon } from "lucide-react";
import type { Character, CharacterForm, SeriesCharacter } from "@/types/episode";

interface ReferenceImageDisplay {
    id: string;
    imageUrl: string;
    thumbnailUrl: string | null;
    imageType: string;
    createdAt?: Date;
}

interface BaseCharacterImageGalleryProps {
    character: Character | SeriesCharacter;
    forms?: CharacterForm[];
    selectedFormId?: string | null;
    onFormSelect?: (formId: string) => void;
    onImageClick?: (images: ReferenceImageDisplay[], index: number, title: string) => void;
}

/**
 * Shared character image gallery component
 * Supports multi-form characters and various image types
 * Used by both Episode-level and Series-level character detail views
 */
export function BaseCharacterImageGallery({
    character,
    forms,
    selectedFormId,
    onFormSelect,
    onImageClick
}: BaseCharacterImageGalleryProps) {
    // Determine the current form to display
    const currentForm = forms?.find(f => f.id === selectedFormId);

    // Collect reference images based on current form OR fallback to character main image
    const referenceImages: ReferenceImageDisplay[] = [];

    if (currentForm) {
        if (currentForm.faceSheetImageUrl) {
            referenceImages.push({
                id: "sheet",
                imageUrl: currentForm.faceSheetImageUrl,
                imageType: "sheet",
                thumbnailUrl: null,
                createdAt: currentForm.updatedAt
            });
        }
        if (currentForm.threeViewImageUrl) {
            referenceImages.push({
                id: "three_view",
                imageUrl: currentForm.threeViewImageUrl,
                imageType: "three_view",
                thumbnailUrl: null,
                createdAt: currentForm.updatedAt
            });
        }
        if (currentForm.itemDesignImageUrl) {
            referenceImages.push({
                id: "item_design",
                imageUrl: currentForm.itemDesignImageUrl,
                imageType: "item_design",
                thumbnailUrl: null,
                createdAt: currentForm.updatedAt
            });
        }
        if (currentForm.actionPoseImageUrl) {
            referenceImages.push({
                id: "action_pose",
                imageUrl: currentForm.actionPoseImageUrl,
                imageType: "action_pose",
                thumbnailUrl: null,
                createdAt: currentForm.updatedAt
            });
        }
        if (currentForm.outfitDesignImageUrl) {
            referenceImages.push({
                id: "outfit_design",
                imageUrl: currentForm.outfitDesignImageUrl,
                imageType: "outfit_design",
                thumbnailUrl: null,
                createdAt: currentForm.updatedAt
            });
        }
    }

    if (referenceImages.length === 0 && !currentForm) {
        // Fallback for SeriesCharacter or Character without forms
        const char = character as SeriesCharacter;
        if ('imageUrl' in char && char.imageUrl) {
            referenceImages.push({
                id: "main",
                imageUrl: char.imageUrl,
                imageType: "main",
                thumbnailUrl: 'thumbnailUrl' in char ? (char.thumbnailUrl || null) : null
            });
        }
    }

    const hasMultipleForms = forms && forms.length > 1;

    const getTypeLabel = (type: string) => {
        switch (type) {
            case "three_view": return "三视图";
            case "sheet": return "特写";
            case "item_design": return "物品";
            case "action_pose": return "动作";
            case "outfit_design": return "服饰";
            case "main": return "主图";
            default: return type;
        }
    };

    return (
        <div className="space-y-2.5">
            {/* Form Switcher (if multiple forms) */}
            {hasMultipleForms && onFormSelect && (
                <div className="flex gap-2 overflow-x-auto pb-2 scrollbar-none">
                    {forms.sort((a, b) => a.order - b.order).map(form => (
                        <button
                            key={form.id}
                            onClick={() => onFormSelect(form.id)}
                            className={`
                                px-3 py-1 rounded-full text-[10px] font-medium transition-all whitespace-nowrap border
                                ${selectedFormId === form.id
                                    ? "bg-primary text-primary-foreground border-primary"
                                    : "bg-muted/50 text-muted-foreground border-transparent hover:bg-muted hover:text-foreground"}
                            `}
                        >
                            {form.name}
                        </button>
                    ))}
                </div>
            )}

            {/* Reference Gallery */}
            {referenceImages.length > 0 ? (
                <div className="space-y-2.5">
                    <div className="flex items-center justify-between">
                        <div className="flex items-center gap-1.5 text-muted-foreground">
                            <ImageIcon className="w-3.5 h-3.5" />
                            <h3 className="text-[10px] font-bold uppercase tracking-wider">
                                {currentForm?.name ? `${currentForm.name}参考` : "形象参考"}
                            </h3>
                        </div>
                        <span className="text-[9px] text-muted-foreground/60">
                            {referenceImages.length} 张
                        </span>
                    </div>

                    <div className="grid grid-cols-2 lg:grid-cols-3 gap-2">
                        {referenceImages.map((img, idx) => (
                            <button
                                key={img.id}
                                onClick={() => onImageClick?.(referenceImages, idx, character.name)}
                                className="relative aspect-[3/4] rounded-md overflow-hidden bg-muted/30 group hover:ring-2 hover:ring-primary/50 transition-all"
                            >
                                <Image
                                    src={img.imageUrl || img.thumbnailUrl || ''}
                                    alt={img.imageType || "Ref"}
                                    fill
                                    className="object-cover"
                                />
                                <div className="absolute inset-x-0 bottom-0 bg-black/60 py-0.5">
                                    <span className="text-[8px] text-white/90 block text-center truncate px-1">
                                        {getTypeLabel(img.imageType)}
                                    </span>
                                </div>
                            </button>
                        ))}
                    </div>
                </div>
            ) : (
                // Empty State
                <div className="py-8 text-center bg-muted/20 rounded-lg border border-dashed border-border/50">
                    <ImageIcon className="w-8 h-8 mx-auto text-muted-foreground/30 mb-2" />
                    <p className="text-[10px] text-muted-foreground">
                        {currentForm?.name ? `${currentForm.name}暂无参考图` : "暂无形象参考图"}
                    </p>
                </div>
            )}
        </div>
    );
}
