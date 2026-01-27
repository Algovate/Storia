"use client";

import { CharacterDetailView } from "./CharacterDetailView";

import { useState } from "react";
import { Button } from "@/components/ui/Button";
import { ScrollArea } from "@/components/ui";
import type { Character, EpisodeItem, EpisodeLocation, InspectableItem } from "@/types/episode";
import { Trash2, ArrowDownToLine, ArrowUpToLine, Upload, User, Loader2 } from "lucide-react";
import Image from "next/image";
import { CharacterEditForm } from "./CharacterEditForm";
import { ImageLightbox, type LightboxImage } from "@/components/common/ImageLightbox";

interface ResourceInspectorProps {
    item: InspectableItem | null;
    seriesId?: string | null;
    episodeId?: string;
    onUse?: (item: InspectableItem) => void;
    onEdit?: (item: InspectableItem) => void;
    onDelete?: (item: InspectableItem) => void;
    onPromote?: (item: InspectableItem) => void;
    onPush?: (item: InspectableItem) => void;
    onCharacterUpdate?: (characterId: string, updates: Partial<Character>) => void;
    isPromoting?: boolean;
}

export function ResourceInspector({
    item,
    seriesId,
    episodeId,
    onUse,
    onEdit,
    onDelete,
    onPromote,
    onPush,
    onCharacterUpdate,
    isPromoting = false
}: ResourceInspectorProps) {
    const [activeTab, setActiveTab] = useState<"view" | "edit">("view");

    // Lightbox state
    const [lightboxImage, setLightboxImage] = useState<LightboxImage | null>(null);
    const [lightboxImages, setLightboxImages] = useState<LightboxImage[]>([]);
    const [lightboxIndex, setLightboxIndex] = useState(0);

    const openLightbox = (images: any[], clickedIndex: number, formName: string) => {
        const lbImages: LightboxImage[] = images.map((img, i) => ({
            src: img.imageUrl || img.thumbnailUrl || '',
            alt: formName,
            title: `${formName} - ${img.imageType || '参考图'} (${i + 1}/${images.length})`
        }));
        setLightboxImages(lbImages);
        setLightboxIndex(clickedIndex);
        setLightboxImage(lbImages[clickedIndex]);
    };

    if (!item) {
        return (
            <div className="w-[560px] border-l bg-background h-full flex flex-col items-center justify-center text-muted-foreground p-8 text-center">
                <p className="text-sm">选择项目查看详情</p>
            </div>
        );
    }

    const getImageUrl = (item: InspectableItem) => {
        if ("imageUrl" in item && item.imageUrl) return item.imageUrl;
        if (item.type === "episode-character") {
            const char = item as Character;
            const f = char.defaultForm;
            if (f) {
                return f.faceSheetImageUrl ||
                    f.threeViewImageUrl ||
                    f.actionPoseImageUrl ||
                    f.outfitDesignImageUrl ||
                    f.itemDesignImageUrl ||
                    null;
            }
        }
        return null;
    };

    const imageUrl = getImageUrl(item);
    const isSeries = item.type.startsWith("series-");
    const isCharacter = item.type.includes("character");
    const isItem = item.type.includes("item");

    const canPromote = (item.type === "episode-location" &&
        seriesId &&
        !isSeries &&
        (item as EpisodeLocation).seriesLocationId === null) ||
        (item.type === "episode-item" &&
            seriesId &&
            !isSeries) ||
        (item.type === "episode-character" &&
            seriesId &&
            !isSeries &&
            (item as Character).seriesCharacterId === null);

    const canPush =
        item &&
        seriesId &&
        !isSeries &&
        ((item.type === "episode-character" && (item as Character).seriesCharacterId !== null) ||
            item.type === "episode-item" ||
            (item.type === "episode-location" && (item as EpisodeLocation).seriesLocationId !== null));

    const charData = isCharacter ? (item as Character) : null;

    const handleCharacterChange = (updates: Partial<Character>) => {
        if (charData && onCharacterUpdate) {
            onCharacterUpdate(charData.id, updates);
        }
    };

    return (
        <div className="w-[560px] border-l bg-background h-full flex flex-col">
            {/* Header */}
            {/* Header (Non-Character Items Only) */}
            {!isCharacter && (
                <div className="p-4 border-b">
                    <div className="flex items-center gap-3">
                        <div
                            className={`w-12 h-12 rounded-lg bg-muted flex items-center justify-center overflow-hidden flex-shrink-0 ${imageUrl ? 'cursor-pointer hover:ring-2 hover:ring-primary transition-all' : ''}`}
                            onClick={() => {
                                if (imageUrl) {
                                    setLightboxImages([{ src: imageUrl, alt: item.name, title: item.name }]);
                                    setLightboxIndex(0);
                                    setLightboxImage({ src: imageUrl, alt: item.name, title: item.name });
                                }
                            }}
                        >
                            {imageUrl ? (
                                <Image
                                    src={imageUrl}
                                    alt={item.name}
                                    width={48}
                                    height={48}
                                    className="object-cover w-full h-full"
                                />
                            ) : (
                                <div className="w-full h-full flex items-center justify-center bg-secondary/50">
                                    <span className="text-[10px] text-muted-foreground">No Img</span>
                                </div>
                            )}
                        </div>
                        <div className="min-w-0">
                            <h2 className="font-medium text-base leading-tight truncate">{item.name}</h2>
                            <p className="text-xs text-muted-foreground">
                                {isItem ? "物品" : "地点"} · {isSeries ? "系列库" : "本集"}
                            </p>
                        </div>
                    </div>
                </div>
            )}



            {/* Content Area */}
            {isCharacter && !isSeries && onCharacterUpdate && activeTab === 'view' ? (
                /* Premium Character Detail View */
                <CharacterDetailView
                    character={charData!}
                    onImageClick={(images, index, title) => openLightbox(images, index, title)}
                    onEdit={() => setActiveTab('edit')}
                />
            ) : activeTab === 'edit' && isCharacter && !isSeries ? (
                /* Edit Form */
                /* Edit Form */
                <div className="flex-1 relative mt-0 min-h-0 flex flex-col">
                    <div className="absolute inset-0">
                        <ScrollArea className="h-full w-full">
                            <div className="p-4 pb-20">
                                <CharacterEditForm
                                    character={charData!}
                                    onChange={handleCharacterChange}
                                    episodeId={episodeId}
                                />
                            </div>
                        </ScrollArea>
                    </div>
                </div>
            ) : (
                /* Fallback / Generic View for Items/Locations/Series */
                <ScrollArea className="flex-1">
                    <div className="p-4 space-y-4">
                        {/* Generic Header for non-character items since CharacterDetailView handles its own header */}
                        {!isCharacter && (
                            <div className="flex items-center gap-3 pb-4 border-b">
                                <div className="w-12 h-12 rounded-lg bg-muted flex items-center justify-center overflow-hidden flex-shrink-0">
                                    {imageUrl ? (
                                        <Image src={imageUrl} alt={item.name} width={48} height={48} className="object-cover w-full h-full" />
                                    ) : (
                                        <div className="w-full h-full bg-secondary/50" />
                                    )}
                                </div>
                                <div>
                                    <h2 className="font-medium text-base leading-tight">{item.name}</h2>
                                    <p className="text-xs text-muted-foreground">{isItem ? "物品" : "地点"} · {isSeries ? "系列库" : "本集"}</p>
                                </div>
                            </div>
                        )}

                        <div>
                            <h4 className="text-[10px] font-medium text-muted-foreground uppercase tracking-wider mb-2">简介</h4>
                            <p className="text-sm leading-relaxed text-foreground/80">
                                {item.description || "暂无描述"}
                            </p>
                        </div>

                        {isItem && (item as EpisodeItem).category && (
                            <div>
                                <h4 className="text-[10px] font-medium text-muted-foreground uppercase tracking-wider mb-2">分类</h4>
                                <p className="text-sm">{(item as EpisodeItem).category}</p>
                            </div>
                        )}

                        {/* Show generic detail view for Series Character (read-only) used to have its own block, now fallback here for simplicity or add specific logic */}
                        {isCharacter && isSeries && (
                            <div className="text-sm text-muted-foreground italic">
                                系列角色详情可预览...
                            </div>
                        )}
                    </div>
                </ScrollArea>
            )}

            {/* Actions Footer */}
            <div className="p-3 border-t bg-background/50 backdrop-blur-sm absolute bottom-0 left-0 right-0 z-10 flex items-center justify-between">
                <div className="flex items-center gap-2">
                    {/* View/Edit Toggle for Characters */}
                    {isCharacter && !isSeries && onCharacterUpdate && (
                        <div className="flex bg-muted/50 rounded-lg p-0.5">
                            <Button
                                variant={activeTab === 'view' ? 'secondary' : 'ghost'}
                                size="sm"
                                onClick={() => setActiveTab('view')}
                                className="h-7 text-xs px-3 shadow-none bg-transparent hover:bg-background/80 data-[state=active]:bg-background data-[state=active]:shadow-sm"
                                data-state={activeTab === 'view' ? 'active' : 'inactive'}
                            >
                                预览
                            </Button>
                            <Button
                                variant={activeTab === 'edit' ? 'secondary' : 'ghost'}
                                size="sm"
                                onClick={() => setActiveTab('edit')}
                                className="h-7 text-xs px-3 shadow-none bg-transparent hover:bg-background/80 data-[state=active]:bg-background data-[state=active]:shadow-sm"
                                data-state={activeTab === 'edit' ? 'active' : 'inactive'}
                            >
                                编辑
                            </Button>
                        </div>
                    )}

                    {isSeries && onUse && (
                        <Button variant="default" size="sm" onClick={() => onUse(item)} className="text-xs h-8">
                            引入本集
                        </Button>
                    )}

                    {!isCharacter && !isSeries && onEdit && (
                        <Button variant="outline" size="sm" onClick={() => onEdit(item)} className="text-xs h-8">
                            编辑
                        </Button>
                    )}
                </div>

                <div className="flex items-center gap-1">
                    {canPromote && onPromote && (
                        <Button variant="ghost" size="icon" onClick={() => onPromote(item)} disabled={isPromoting} title="提升到系列">
                            {isPromoting ? <Loader2 className="w-4 h-4 animate-spin" /> : <ArrowUpToLine className="w-4 h-4" />}
                        </Button>
                    )}

                    {canPush && onPush && (
                        <Button variant="ghost" size="icon" onClick={() => onPush(item)} title="更新到系列">
                            <Upload className="w-4 h-4" />
                        </Button>
                    )}

                    {onDelete && (
                        <Button variant="ghost" size="icon" onClick={() => onDelete(item)} className="text-muted-foreground hover:text-destructive transition-colors" title="删除">
                            <Trash2 className="w-4 h-4" />
                        </Button>
                    )}
                </div>
            </div>

            {/* Image Lightbox */}
            <ImageLightbox
                image={lightboxImage}
                onClose={() => setLightboxImage(null)}
                images={lightboxImages}
                currentIndex={lightboxIndex}
                onNavigate={(index) => {
                    setLightboxIndex(index);
                    setLightboxImage(lightboxImages[index]);
                }}
            />
        </div>
    );
}
