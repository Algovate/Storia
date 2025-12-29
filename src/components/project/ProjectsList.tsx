"use client";

import { useState, useCallback, useMemo } from "react";
import { ProjectCard } from "./ProjectCard";
import { ProjectListCard } from "./ProjectListCard";
import { ProjectToolbar } from "./ProjectToolbar";
import { BatchActions } from "./BatchActions";
import { useProjectFilters } from "@/hooks/useProjectFilters";
import type { ProjectWithCounts } from "@/types/projectFilters";

interface ProjectsListProps {
    projects: ProjectWithCounts[];
}

export function ProjectsList({ projects }: ProjectsListProps) {
    const [viewMode, setViewMode] = useState<"grid" | "list">("grid");
    const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());
    const [isBatchMode, setIsBatchMode] = useState(false);

    const {
        filters,
        filteredProjects,
        updateSearch,
        updateStatus,
        updateMode,
        updateSort,
        resetFilters,
    } = useProjectFilters(projects);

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

    const handleSelectAll = useCallback(() => {
        if (selectedIds.size === filteredProjects.length) {
            setSelectedIds(new Set());
        } else {
            setSelectedIds(new Set(filteredProjects.map(p => p.id)));
        }
    }, [selectedIds.size, filteredProjects]);

    const handleClearSelection = useCallback(() => {
        setSelectedIds(new Set());
        setIsBatchMode(false);
    }, []);

    const emptyStateMessage = useMemo(() => {
        return projects.length === 0 
            ? "还没有项目，创建第一个项目开始吧" 
            : "没有找到匹配的项目";
    }, [projects.length]);

    return (
        <div className="space-y-6">
            {/* Toolbar */}
            <ProjectToolbar
                filters={filters}
                onSearchChange={updateSearch}
                onStatusChange={updateStatus}
                onModeChange={updateMode}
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
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-6">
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
    );
}

