"use client";

import { useState, use, useMemo, useRef } from "react";
import { useRouter } from "next/navigation";
import {
    Button, ConfirmDialog, useToast
} from "@/components/ui";
import { cn } from "@/lib/infra/utils";

// Core Layout
import { SeriesHeader } from "@/components/series/SeriesHeader";
import { SeriesSidebar, SeriesView } from "@/components/series/SeriesSidebar";
import { SeriesViewHeader } from "@/components/series/SeriesViewHeader";
import { DeleteSeriesDialog } from "@/components/series/DeleteSeriesDialog";

// Panels (Direct Imports)
import { SeriesDashboard } from "@/components/series/settings/groups/SeriesDashboard";
import { SeriesBiblePanel, SeriesBiblePanelHandle } from "@/components/series/settings/SeriesBiblePanel";
import { SeriesCharacterLibrary } from "@/components/series/settings/SeriesCharacterLibrary";
import { SeriesLocationLibrary } from "@/components/series/settings/SeriesLocationLibrary";
import { SeriesItemLibrary } from "@/components/series/settings/SeriesItemLibrary";
import { SeriesProductionContainer } from "@/components/series/planning/SeriesProductionContainer";
import { WorkflowStatusBar } from "@/components/series/planning/WorkflowStatusBar";
import { SeriesSettingsGroup } from "@/components/series/settings/groups/SeriesSettingsGroup";
import type { SeriesWorkflowSnapshot, WorkflowStepView } from "@/types/seriesWorkflow";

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

interface SeriesPageProps {
    params: Promise<{ id: string }>;
}

export default function SeriesPage({ params }: SeriesPageProps) {
    const { id: seriesId } = use(params);
    const router = useRouter();
    const [currentView, setCurrentView] = useState<SeriesView>("dashboard");
    const [isSidebarCollapsed, setIsSidebarCollapsed] = useState(false);
    const [isSavingBible, setIsSavingBible] = useState(false);
    const [workflowSnapshot, setWorkflowSnapshot] = useState<SeriesWorkflowSnapshot | null>(null);
    const [unsavedActions, setUnsavedActions] = useState<{
        hasUnsavedChanges: boolean;
        saveBeforeLeave?: () => Promise<boolean>;
        discardChanges?: () => void;
    }>({ hasUnsavedChanges: false });
    const [pendingView, setPendingView] = useState<SeriesView | null>(null);
    const [isLeaveActionLoading, setIsLeaveActionLoading] = useState(false);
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
    const [isBibleDirty, setIsBibleDirty] = useState(false);
    const biblePanelRef = useRef<SeriesBiblePanelHandle>(null);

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

    // const {
    //     plotThreads,
    //     isCreating: isCreatingThread,
    //     isUpdatingId: isUpdatingThreadId,
    //     isDeletingId: isDeletingThreadId,
    //     createThread,
    //     updateThread,
    //     deleteThread,
    // } = useSeriesPlotThreads({ seriesId }); // Removed hook call

    const [deleteDialogState, setDeleteDialogState] = useState<{
        isOpen: boolean;
        requiresForce: boolean;
        isDeleting: boolean;
    }>({
        isOpen: false,
        requiresForce: false,
        isDeleting: false,
    });

    const WORKFLOW_VIEWS: WorkflowStepView[] = ["source", "blueprint", "planning", "production"];
    const isWorkflowView = (view: SeriesView): view is WorkflowStepView =>
        WORKFLOW_VIEWS.includes(view as WorkflowStepView);

    const applyViewChange = (nextView: SeriesView) => {
        if (nextView === currentView) return;
        setCurrentView(nextView);
    };

    const handleGuardedViewChange = (nextView: SeriesView) => {
        if (nextView === currentView) return;

        if (isWorkflowView(nextView) && workflowSnapshot && !workflowSnapshot.canEnter(nextView)) {
            toast.warning(workflowSnapshot.blockedReason(nextView) || "当前步骤暂不可进入");
            return;
        }

        if (isWorkflowView(currentView) && unsavedActions.hasUnsavedChanges) {
            setPendingView(nextView);
            return;
        }

        applyViewChange(nextView);
    };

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
                    onViewChange={handleGuardedViewChange}
                    isCollapsed={isSidebarCollapsed}
                    onToggleCollapse={() => setIsSidebarCollapsed(!isSidebarCollapsed)}
                    workflowStepStates={workflowSnapshot?.stepStates}
                    onBlockedStepClick={(_view, reason) => toast.warning(reason)}
                />

                <main className={cn(
                    "flex-1 min-w-0 bg-background relative flex flex-col",
                    ["source", "blueprint", "planning", "production"].includes(currentView) ? "overflow-hidden" : "overflow-y-auto"
                )}>
                    {isWorkflowView(currentView) && (
                        <WorkflowStatusBar
                            currentView={currentView}
                            snapshot={workflowSnapshot}
                        />
                    )}
                    <div className={cn(
                        "flex-1 w-full mx-auto helping-container",
                        ["source", "blueprint", "planning", "production"].includes(currentView) ? "h-full p-0" : "max-w-[1920px] p-6 lg:px-8 space-y-6 pb-20"
                    )}>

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
                        {(currentView === "bible-world" || currentView === "bible-theme" || currentView === "bible-rules") && (
                            <div className="w-full h-full flex flex-col gap-3">
                                <SeriesViewHeader
                                    className="py-3 mb-2"
                                    title={
                                        currentView === "bible-world" ? "世界观设定" :
                                            currentView === "bible-theme" ? "核心主题" :
                                                "叙事规则"
                                    }
                                    icon={
                                        currentView === "bible-world" ? <MapPin className="h-6 w-6" /> :
                                            currentView === "bible-theme" ? <BookOpen className="h-6 w-6" /> :
                                                <FileText className="h-6 w-6" />
                                    }
                                    description={
                                        currentView === "bible-world" ? "定义世界的故事背景、地理与社会规则" :
                                            currentView === "bible-theme" ? "定义故事探讨的母题与象征" :
                                                "定义故事的叙事视角与基调光谱"
                                    }
                                    actions={
                                        isBibleDirty && (
                                            <Button
                                                size="sm"
                                                onClick={async () => {
                                                    if (!biblePanelRef.current || isSavingBible) return;
                                                    setIsSavingBible(true);
                                                    try {
                                                        await biblePanelRef.current.save();
                                                    } finally {
                                                        setIsSavingBible(false);
                                                    }
                                                }}
                                                disabled={isSavingBible}
                                                className="animate-in fade-in zoom-in duration-300"
                                            >
                                                {isSavingBible ? (
                                                    <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                                                ) : (
                                                    <Save className="h-4 w-4 mr-2" />
                                                )}
                                                {isSavingBible ? "保存中..." : "保存修改"}
                                            </Button>
                                        )
                                    }
                                />
                                <SeriesBiblePanel
                                    ref={biblePanelRef}
                                    seriesId={seriesId}
                                    defaultTab={
                                        currentView === "bible-theme" ? "theme" :
                                            currentView === "bible-rules" ? "rules" :
                                                "world"
                                    }
                                    onDirty={setIsBibleDirty}
                                />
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

                        {/* Production Group: Source, Blueprint, Planning, Production */}
                        {(currentView === "source" || currentView === "blueprint" || currentView === "planning" || currentView === "production") && (
                            <SeriesProductionContainer
                                seriesId={seriesId}
                                view={currentView}
                                onViewChange={handleGuardedViewChange}
                                onWorkflowSnapshotChange={setWorkflowSnapshot}
                                onUnsavedActionsChange={setUnsavedActions}
                            />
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

            <ConfirmDialog
                open={!!pendingView}
                onClose={() => {
                    if (isLeaveActionLoading) return;
                    setPendingView(null);
                }}
                onConfirm={() => {
                    if (!pendingView) return;
                    unsavedActions.discardChanges?.();
                    applyViewChange(pendingView);
                    setPendingView(null);
                }}
                tertiaryAction={unsavedActions.saveBeforeLeave ? {
                    text: "保存并离开",
                    loading: isLeaveActionLoading,
                    onClick: async () => {
                        if (!pendingView || !unsavedActions.saveBeforeLeave) return;
                        setIsLeaveActionLoading(true);
                        const ok = await unsavedActions.saveBeforeLeave();
                        setIsLeaveActionLoading(false);
                        if (!ok) {
                            toast.error("保存失败，请修复后再离开");
                            return;
                        }
                        applyViewChange(pendingView);
                        setPendingView(null);
                    },
                } : undefined}
                title="检测到未保存修改"
                message="当前页面存在未保存内容。你可以先保存再离开，或放弃修改后离开。"
                confirmText="不保存离开"
                cancelText="继续编辑"
                isLoading={isLeaveActionLoading}
            />
        </div>
    );
}
