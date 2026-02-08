
"use client";

import { CharacterDetailView } from "./CharacterDetailView";
import { LocationDetailView } from "./LocationDetailView";
import { ItemDetailView } from "./ItemDetailView";
import { LocationEditForm } from "./LocationEditForm";
import { ItemEditForm } from "./ItemEditForm";

import { useState } from "react";
import { Button } from "@/components/ui/Button";
import { ScrollArea } from "@/components/ui";
import type { Character, EpisodeItem, EpisodeLocation, InspectableItem, SeriesItem, SeriesLocation } from "@/types/episode";
import { Trash2, ArrowDownToLine, ArrowUpToLine, Upload, User, Loader2 } from "lucide-react";
import Image from "next/image";
import { CharacterEditForm } from "./CharacterEditForm";
import { ImageLightbox, type LightboxImage } from "@/components/common/ImageLightbox";

interface ResourceInspectorProps {
    item: InspectableItem | null;
    seriesId?: string | null;
    episodeId?: string;
    onUse?: (item: InspectableItem) => void;
    // onEdit is deprecated for episode resources in favor of inline editing, keep for series if needed
    onEdit?: (item: InspectableItem) => void;
    onDelete?: (item: InspectableItem) => void;
    onPromote?: (item: InspectableItem) => void;
    onPush?: (item: InspectableItem) => void;
    onCharacterUpdate?: (characterId: string, updates: Partial<Character>) => Promise<any>;
    onLocationUpdate?: (locationId: string, updates: Partial<EpisodeLocation>) => Promise<any>;
    onItemUpdate?: (itemId: string, updates: Partial<EpisodeItem>) => Promise<any>;
    onSyncFromSeries?: (item: InspectableItem) => void;
    isPromoting?: boolean;
    ttsModel?: string; // Optional: Episode-level TTS model for voice preview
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
    onSyncFromSeries,
    onCharacterUpdate,
    onLocationUpdate,
    onItemUpdate,
    isPromoting = false,
    ttsModel
}: ResourceInspectorProps) {
    const [activeTab, setActiveTab] = useState<"view" | "edit">("view");

    // Lightbox state
    const [lightboxImage, setLightboxImage] = useState<LightboxImage | null>(null);
    const [lightboxImages, setLightboxImages] = useState<LightboxImage[]>([]);
    const [lightboxIndex, setLightboxIndex] = useState(0);

    const [currentItemId, setCurrentItemId] = useState<string | null>(null);
    const itemId = item?.id ?? null;
    if (itemId !== currentItemId) {
        setCurrentItemId(itemId);
        setActiveTab("view");
    }

    const openLightbox = (images: any[], clickedIndex: number, contextName: string) => {
        const lbImages: LightboxImage[] = images.map((img, i) => ({
            src: img.imageUrl || img.thumbnailUrl || img.src || '',
            alt: contextName,
            title: `${contextName} (${i + 1}/${images.length})`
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

    const isSeries = item.type.startsWith("series-");
    const isCharacter = item.type.includes("character");
    const isItem = item.type.includes("item");
    const isLocation = item.type.includes("location");

    // Permissions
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

            {/* Content Area - Conditional Rendering */}

            {/* 1. Character View/Edit */}
            {isCharacter ? (
                activeTab === 'edit' && !isSeries && onCharacterUpdate ? (
                    <CharacterEditForm
                        character={charData!}
                        onUpdate={onCharacterUpdate}
                        episodeId={episodeId}
                        ttsModel={ttsModel}
                    />
                ) : (
                    /* Detail View (Both Series and Episode) */
                    <CharacterDetailView
                        character={item as Character | any} // Cast for SeriesCharacter compat
                        onImageClick={(images, index, title) => openLightbox(images, index, title)}
                        onEdit={(!isSeries && onCharacterUpdate) ? () => setActiveTab('edit') : undefined}
                    />
                )
            ) : isLocation ? (
                /* 2. Location View/Edit */
                activeTab === 'edit' && !isSeries && onLocationUpdate ? (
                    <LocationEditForm
                        location={item as EpisodeLocation}
                        onUpdate={onLocationUpdate}
                        episodeId={episodeId}
                    />
                ) : (
                    <LocationDetailView
                        location={item as EpisodeLocation | SeriesLocation}
                        onImageClick={(url, title) => openLightbox([{ src: url }], 0, title)}
                        onEdit={(!isSeries && onLocationUpdate) ? () => setActiveTab('edit') : undefined}
                    />
                )
            ) : isItem ? (
                /* 3. Item View/Edit */
                activeTab === 'edit' && !isSeries && onItemUpdate ? (
                    <ItemEditForm
                        item={item as EpisodeItem}
                        onUpdate={onItemUpdate}
                        episodeId={episodeId}
                    />
                ) : (
                    <ItemDetailView
                        item={item as EpisodeItem | SeriesItem}
                        onImageClick={(url, title) => openLightbox([{ src: url }], 0, title)}
                        onEdit={(!isSeries && onItemUpdate) ? () => setActiveTab('edit') : undefined}
                    />
                )
            ) : (
                /* 4. Fallback */
                <ScrollArea className="flex-1">
                    <div className="p-4 space-y-4">
                        <div className="flex items-center gap-3 pb-4 border-b">
                            <div className="w-12 h-12 rounded-lg bg-muted flex items-center justify-center overflow-hidden flex-shrink-0">
                                <div className="w-full h-full bg-secondary/50" />
                            </div>
                            <div>
                                <h2 className="font-medium text-base leading-tight">{item.name}</h2>
                                <p className="text-xs text-muted-foreground">{isSeries ? "系列库" : "本集"}资源</p>
                            </div>
                        </div>
                        <div className="text-sm text-muted-foreground italic">
                            暂不支持预览此类型详情...
                        </div>
                    </div>
                </ScrollArea>
            )}

            {/* Actions Footer */}
            <div className="p-3 border-t bg-background/50 backdrop-blur-sm absolute bottom-0 left-0 right-0 z-10 flex items-center justify-between">
                <div className="flex items-center gap-2">
                    {/* View/Edit Toggle Button Group (Only for Episode resources) */}
                    {!isSeries && (
                        (isCharacter && onCharacterUpdate) ||
                        (isLocation && onLocationUpdate) ||
                        (isItem && onItemUpdate)
                    ) && (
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

                    {/* Sync from Series button - only for episode characters linked to series */}
                    {!isSeries && isCharacter && onSyncFromSeries && (item as Character).seriesCharacterId && (
                        <Button variant="ghost" size="icon" onClick={() => onSyncFromSeries(item)} title="更新到本集">
                            <ArrowDownToLine className="w-4 h-4" />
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
