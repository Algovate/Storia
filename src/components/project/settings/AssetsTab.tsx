"use client";

import { Project, Series } from "@/types/project";
import { LinkedAssetsSection } from "./LinkedAssetsSection";
import { UnboundAssetsSection } from "./UnboundAssetsSection";
import { PlotThreadLinker } from "./PlotThreadLinker";

interface AssetsTabProps {
    project: Project;
    seriesList: Series[];
    refreshProject: () => Promise<void>;
}

export function AssetsTab({ project, seriesList, refreshProject }: AssetsTabProps) {
    if (!project.seriesId) return null;

    const seriesName = seriesList.find(s => s.id === project.seriesId)?.name;

    return (
        <div className="space-y-6">
            <div>
                <h3 className="text-lg font-semibold">系列资产</h3>
                <p className="text-sm text-muted-foreground">管理与 "{seriesName}" 系列同步的资产</p>
            </div>

            <LinkedAssetsSection project={project} onRefresh={refreshProject} />

            <div className="pt-4">
                <UnboundAssetsSection projectId={project.id} seriesId={project.seriesId} />
            </div>

            <div className="pt-4 border-t">
                <PlotThreadLinker projectId={project.id} seriesId={project.seriesId} />
            </div>
        </div>
    );
}

