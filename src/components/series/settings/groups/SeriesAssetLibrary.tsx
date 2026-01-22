"use client";

import { useState } from "react";
import { Users, MapPin, Package, Copy, Layers } from "lucide-react";
import { SeriesCharacterLibrary } from "../SeriesCharacterLibrary";
import { SeriesLocationLibrary } from "../SeriesLocationLibrary";
import { SeriesItemLibrary } from "../SeriesItemLibrary";
import { SeriesTemplates } from "../SeriesTemplates";
import { UsedElementsPanel } from "../UsedElementsPanel";
import { useSeriesResources } from "@/hooks/useSeriesResources";
import { useSeriesTemplates } from "@/hooks/useSeriesTemplates";
import type { Series } from "@/types/episode";

interface SeriesAssetLibraryProps {
    seriesId: string;
    series: Series;
    onRefreshSeries: () => Promise<void>;
}

const TABS = [
    { id: "characters", label: "角色库", icon: Users },
    { id: "locations", label: "地点库", icon: MapPin },
    { id: "items", label: "物品库", icon: Package },
    { id: "templates", label: "模板库", icon: Copy },
    { id: "used", label: "已用元素", icon: Layers },
];

export function SeriesAssetLibrary({ seriesId, series, onRefreshSeries }: SeriesAssetLibraryProps) {
    const [activeTab, setActiveTab] = useState("characters");

    const {
        isAddingCharacter,
        isAddingLocation,
        isAddingItem,
        handleAddCharacter,
        handleAddLocation,
        handleAddItem,
        handleDeleteCharacter,
        handleDeleteLocation,
        handleDeleteItem,
        DeleteResourceDialog,
    } = useSeriesResources({ seriesId, onRefresh: onRefreshSeries });

    const {
        templates,
        isAdding: isAddingTemplate,
        isDeletingId: isDeletingTemplateId,
        addTemplate,
        deleteTemplate,
    } = useSeriesTemplates({ seriesId });

    return (
        <div className="space-y-6">
            <div>
                <h3 className="text-lg font-semibold flex items-center gap-2">
                    <Users className="h-5 w-5" />
                    视觉资产库
                </h3>
                <p className="text-sm text-muted-foreground">管理系列所有的角色、地点、物品与模板资源</p>
            </div>

            {/* Inner Tab Navigation */}
            <div className="flex border-b overflow-x-auto">
                {TABS.map((tab) => {
                    const Icon = tab.icon;
                    const isActive = activeTab === tab.id;
                    return (
                        <button
                            key={tab.id}
                            onClick={() => setActiveTab(tab.id)}
                            className={`flex items-center gap-2 px-6 py-3 text-sm font-medium border-b-2 transition-colors whitespace-nowrap ${isActive
                                    ? "border-primary text-primary"
                                    : "border-transparent text-muted-foreground hover:text-foreground hover:border-slate-300"
                                }`}
                        >
                            <Icon className="h-4 w-4" />
                            {tab.label}
                        </button>
                    );
                })}
            </div>

            {/* Content Area */}
            <div className="min-h-[500px]">
                {activeTab === "characters" && (
                    <SeriesCharacterLibrary
                        seriesId={seriesId}
                        characters={series.characters || []}
                        onAddCharacter={handleAddCharacter}
                        isAdding={isAddingCharacter}
                        onDeleteCharacter={handleDeleteCharacter}
                    />
                )}
                {activeTab === "locations" && (
                    <SeriesLocationLibrary
                        seriesId={seriesId}
                        locations={series.locations || []}
                        onAddLocation={handleAddLocation}
                        isAdding={isAddingLocation}
                        onDeleteLocation={handleDeleteLocation}
                    />
                )}
                {activeTab === "items" && (
                    <SeriesItemLibrary
                        seriesId={seriesId}
                        items={series.items || []}
                        onAddItem={handleAddItem}
                        isAdding={isAddingItem}
                        onDeleteItem={handleDeleteItem}
                    />
                )}
                {activeTab === "templates" && (
                    <SeriesTemplates
                        templates={templates}
                        onAddTemplate={addTemplate}
                        onDeleteTemplate={deleteTemplate}
                        isAdding={isAddingTemplate}
                        isDeletingId={isDeletingTemplateId}
                    />
                )}
                {activeTab === "used" && <UsedElementsPanel seriesId={seriesId} />}
            </div>

            <DeleteResourceDialog />
        </div>
    );
}
