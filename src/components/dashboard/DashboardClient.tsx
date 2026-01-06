"use client";

import { useState, useCallback, useMemo } from "react";
import Link from "next/link";
import { Plus, Layout, Layers } from "lucide-react";
import { Button } from "@/components/ui";
import { PageContainer } from "@/components/layout";
import { SimpleStats } from "./SimpleStats";
import { SeriesListClient } from "@/components/series";
import { ProjectToolbar } from "@/components/project/ProjectToolbar";
import { ProjectCard } from "@/components/project/ProjectCard";
import { ProjectListCard } from "@/components/project/ProjectListCard";
import { BatchActions } from "@/components/project/BatchActions";
import { DashboardToastProvider } from "@/app/DashboardToastProvider";
import { useProjectFilters } from "@/hooks/useProjectFilters";
import type { DashboardData } from "@/lib/dashboard";

interface DashboardClientProps {
    data: DashboardData;
}

export function DashboardClient({ data }: DashboardClientProps) {
    const { projects, series, stats } = data;

    // -- Projects State & Filters --
    const [viewMode, setViewMode] = useState<"grid" | "list">("grid");
    const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());
    const [isBatchMode, setIsBatchMode] = useState(false);

    const {
        filters,
        filteredProjects,
        updateSearch,
        updateStatus,
        updateMode,
        updateSeriesId,
        updateSort,
        resetFilters,
    } = useProjectFilters(projects);

    // -- Selection Logic --
    const handleSelect = useCallback((id: string, selected: boolean) => {
        setSelectedIds(prev => {
            const newSelection = new Set(prev);
            if (selected) {
                newSelection.add(id);
            } else {
                newSelection.delete(id);
            }
            return newSelection;
        });
    }, []);

    const handleClearSelection = useCallback(() => {
        setSelectedIds(new Set());
        setIsBatchMode(false);
    }, []);

    const emptyStateMessage = useMemo(() => {
        return projects.length === 0
            ? "还没有项目，创建第一个项目开始吧"
            : "没有找到匹配的项目";
    }, [projects.length]);

    // -- Handler for Series Sidebar Selection --
    // When sidebar series is selected, update the filter
    const handleSeriesSelect = useCallback((id: string | null) => {
        // If id is null, it means "All Series"
        // If valid ID, set it.
        updateSeriesId(id || undefined);
    }, [updateSeriesId]);

    // Current selected series ID for highlighting sidebar
    // Convert undefined to null for the Sidebar prop
    const selectedSeriesId = filters.seriesId || null;

    return (
        <DashboardToastProvider>
            <main className="py-8">
                <PageContainer maxWidth="full" className="space-y-8">
                    {/* Stats Overview */}
                    <section>
                        <SimpleStats stats={stats} seriesCount={series.length} />
                    </section>

                    <div className="grid xl:grid-cols-[1fr,350px] gap-8 is-entry-animate">
                        {/* Main Content: Projects */}
                        <section className="min-w-0 space-y-4">
                            <div className="flex items-center justify-between">
                                <div className="flex items-center gap-2">
                                    <div className="p-1.5 rounded-md bg-primary/10 text-primary">
                                        <Layout className="h-4 w-4" />
                                    </div>
                                    <h2 className="text-lg font-semibold">项目管理</h2>
                                </div>
                                <Link href="/projects/new">
                                    <Button size="sm" className="gap-2 shadow-sm">
                                        <Plus className="h-4 w-4" />
                                        新建剧集
                                    </Button>
                                </Link>
                            </div>

                            <div className="space-y-6 bg-card/50 border rounded-xl p-6 min-h-[500px]">
                                {/* Toolbar - Series dropdown hidden by passing empty options */}
                                <ProjectToolbar
                                    filters={filters}
                                    seriesOptions={[]}
                                    onSearchChange={updateSearch}
                                    onStatusChange={updateStatus}
                                    onModeChange={updateMode}
                                    onSeriesChange={() => { }} // No-op as dropdown is hidden
                                    onSortChange={updateSort}
                                    viewMode={viewMode}
                                    onViewModeChange={setViewMode}
                                    onResetFilters={resetFilters}
                                    resultCount={filteredProjects.length}
                                    totalCount={projects.length}
                                />

                                {/* Batch Actions */}
                                {isBatchMode && (
                                    <BatchActions
                                        selectedIds={selectedIds}
                                        onSelectionChange={setSelectedIds}
                                        onClearSelection={handleClearSelection}
                                        totalCount={filteredProjects.length}
                                    />
                                )}

                                {/* Projects List */}
                                {filteredProjects.length === 0 ? (
                                    <div className="text-center py-12">
                                        <p className="text-muted-foreground">
                                            {emptyStateMessage}
                                        </p>
                                    </div>
                                ) : viewMode === "grid" ? (
                                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-3 2xl:grid-cols-4 gap-6">
                                        {filteredProjects.map((project, index) => (
                                            <div
                                                key={project.id}
                                                className="h-auto animate-in slide-up"
                                                style={{ animationDelay: `${index * 50}ms` }}
                                            >
                                                <ProjectCard
                                                    project={project}
                                                    panelCount={project.panelCount}
                                                    characterCount={project.characterCount}
                                                    sceneCount={project.sceneCount}
                                                    isSelected={selectedIds.has(project.id)}
                                                    onSelect={isBatchMode ? handleSelect : undefined}
                                                />
                                            </div>
                                        ))}
                                    </div>
                                ) : (
                                    <div className="space-y-3">
                                        {filteredProjects.map((project, index) => (
                                            <div
                                                key={project.id}
                                                className="animate-in slide-up"
                                                style={{ animationDelay: `${index * 30}ms` }}
                                            >
                                                <ProjectListCard
                                                    project={project}
                                                    panelCount={project.panelCount}
                                                    characterCount={project.characterCount}
                                                    sceneCount={project.sceneCount}
                                                />
                                            </div>
                                        ))}
                                    </div>
                                )}
                            </div>
                        </section>

                        {/* Sidebar: Series */}
                        <section className="min-w-0 space-y-4">
                            <div className="flex items-center justify-between">
                                <div className="flex items-center gap-2">
                                    <div className="p-1.5 rounded-md bg-purple-500/10 text-purple-600">
                                        <Layers className="h-4 w-4" />
                                    </div>
                                    <h2 className="text-lg font-semibold">系列设定</h2>
                                </div>
                            </div>

                            <div className="bg-card/50 border rounded-xl overflow-hidden min-h-[400px]">
                                <div className="p-4">
                                    <SeriesListClient
                                        initialSeries={series}
                                        viewMode="list"
                                        selectedId={selectedSeriesId}
                                        onSelect={handleSeriesSelect}
                                    />
                                </div>
                            </div>
                        </section>
                    </div>
                </PageContainer>
            </main>
        </DashboardToastProvider>
    );
}
