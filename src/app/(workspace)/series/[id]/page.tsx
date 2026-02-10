"use client";

import { useState, use, useMemo } from "react";
import { useRouter } from "next/navigation";
import {
    Button, useToast
} from "@/components/ui";

// Core Layout
import { SeriesHeader } from "@/components/series/SeriesHeader";
import { SeriesSidebar, SeriesView } from "@/components/series/SeriesSidebar";
import { SeriesViewHeader } from "@/components/series/SeriesViewHeader";
import { DeleteSeriesDialog } from "@/components/series/DeleteSeriesDialog";

// Panels (Direct Imports)
import { SeriesDashboard } from "@/components/series/settings/groups/SeriesDashboard";
import { SeriesBiblePanel } from "@/components/series/settings/SeriesBiblePanel";
import { SeriesCharacterLibrary } from "@/components/series/settings/SeriesCharacterLibrary";
import { SeriesLocationLibrary } from "@/components/series/settings/SeriesLocationLibrary";
import { SeriesItemLibrary } from "@/components/series/settings/SeriesItemLibrary";
import { SeriesPlanningTab } from "@/components/series/planning/SeriesPlanningTab";
import { PlotThreadPanel } from "@/components/series/settings/PlotThreadPanel";
import { SeriesSettingsGroup } from "@/components/series/settings/groups/SeriesSettingsGroup";

// Icons
import {
    Loader2, Save,
    LayoutDashboard, BookOpen,
    Users, MapPin, Package,
    FileText, GitBranch,
    Film, Settings
} from "lucide-react";

import { useSeriesData } from "@/hooks/useSeriesData";
import { useSeriesResources } from "@/hooks/useSeriesResources";
import { useSeriesPlotThreads } from "@/hooks/useSeriesPlotThreads";

interface SeriesPageProps {
    params: Promise<{ id: string }>;
}

export default function SeriesPage({ params }: SeriesPageProps) {
    const { id: seriesId } = use(params);
    const router = useRouter();
    const [currentView, setCurrentView] = useState<SeriesView>("dashboard");
    const [isSidebarCollapsed, setIsSidebarCollapsed] = useState(false);
    const toast = useToast();

    const {
        formState,
        series,
        isLoading,
        isSaving,
        updateField,
        save,
        refreshSeries,
        deleteSeries,
    } = useSeriesData({ seriesId });

    // Resource Hooks (Lifted from sub-components)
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
    } = useSeriesResources({ seriesId, onRefresh: refreshSeries });

    const {
        plotThreads,
        isCreating: isCreatingThread,
        isUpdatingId: isUpdatingThreadId,
        isDeletingId: isDeletingThreadId,
        createThread,
        updateThread,
        deleteThread,
    } = useSeriesPlotThreads({ seriesId });

    const [deleteDialogState, setDeleteDialogState] = useState<{
        isOpen: boolean;
        requiresForce: boolean;
        isDeleting: boolean;
    }>({
        isOpen: false,
        requiresForce: false,
        isDeleting: false,
    });

    const handleDeleteSeries = async (force: boolean = false) => {
        setDeleteDialogState(prev => ({ ...prev, isDeleting: true }));
        const result = await deleteSeries(force);

        if (result.success) {
            setDeleteDialogState(prev => ({ ...prev, isOpen: false, isDeleting: false }));
        } else {
            setDeleteDialogState(prev => ({ ...prev, isDeleting: false }));
            if (result.status === 400 && !force) {
                setDeleteDialogState(prev => ({ ...prev, requiresForce: true }));
            }
        }
    };

    // Global Save Handler
    const handleSave = async () => {
        // For now, this only saves series settings (metadata)
        // Individual panels manage their own autosave or local save buttons
        const result = await save();
        if (result.success) {
            toast.success(result.message || "系列设置已保存");
        } else {
            toast.error(result.message || "保存失败");
        }
    };

    const handleNameUpdate = async (newName: string): Promise<{ success: boolean; message?: string }> => {
        const result = await save({ name: newName });
        if (result.success) {
            await refreshSeries();
            toast.success("系列名称已更新");
        }
        return result;
    };

    if (isLoading) {
        return (
            <div className="h-screen w-full flex items-center justify-center bg-background">
                <div className="flex flex-col items-center gap-4">
                    <Loader2 className="h-8 w-8 animate-spin text-primary" />
                    <p className="text-muted-foreground animate-pulse">正在加载系列数据...</p>
                </div>
            </div>
        );
    }

    if (!series) {
        return (
            <div className="h-screen w-full flex items-center justify-center bg-background">
                <div className="text-center space-y-4">
                    <h2 className="text-xl font-semibold">未找到系列</h2>
                    <Button onClick={() => router.push("/series")}>返回列表</Button>
                </div>
            </div>
        );
    }

    return (
        <div className="h-screen w-full bg-background flex flex-col overflow-hidden">
            <SeriesHeader
                seriesName={series.name}
                series={series}
                onRefresh={refreshSeries}
                onNameUpdate={handleNameUpdate}
                isUpdating={isSaving}
                breadcrumbs={[
                    { label: "系列列表", href: "/series" },
                    { label: series.name, href: `/series/${series.id}` },
                    // { label: currentView } // Optional: Add current view name here
                ]}
            />

            <div className="flex-1 flex overflow-hidden">
                <SeriesSidebar
                    currentView={currentView}
                    onViewChange={setCurrentView}
                    isCollapsed={isSidebarCollapsed}
                    onToggleCollapse={() => setIsSidebarCollapsed(!isSidebarCollapsed)}
                />

                <main className="flex-1 overflow-y-auto min-w-0 bg-background relative flex flex-col">
                    <div className="flex-1 w-full max-w-[1920px] mx-auto p-6 lg:px-8 space-y-6 pb-20">

                        {/* Dashboard */}
                        {currentView === "dashboard" && (
                            <>
                                {/* Dashboard has its own internal header */}
                                <SeriesDashboard
                                    seriesId={seriesId}
                                    characterCount={series.characters?.length || 0}
                                    locationCount={series.locations?.length || 0}
                                />
                            </>
                        )}

                        {/* World Building Group */}
                        {currentView === "bible" && (
                            <div className="max-w-4xl mx-auto">
                                <SeriesViewHeader
                                    title="世界圣经"
                                    icon={<BookOpen className="h-6 w-6" />}
                                    description="定义世界观、核心主题与叙事规则"
                                />
                                <SeriesBiblePanel seriesId={seriesId} />
                            </div>
                        )}

                        {currentView === "characters" && (
                            <>
                                <SeriesViewHeader
                                    title="角色库"
                                    icon={<Users className="h-6 w-6" />}
                                    description="管理系列所有的角色资源"
                                />
                                <SeriesCharacterLibrary
                                    seriesId={seriesId}
                                    characters={series.characters || []}
                                    onAddCharacter={handleAddCharacter}
                                    isAdding={isAddingCharacter}
                                    onDeleteCharacter={handleDeleteCharacter}
                                />
                            </>
                        )}

                        {currentView === "locations" && (
                            <>
                                <SeriesViewHeader
                                    title="地点库"
                                    icon={<MapPin className="h-6 w-6" />}
                                    description="管理系列所有的地点场景"
                                />
                                <SeriesLocationLibrary
                                    seriesId={seriesId}
                                    locations={series.locations || []}
                                    onAddLocation={handleAddLocation}
                                    isAdding={isAddingLocation}
                                    onDeleteLocation={handleDeleteLocation}
                                />
                            </>
                        )}

                        {currentView === "items" && (
                            <>
                                <SeriesViewHeader
                                    title="物品库"
                                    icon={<Package className="h-6 w-6" />}
                                    description="管理系列所有的关键道具"
                                />
                                <SeriesItemLibrary
                                    seriesId={seriesId}
                                    items={series.items || []}
                                    onAddItem={handleAddItem}
                                    isAdding={isAddingItem}
                                    onDeleteItem={handleDeleteItem}
                                />
                            </>
                        )}

                        {/* Story Planning Group */}
                        {currentView === "outline" && (
                            <div className="h-full flex flex-col">
                                {/* PlanningTab handles its own layout/header mostly */}
                                <SeriesPlanningTab seriesId={seriesId} />
                            </div>
                        )}

                        {currentView === "plots" && (
                            <div className="max-w-5xl mx-auto">
                                <SeriesViewHeader
                                    title="剧情线"
                                    icon={<GitBranch className="h-6 w-6" />}
                                    description="规划并追踪多条剧情线的发展脉络"
                                />
                                <PlotThreadPanel
                                    threads={plotThreads}
                                    onCreateThread={createThread}
                                    onUpdateThread={updateThread}
                                    onDeleteThread={deleteThread}
                                    isCreating={isCreatingThread}
                                    isUpdating={isUpdatingThreadId}
                                    isDeleting={isDeletingThreadId}
                                />
                            </div>
                        )}

                        {/* Production Group */}
                        {currentView === "episodes" && (
                            <div className="flex items-center justify-center h-96 border-2 border-dashed rounded-xl">
                                <div className="text-center space-y-2">
                                    <Film className="h-10 w-10 text-muted-foreground mx-auto" />
                                    <h3 className="text-lg font-medium">分集列表</h3>
                                    <p className="text-muted-foreground">功能开发中...</p>
                                    <Button variant="outline" onClick={() => setCurrentView("dashboard")}>返回工作台</Button>
                                </div>
                            </div>
                        )}

                        {/* Settings */}
                        {currentView === "settings" && (
                            <div className="max-w-4xl mx-auto">
                                <SeriesViewHeader
                                    title="系列设置"
                                    icon={<Settings className="h-6 w-6" />}
                                    description="管理系列元数据与高级选项"
                                />
                                <SeriesSettingsGroup
                                    formState={formState}
                                    updateField={updateField}
                                    seriesId={seriesId}
                                    series={series}
                                    onRefreshSeries={refreshSeries}
                                    onDeleteSeries={() => setDeleteDialogState(prev => ({ ...prev, isOpen: true }))}
                                />
                            </div>
                        )}
                    </div>
                </main>
            </div>

            <DeleteSeriesDialog
                isOpen={deleteDialogState.isOpen}
                onOpenChange={(open) => setDeleteDialogState(prev => ({ ...prev, isOpen: open }))}
                seriesName={series.name}
                onDelete={() => handleDeleteSeries(false)}
                onForceDelete={() => handleDeleteSeries(true)}
                isDeleting={deleteDialogState.isDeleting}
                requiresForceDelete={deleteDialogState.requiresForce}
            />

            <DeleteResourceDialog />
        </div>
    );
}
