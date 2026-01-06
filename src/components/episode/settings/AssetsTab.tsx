"use client";

import { Series } from "@/types/episode";
import type { Episode } from "@/types/episode";
import { SeriesAssetsPanel } from "./SeriesAssetsPanel";
import { PlotThreadLinker } from "./PlotThreadLinker";

interface AssetsTabProps {
    project: Episode;
    seriesList: Series[];
    refreshProject: (background?: boolean) => Promise<void>;
}

export function AssetsTab({ project, seriesList, refreshProject }: AssetsTabProps) {
    if (!project.seriesId) return null;

    const linkedSeries = seriesList.find(s => s.id === project.seriesId);
    if (!linkedSeries) return null;

    return (
        <div className="space-y-6">
            <div>
                <h3 className="text-lg font-semibold">系列资产</h3>
                <p className="text-sm text-muted-foreground">管理与 "{linkedSeries.name}" 系列同步的资产</p>
            </div>

            <SeriesAssetsPanel
                project={project}
                series={linkedSeries}
                onRefresh={refreshProject}
            />

            <div className="pt-4 border-t">
                <PlotThreadLinker projectId={project.id} seriesId={project.seriesId} />
            </div>
        </div>
    );
}

