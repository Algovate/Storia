"use client";

import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/Dialog";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/Tabs";
import { LocationLibrary } from "./LocationLibrary";
import { SeriesLocationLibrary } from "./SeriesLocationLibrary";
import { Users, MapPin, Library, Layers } from "lucide-react";
import type { EpisodeLocation, SeriesLocation } from "@prisma/client";
import { CharacterGrid } from "../CharacterGrid";
import type { useCharacters } from "@/hooks/useCharacters";
import { useSeriesLocations } from "@/hooks/useSeriesLocations";
import { useToast } from "@/components/ui";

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

    const handleUseSeriesLocation = async (seriesLoc: SeriesLocation) => {
        try {
            await onAddLocation(seriesLoc.name, seriesLoc.description || "");
            // Optionally we might want to link it more explicitly in DB, but for now this creates the local copy
            toast.success(`已引入地点「${seriesLoc.name}」`);
        } catch (error) {
            // Error managed by onAddLocation or toast there
        }
    };

    return (
        <Dialog open={isOpen} onOpenChange={onOpenChange}>
            <DialogContent className="max-w-5xl h-[85vh] flex flex-col p-0 gap-0">
                <DialogHeader className="px-6 py-4 border-b flex flex-row items-center justify-between">
                    <DialogTitle className="flex items-center gap-2">
                        <Library className="w-5 h-5 text-primary" />
                        {title}
                    </DialogTitle>
                </DialogHeader>

                <Tabs defaultValue="locations" className="flex-1 flex flex-col overflow-hidden">
                    <div className="px-6 pt-2 border-b bg-muted/20">
                        <TabsList className="bg-transparent h-10 p-0 space-x-6">
                            <TabsTrigger
                                value="locations"
                                className="bg-transparent border-b-2 border-transparent data-[state=active]:border-primary data-[state=active]:bg-transparent data-[state=active]:shadow-none rounded-none px-2 pb-2"
                            >
                                <MapPin className="w-4 h-4 mr-2" />
                                地点库 (系列)
                            </TabsTrigger>
                            <TabsTrigger
                                value="episode-locations"
                                className="bg-transparent border-b-2 border-transparent data-[state=active]:border-primary data-[state=active]:bg-transparent data-[state=active]:shadow-none rounded-none px-2 pb-2"
                            >
                                <Layers className="w-4 h-4 mr-2" />
                                本集地点 ({locations.length})
                            </TabsTrigger>
                            <TabsTrigger
                                value="characters"
                                className="bg-transparent border-b-2 border-transparent data-[state=active]:border-primary data-[state=active]:bg-transparent data-[state=active]:shadow-none rounded-none px-2 pb-2"
                            >
                                <Users className="w-4 h-4 mr-2" />
                                角色 ({characters.characters.length})
                            </TabsTrigger>
                        </TabsList>
                    </div>

                    <TabsContent value="locations" className="flex-1 m-0 p-6 overflow-hidden flex flex-col">
                        <SeriesLocationLibrary
                            seriesLocations={seriesLocations}
                            episodeLocations={locations}
                            onUseLocation={handleUseSeriesLocation}
                            isLoading={isSeriesLoading}
                        />
                    </TabsContent>

                    <TabsContent value="episode-locations" className="flex-1 m-0 p-6 overflow-y-auto custom-scrollbar">
                        <div className="text-sm text-yellow-600 mb-4 bg-yellow-50 p-3 rounded border border-yellow-200">
                            提示：这里展示的是本集专属的地点实例，您可以在此进行微调而不影响系列库。
                        </div>
                        <LocationLibrary
                            locations={locations}
                            onAddLocation={onAddLocation}
                            onUpdateLocation={onUpdateLocation}
                        />
                    </TabsContent>

                    <TabsContent value="characters" className="flex-1 m-0 p-6 overflow-hidden flex flex-col">
                        <div className="flex-1 overflow-y-auto pr-2 custom-scrollbar">
                            <CharacterGrid
                                characters={characters.characters}
                                generatingId={characters.generatingRef}
                                onGenerate={characters.handleGenerateReference}
                                onConfirm={characters.handleConfirmReference}
                                onBatchGenerate={characters.handleBatchGenerate}
                                onBatchConfirm={characters.handleBatchConfirm}
                                isBatchGenerating={characters.isBatchGenerating}
                                onImageClick={() => { }}
                                onCharacterUpdate={characters.handleCharacterUpdate}
                                onRevertToConfirmed={characters.handleRevertToConfirmed}
                                onAddCharacter={() => characters.handleAddCharacter("New Character")}
                                compact={false}
                            />
                        </div>
                    </TabsContent>
                </Tabs>
            </DialogContent>
        </Dialog>
    );
}
