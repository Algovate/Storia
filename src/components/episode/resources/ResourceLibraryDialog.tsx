"use client";

import { useState } from "react";
import { Dialog, DialogContent } from "@/components/ui/Dialog";
import { LocationLibrary } from "./LocationLibrary";
import { SeriesLocationLibrary } from "./SeriesLocationLibrary";
import type { EpisodeLocation, SeriesLocation } from "@prisma/client";
import { CharacterGrid } from "../CharacterGrid";
import type { useCharacters } from "@/hooks/useCharacters";
import { useSeriesLocations } from "@/hooks/useSeriesLocations";
import { useToast } from "@/components/ui";
import { ResourceSidebar, ResourceCategory } from "./ResourceSidebar";
import { ResourceInspector, InspectableItem } from "./ResourceInspector";

interface ResourceLibraryDialogProps {
    isOpen: boolean;
    onOpenChange: (open: boolean) => void;
    episodeId: string;
    seriesId: string | null;
    locations: EpisodeLocation[];
    characters: ReturnType<typeof useCharacters>;
    onAddLocation: (name: string, description: string) => Promise<void>;
    onUpdateLocation: (id: string, updates: Partial<EpisodeLocation>) => Promise<void>;
    title?: string;
}

export function ResourceLibraryDialog({
    isOpen,
    onOpenChange,
    locations,
    characters,
    seriesId,
    onAddLocation,
    onUpdateLocation,
    title = "资源库"
}: ResourceLibraryDialogProps) {
    const { seriesLocations, isLoading: isSeriesLoading, refresh: refreshSeries } = useSeriesLocations({ seriesId });
    const toast = useToast();

    // State
    const [selectedCategory, setSelectedCategory] = useState<ResourceCategory>("series-locations");
    const [selectedItem, setSelectedItem] = useState<InspectableItem | null>(null);

    const handleUseSeriesLocation = async (seriesLoc: SeriesLocation) => {
        try {
            await onAddLocation(seriesLoc.name, seriesLoc.description || "");
            toast.success(`已引入地点「${seriesLoc.name}」`);
            // Switch to local view to show it? Or just stay.
        } catch (error) {
            // Error managed by onAddLocation
        }
    };

    const handleUseItem = (item: InspectableItem) => {
        if (item.type === "series-location") {
            handleUseSeriesLocation(item as SeriesLocation);
        }
        // Future: Handle Series Character -> Episode Character promotion here
    };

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
                        onSelect={(loc) => setSelectedItem({ ...loc, type: "episode-location" })}
                        selectedId={selectedItem?.id}
                    />
                );
            case "series-characters":
                // Placeholder for Series Characters if we had a dedicated component
                return (
                    <div className="p-8 text-center text-muted-foreground">
                        <p>系列角色库功能开发中...</p>
                        <p className="text-xs mt-2">（此处将展示可复用的系列角色母模）</p>
                    </div>
                );
            case "episode-characters":
                // We need to verify if CharacterGrid supports onSelect or refactor it
                // For now, let's wrap it lightly
                <div className="p-6 h-full overflow-y-auto">
                    <CharacterGrid
                        characters={characters.characters}
                        generatingId={characters.generatingRef}
                        isBatchGenerating={characters.isBatchGenerating}
                        onGenerate={characters.handleGenerateReference}
                        onConfirm={characters.handleConfirmReference}
                        onBatchGenerate={characters.handleBatchGenerate}
                        onBatchConfirm={characters.handleBatchConfirm}
                        onCharacterUpdate={characters.handleCharacterUpdate}
                        onRevertToConfirmed={characters.handleRevertToConfirmed}
                        onAddCharacter={() => characters.handleAddCharacter()}
                        onSelect={(char) => setSelectedItem({ ...char, type: "episode-character" })}
                        selectedId={selectedItem?.id}
                    />
                </div>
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
            />

            {/* 2. Main Content Area */}
            <div className="flex-1 flex flex-col min-w-0 bg-background/50 relative">
                {/* Optional Breadcrumb/Header here if needed */}
                <div className="flex-1 overflow-hidden relative">
                    {renderContent()}
                </div>
            </div>

            {/* 3. Inspector Panel */}
            <ResourceInspector
                item={selectedItem}
                onUse={handleUseItem}
                onEdit={(item) => {
                    // TODO: Open edit dialog based on type
                    console.log("Edit requested for", item.id);
                }}
                onDelete={async (item) => {
                    // TODO: Confirm and delete
                    console.log("Delete requested for", item.id);
                }}
            />
        </Dialog>
    );

}
