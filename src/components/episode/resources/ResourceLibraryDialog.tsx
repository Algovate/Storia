
"use client";

import { useState, useEffect, useRef } from "react";
import { Dialog } from "@/components/ui/Dialog";
import { LocationLibrary } from "./LocationLibrary";
import { SeriesLocationLibrary } from "./SeriesLocationLibrary";
import { ItemLibrary } from "./ItemLibrary";
import { SeriesItemLibrary } from "./SeriesItemLibrary";
import { SeriesCharacterLibrary } from "./SeriesCharacterLibrary";
import { EditResourceDialog } from "./EditResourceDialog";
import type { EpisodeLocation, SeriesLocation, EpisodeItem, SeriesItem, SeriesCharacter, Character, InspectableItem } from "@/types/episode";
import { CharacterGrid } from "../CharacterGrid";
import type { useCharacters } from "@/hooks/useCharacters";
import { useSeriesLocations } from "@/hooks/useSeriesLocations";
import { useSeriesItems } from "@/hooks/useSeriesItems";
import { useSeriesCharacters } from "@/hooks/useSeriesCharacters";
import { useToast } from "@/components/ui";
import { ResourceSidebar, ResourceCategory } from "./ResourceSidebar";
import { ConfirmDialog } from "@/components/ui/ConfirmDialog";
import { ResourceInspector } from "./ResourceInspector";
import { ImageLightbox, LightboxImage } from "@/components/common/ImageLightbox";
import { DryRunDialog, type DryRunResult } from "@/components/common/DryRunDialog";
import { useResourceOperations } from "./hooks/useResourceOperations";

interface ResourceLibraryDialogProps {
    isOpen: boolean;
    onOpenChange: (open: boolean) => void;
    episodeId: string;
    seriesId: string | null;
    characters: ReturnType<typeof useCharacters>;
    items: EpisodeItem[];
    locations: EpisodeLocation[];
    onAddLocation: (name: string, description: string, imageUrl?: string, seriesLocationId?: string, imageFile?: File) => Promise<EpisodeLocation>;
    onAddItem: (name: string, description?: string, category?: string, imageUrl?: string, imageFile?: File) => Promise<EpisodeItem | void>;
    onUpdateLocation: (id: string, updates: Partial<EpisodeLocation>) => Promise<EpisodeLocation>;
    onUpdateItem: (id: string, updates: Partial<EpisodeItem>) => Promise<EpisodeItem | void>;
    onRefreshLocations?: () => void;
    onRefreshItems?: () => void;
    onDeleteLocation: (locationId: string) => Promise<void>;
    onDeleteItem: (itemId: string) => Promise<void>;
    highlightId?: string | null;
    highlightCharacterId?: string | null;
    highlightItemId?: string | null;
}

export function ResourceLibraryDialog({
    isOpen,
    onOpenChange,
    episodeId,
    seriesId,
    characters,
    items,
    locations,
    onAddLocation,
    onAddItem,
    onUpdateLocation,
    onUpdateItem,
    onRefreshLocations,
    onRefreshItems,
    onDeleteLocation,
    onDeleteItem,
    highlightId,
    highlightCharacterId,
    highlightItemId
}: ResourceLibraryDialogProps) {
    const { seriesLocations, isLoading: isSeriesLoading, refresh: refreshSeries } = useSeriesLocations({ seriesId: seriesId || "" });
    const { seriesItems, isLoading: isSeriesItemsLoading, refresh: refreshSeriesItems } = useSeriesItems({ seriesId: seriesId || "" });
    const { seriesCharacters, isLoading: isSeriesCharactersLoading, refresh: refreshSeriesCharacters } = useSeriesCharacters({ seriesId: seriesId || "" });
    const toast = useToast();

    // State
    const [selectedCategory, setSelectedCategory] = useState<ResourceCategory>(seriesId ? "series-locations" : "episode-locations");
    const [selectedItem, setSelectedItem] = useState<InspectableItem | null>(null);

    // Track if we have already applied the current highlight to avoid overwriting manual navigation
    // when background data refreshes
    const lastAppliedHighlightRef = useRef<string | null>(null);

    // Auto-select item when highlightId changes
    useEffect(() => {
        // Helper to check if we should apply this highlight
        const shouldApply = (id: string | null | undefined) => {
            if (!id) return false;
            // Apply if it's a new highlight we haven't handled yet
            // OR if we haven't successfully selected anything yet (initial load race condition)
            return id !== lastAppliedHighlightRef.current || !selectedItem;
        };

        if (highlightId && shouldApply(highlightId)) {
            const loc = locations.find(l => l.id === highlightId);
            if (loc) {
                setSelectedCategory("episode-locations");
                setSelectedItem({ ...loc, type: "episode-location" });
                lastAppliedHighlightRef.current = highlightId;
            }
        } else if (highlightCharacterId && shouldApply(highlightCharacterId)) {
            const char = characters.characters.find(c => c.id === highlightCharacterId);
            if (char) {
                setSelectedCategory("episode-characters");
                setSelectedItem({ ...char, type: "episode-character" });
                lastAppliedHighlightRef.current = highlightCharacterId;
            }
        } else if (highlightItemId && shouldApply(highlightItemId)) {
            const item = items.find(i => i.id === highlightItemId);
            if (item) {
                setSelectedCategory("episode-items");
                setSelectedItem({ ...item, type: "episode-item" });
                lastAppliedHighlightRef.current = highlightItemId;
            }
        }
    }, [highlightId, highlightCharacterId, highlightItemId, locations, characters.characters, items, selectedItem]);

    // Sync selectedItem with fresh data when lists update (e.g. after generation)
    useEffect(() => {
        if (!selectedItem) return;

        if (selectedItem.type === "episode-character") {
            const fresh = characters.characters.find(c => c.id === selectedItem.id);
            if (fresh) {
                const freshWithState = { ...fresh, type: "episode-character" };
                if (JSON.stringify(freshWithState) !== JSON.stringify(selectedItem)) {
                    setSelectedItem(freshWithState as InspectableItem);
                }
            }
        } else if (selectedItem.type === "episode-item") {
            const fresh = items.find(i => i.id === selectedItem.id);
            if (fresh) {
                const freshWithState = { ...fresh, type: "episode-item" };
                if (JSON.stringify(freshWithState) !== JSON.stringify(selectedItem)) {
                    setSelectedItem(freshWithState as InspectableItem);
                }
            }
        } else if (selectedItem.type === "episode-location") {
            const fresh = locations.find(l => l.id === selectedItem.id);
            if (fresh) {
                const freshWithState = { ...fresh, type: "episode-location" };
                if (JSON.stringify(freshWithState) !== JSON.stringify(selectedItem)) {
                    setSelectedItem(freshWithState as InspectableItem);
                }
            }
        }
    }, [characters.characters, items, locations, selectedItem]);


    const [editingResource, setEditingResource] = useState<InspectableItem | null>(null);

    // Lightbox State
    const [lightboxImage, setLightboxImage] = useState<LightboxImage | null>(null);

    // Dry Run State
    const [isDryRunOpen, setIsDryRunOpen] = useState(false);
    const [isDryRunLoading, setIsDryRunLoading] = useState(false);
    const [dryRunData, setDryRunData] = useState<DryRunResult | null>(null);
    const [dryRunCharacterId, setDryRunCharacterId] = useState<string | null>(null);

    const handleResourceImageClick = (item: { name: string, imageUrl?: string | null }) => {
        if (item.imageUrl) {
            setLightboxImage({
                src: item.imageUrl,
                alt: item.name,
                title: item.name
            });
        }
    };

    const handleCharacterDryRun = async (characterId: string, appearanceData?: { appearance?: string; clothing?: string; colors?: string; characterName?: string; improvementNote?: string }) => {
        const character = characters.characters.find(c => c.id === characterId);
        if (!character) {
            toast.error("角色不存在");
            return;
        }

        setIsDryRunOpen(true);
        setIsDryRunLoading(true);
        setDryRunCharacterId(characterId);
        setDryRunData(null);

        try {
            const requestBody: { appearance?: string; clothing?: string; colors?: string; characterName?: string; improvementNote?: string; dryRun?: boolean } = {
                dryRun: true,
            };

            if (appearanceData) {
                if (appearanceData.appearance !== undefined) requestBody.appearance = appearanceData.appearance;
                if (appearanceData.clothing !== undefined) requestBody.clothing = appearanceData.clothing;
                if (appearanceData.colors !== undefined) requestBody.colors = appearanceData.colors;
                if (appearanceData.characterName !== undefined) requestBody.characterName = appearanceData.characterName;
                if (appearanceData.improvementNote !== undefined) requestBody.improvementNote = appearanceData.improvementNote;
            } else {
                requestBody.appearance = character.appearance;
                requestBody.clothing = character.clothing;
                requestBody.colors = character.colors;
                requestBody.characterName = character.name;
            }

            const res = await fetch(`/api/episodes/${episodeId}/characters/${characterId}/reference`, {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify(requestBody),
            });

            if (!res.ok) {
                const data = await res.json();
                throw new Error(data.error || "预览失败");
            }

            const data = await res.json();
            setDryRunData(data);
        } catch (error) {
            console.error("Dry run error:", error);
            setDryRunData({ error: (error as Error).message });
            toast.error("预览失败：" + (error as Error).message);
        } finally {
            setIsDryRunLoading(false);
        }
    };

    const handleCharacterRealRun = async (dryRunDataResult: DryRunResult) => {
        if (!dryRunCharacterId) return;

        setIsDryRunOpen(false);
        await characters.handleGenerateReference(dryRunCharacterId);
        setDryRunCharacterId(null);
    };

    const handleCharacterImageClick = (charId: string) => {
        const char = characters.characters.find(c => c.id === charId);
        if (!char) return;

        const f = char.defaultForm;
        if (!f) return;

        // Validation: Check if any image exists
        const displayImageUrl = f.faceSheetImageUrl ||
            f.threeViewImageUrl ||
            f.actionPoseImageUrl ||
            f.outfitDesignImageUrl ||
            f.itemDesignImageUrl;

        const displayImage = displayImageUrl ? { imageUrl: displayImageUrl } : undefined;

        if (displayImage?.imageUrl) {
            setLightboxImage({
                src: displayImage.imageUrl,
                alt: char.name,
                title: char.name
            });
        }
    };

    const handleEdit = (item: InspectableItem) => {
        setEditingResource(item);
    };

    // Callback Wrappers for updates to return Promise<any> as expected by Inspector
    const handleLocationUpdateWrapper = async (id: string, updates: Partial<EpisodeLocation>) => {
        return onUpdateLocation(id, updates);
    };

    const handleItemUpdateWrapper = async (id: string, updates: Partial<EpisodeItem>) => {
        return onUpdateItem(id, updates);
    };


    const {
        isPromoting,
        confirmation,
        setConfirmation,
        handleUseItem,
        handleUseSeriesLocation,
        handleUseSeriesItem,
        handleUseSeriesCharacter,
        handleDeleteResource,
        handlePromoteEpisodeLocation,
        handlePromoteEpisodeItem,
        handlePromoteEpisodeCharacter,
        handlePushEpisodeLocation,
        handlePushEpisodeItem,
        handlePushEpisodeCharacter
    } = useResourceOperations({
        episodeId,
        seriesId,
        characters,
        onAddLocation,
        onAddItem,
        onUpdateLocation,
        onUpdateItem,
        onDeleteLocation,
        onDeleteItem,
        refreshSeries,
        refreshSeriesItems,
        refreshSeriesCharacters,
        onSelectionChange: setSelectedItem,
        selectedItem
    });

    // Prepare content for each view
    // We wrap item selection logic here to adapt the specific component callbacks to our generic inspector
    const renderContent = () => {
        switch (selectedCategory) {
            case "series-locations":
                return (
                    <SeriesLocationLibrary
                        seriesLocations={seriesLocations}
                        episodeLocations={locations}
                        onUseLocation={handleUseSeriesLocation}
                        isLoading={isSeriesLoading}
                        // In a real refactor we would pass onSelect here. 
                        // For now we might need to click the card vs the action button.
                        // Assuming we'll click the card body for selection.
                        onSelect={(loc) => setSelectedItem({ ...loc, type: "series-location" })}
                        selectedId={selectedItem?.id}
                    />
                );
            case "episode-locations":
                return (
                    <LocationLibrary
                        locations={locations}
                        onAddLocation={onAddLocation}
                        onUpdateLocation={onUpdateLocation}
                        onRefresh={onRefreshLocations}
                        onSelect={(loc) => setSelectedItem({ ...loc, type: "episode-location" })}
                        selectedId={selectedItem?.id}
                        episodeId={episodeId}
                        onImageClick={handleResourceImageClick}
                    // Removing onEditLocation to disable modal popup, rely on inspector inline edit.
                    // onEditLocation={(loc) => handleEdit({ ...loc, type: "episode-location" })} 
                    />
                );
            case "series-characters":
                return (
                    <SeriesCharacterLibrary
                        seriesCharacters={seriesCharacters}
                        episodeCharacters={characters.characters}
                        onUseCharacter={handleUseSeriesCharacter}
                        isLoading={isSeriesCharactersLoading}
                        onSelect={(char) => setSelectedItem({ ...char, type: "series-character" })}
                        selectedId={selectedItem?.id}
                    />
                );
            case "episode-characters":
                // We need to verify if CharacterGrid supports onSelect or refactor it
                // For now, let's wrap it lightly
                return (
                    <div className="p-6 h-full overflow-y-auto">
                        <CharacterGrid
                            characters={characters.characters}
                            generatingId={characters.generatingRef}
                            onGenerate={(id) => characters.handleGenerateReference(id)}
                            onConfirm={characters.handleConfirmReference}
                            onSelect={(char) => setSelectedItem({ ...char, type: "episode-character" })}
                            selectedId={selectedItem?.id}
                        />
                    </div>
                );
            case "series-items":
                return (
                    <SeriesItemLibrary
                        seriesItems={seriesItems}
                        episodeItems={items}
                        onUseItem={handleUseSeriesItem}
                        isLoading={isSeriesItemsLoading}
                        onSelect={(item) => setSelectedItem({ ...item, type: "series-item" })}
                        selectedId={selectedItem?.id}
                    />
                );
            case "episode-items":
                return (
                    <ItemLibrary
                        items={items}
                        onAddItem={onAddItem}
                        onUpdateItem={onUpdateItem}
                        onRefresh={onRefreshItems}
                        onSelect={(item) => setSelectedItem({ ...item, type: "episode-item" })}
                        selectedId={selectedItem?.id}
                        episodeId={episodeId}
                        onImageClick={handleResourceImageClick}
                    />
                );
            default:
                return null;
        }
    };

    return (

        <Dialog
            open={isOpen}
            onOpenChange={onOpenChange}
            className="max-w-7xl w-[95vw] h-[90vh] flex flex-row p-0 gap-0 overflow-hidden border-none sm:rounded-xl"
        >
            {/* 1. Navigation Sidebar */}
            <ResourceSidebar
                selectedCategory={selectedCategory}
                onSelectCategory={(cat) => {
                    setSelectedCategory(cat);
                    setSelectedItem(null); // Clear selection on category switch
                }}
                seriesId={seriesId}
            />

            {/* 2. Main Content Area */}
            <div className="flex-1 flex flex-col min-w-0 max-w-lg bg-background/50 relative">
                {/* Optional Breadcrumb/Header here if needed */}
                <div className="flex-1 overflow-hidden relative">
                    {renderContent()}
                </div>
            </div>

            {/* 3. Inspector Panel */}
            <ResourceInspector
                item={selectedItem}
                seriesId={seriesId}
                episodeId={episodeId}
                onUse={handleUseItem}
                // onEdit removed for Episode resources to enforce inline editing
                onEdit={selectedItem?.type.startsWith("series-") ? handleEdit : undefined}
                onDelete={handleDeleteResource}
                onCharacterUpdate={(charId, updates) => characters.handleCharacterUpdate(charId, updates)}
                onLocationUpdate={handleLocationUpdateWrapper}
                onItemUpdate={handleItemUpdateWrapper}
                onPromote={(item) => {
                    if (item.type === "episode-location") {
                        handlePromoteEpisodeLocation(item);
                    } else if (item.type === "episode-item") {
                        handlePromoteEpisodeItem(item);
                    } else if (item.type === "episode-character") {
                        handlePromoteEpisodeCharacter(item);
                    }
                }}
                onPush={(item) => {
                    if (item.type === "episode-character") {
                        handlePushEpisodeCharacter(item);
                    } else if (item.type === "episode-item") {
                        handlePushEpisodeItem(item);
                    } else if (item.type === "episode-location") {
                        handlePushEpisodeLocation(item);
                    }
                }}

                isPromoting={isPromoting}
            />

            {/* Edit Resource Dialog - Kept strictly for Series resources (if editable) or as fallback */}
            <EditResourceDialog
                isOpen={!!editingResource}
                onClose={() => setEditingResource(null)}
                editingResource={editingResource}
                episodeId={episodeId}
                seriesId={seriesId}
                onUpdateLocation={onUpdateLocation}
                onUpdateItem={onUpdateItem}
                characters={characters}
                onResourceUpdated={(updatedItem) => {
                    if (selectedItem?.id === updatedItem.id) {
                        setSelectedItem((prev) => prev ? { ...prev, ...updatedItem } as InspectableItem : null);
                    }
                }}
            />

            {confirmation && (
                <ConfirmDialog
                    open={!!confirmation}
                    onClose={() => !isPromoting && setConfirmation(null)}
                    onConfirm={async () => {
                        await confirmation.action();
                        setConfirmation(null);
                    }}
                    title={confirmation.title}
                    message={confirmation.message}
                    isLoading={isPromoting}
                />
            )}

            {/* Image Lightbox */}
            <ImageLightbox
                image={lightboxImage}
                onClose={() => setLightboxImage(null)}
            />

            {/* Dry Run Dialog */}
            <DryRunDialog
                open={isDryRunOpen}
                onOpenChange={setIsDryRunOpen}
                data={dryRunData}
                isLoading={isDryRunLoading}
                onRun={handleCharacterRealRun}
            />
        </Dialog>
    );

}
