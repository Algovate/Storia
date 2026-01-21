"use client";

import { useState } from "react";
import { BookOpen, Calendar, GitBranch, FileText } from "lucide-react";
import { SeriesBiblePanel } from "../SeriesBiblePanel";
import { SeriesPlanningTab } from "../../planning/SeriesPlanningTab";
import { PlotThreadPanel } from "../PlotThreadPanel";
import { TimelinePanel } from "../TimelinePanel";
import { useSeriesPlotThreads } from "@/hooks/useSeriesPlotThreads";

interface SeriesStoryEngineProps {
    seriesId: string;
}

const TABS = [
    { id: "bible", label: "世界圣经", icon: BookOpen },
    { id: "outline", label: "大纲规划", icon: FileText },
    { id: "plots", label: "剧情线", icon: GitBranch },
    { id: "timeline", label: "时间轴", icon: Calendar },
];

export function SeriesStoryEngine({ seriesId }: SeriesStoryEngineProps) {
    const [activeTab, setActiveTab] = useState("bible");

    const {
        plotThreads,
        isCreating: isCreatingThread,
        isUpdatingId: isUpdatingThreadId,
        isDeletingId: isDeletingThreadId,
        createThread,
        updateThread,
        deleteThread,
    } = useSeriesPlotThreads({ seriesId });

    return (
        <div className="space-y-6">
            <div>
                <h3 className="text-lg font-semibold flex items-center gap-2">
                    <BookOpen className="h-5 w-5" />
                    故事引擎
                </h3>
                <p className="text-sm text-muted-foreground">定义世界观、规划大纲与管理剧情发展</p>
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
                {activeTab === "bible" && <SeriesBiblePanel seriesId={seriesId} />}
                {activeTab === "outline" && <SeriesPlanningTab seriesId={seriesId} />}
                {activeTab === "plots" && (
                    <PlotThreadPanel
                        threads={plotThreads}
                        onCreateThread={createThread}
                        onUpdateThread={updateThread}
                        onDeleteThread={deleteThread}
                        isCreating={isCreatingThread}
                        isUpdating={isUpdatingThreadId}
                        isDeleting={isDeletingThreadId}
                    />
                )}
                {activeTab === "timeline" && <TimelinePanel seriesId={seriesId} />}
            </div>
        </div>
    );
}
