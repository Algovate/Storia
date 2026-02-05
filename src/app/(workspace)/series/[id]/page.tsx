"use client";

import { useState, use } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import {
    Button, useToast
} from "@/components/ui";
import { SeriesDashboard } from "@/components/series/settings/groups/SeriesDashboard";
import { SeriesStoryEngine } from "@/components/series/settings/groups/SeriesStoryEngine";
import { SeriesAssetLibrary } from "@/components/series/settings/groups/SeriesAssetLibrary";
import { SeriesSettingsGroup } from "@/components/series/settings/groups/SeriesSettingsGroup";
import { SeriesHeader } from "@/components/series/SeriesHeader";
import { DeleteSeriesDialog } from "@/components/series/DeleteSeriesDialog";

import {
    Loader2, Save, Users,
    ArrowLeft, Settings,
    LayoutDashboard, BookOpen,
    ChevronLeft, ChevronRight
} from "lucide-react";
import { useSeriesData } from "@/hooks/useSeriesData";
// Removed missing useShortcuts import

// Define modes as strict string union
type SeriesMode = "dashboard" | "story" | "assets" | "settings";

// Simplified Nav Items for the Sidebar
const NAV_ITEMS_MAP = {
    dashboard: { label: "工作台", icon: LayoutDashboard, description: "生产概览与控制" },
    story: { label: "故事引擎", icon: BookOpen, description: "大纲与剧情规划" },
    assets: { label: "视觉资产", icon: Users, description: "角色、地点与物品" },
    settings: { label: "系列设置", icon: Settings, description: "配置与管理" },
};

interface SeriesPageProps {
    params: Promise<{ id: string }>;
}

export default function SeriesPage({ params }: SeriesPageProps) {
    const { id: seriesId } = use(params);
    const router = useRouter();
    const [currentMode, setCurrentMode] = useState<SeriesMode>("dashboard");
    const [isSidebarCollapsed, setIsSidebarCollapsed] = useState(false);
    const toast = useToast();

    // We treat the mode as the tab now
    const activeTab = currentMode;

    const {
        formState,
        series,
        isLoading,
        isSaving,
        updateField,
        save, // used to be saveSeries
        refreshSeries,
        deleteSeries,
    } = useSeriesData({ seriesId }); // Changed from useSeriesForm to useSeriesData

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
            // Router push is handled in useSeriesData
        } else {
            setDeleteDialogState(prev => ({ ...prev, isDeleting: false }));
            if (result.status === 400 && !force) {
                setDeleteDialogState(prev => ({ ...prev, requiresForce: true }));
            } else {
                // toast error handled in useSeriesData
            }
        }
    };

    const handleSave = async () => {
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
            // Refresh series data to get updated name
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

    const navKeys = Object.keys(NAV_ITEMS_MAP) as SeriesMode[];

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
                    { label: NAV_ITEMS_MAP[activeTab].label }
                ]}
            />

            <div className="flex-1 flex overflow-hidden">
                {/* Sidebar Navigation */}
                <aside className={`${isSidebarCollapsed ? "w-[70px]" : "w-64"} border-r bg-muted/10 flex flex-col transition-all duration-300 ease-in-out relative group/sidebar`}>

                    {/* Toggle Button */}
                    <button
                        onClick={() => setIsSidebarCollapsed(!isSidebarCollapsed)}
                        className="absolute -right-3 top-6 z-10 h-6 w-6 rounded-full border bg-background shadow-md flex items-center justify-center text-muted-foreground hover:text-foreground opacity-0 group-hover/sidebar:opacity-100 transition-opacity"
                        title={isSidebarCollapsed ? "展开侧边栏" : "收起侧边栏"}
                    >
                        {isSidebarCollapsed ? <ChevronRight className="h-3 w-3" /> : <ChevronLeft className="h-3 w-3" />}
                    </button>

                    <nav className="flex-1 px-2 space-y-1 mt-4">
                        {navKeys.map((key) => {
                            const item = NAV_ITEMS_MAP[key];
                            const isActive = activeTab === key;
                            const Icon = item.icon;

                            return (
                                <button
                                    key={key}
                                    onClick={() => setCurrentMode(key)}
                                    title={isSidebarCollapsed ? item.label : undefined}
                                    className={`w-full flex items-center ${isSidebarCollapsed ? "justify-center px-0" : "gap-3 px-3"} py-2.5 rounded-lg text-sm font-medium transition-all duration-200 ${isActive
                                        ? "bg-primary/10 text-primary shadow-sm"
                                        : "text-muted-foreground hover:bg-muted hover:text-foreground"
                                        }`}
                                >
                                    <Icon className={`h-4 w-4 ${isActive ? "text-primary" : "text-muted-foreground"}`} />
                                    {!isSidebarCollapsed && (
                                        <div className="flex flex-col items-start gap-0.5 overflow-hidden">
                                            <span className="truncate w-full text-left">{item.label}</span>
                                            <span className="text-[10px] opacity-70 font-normal truncate w-full text-left">{item.description}</span>
                                        </div>
                                    )}
                                </button>
                            );
                        })}
                    </nav>

                    <div className="p-4 border-t bg-muted/5">
                        {!isSidebarCollapsed ? (
                            <div className="rounded-lg bg-blue-50/50 border border-blue-100 p-3">
                                <div className="flex items-start gap-2">
                                    <Users className="h-4 w-4 text-blue-600 mt-0.5 shrink-0" />
                                    <div className="space-y-1 overflow-hidden">
                                        <p className="text-xs font-medium text-blue-900 truncate">协作提示</p>
                                        <p className="text-[10px] text-blue-700 leading-relaxed line-clamp-2">
                                            多人协作时，请留意&quot;一致性检查&quot;报告，确保角色设定统一。
                                        </p>
                                    </div>
                                </div>
                            </div>
                        ) : (
                            <div className="flex justify-center" title="多人协作提示">
                                <Users className="h-4 w-4 text-blue-600" />
                            </div>
                        )}
                    </div>
                </aside>

                {/* Main Content Area */}
                <main className="flex-1 overflow-y-auto min-w-0 bg-background">
                    <div className="w-full max-w-[1920px] mx-auto p-6 lg:p-10 space-y-8 pb-32">
                        {activeTab === "dashboard" && (
                            <SeriesDashboard
                                seriesId={seriesId}
                                characterCount={series.characters?.length || 0}
                                locationCount={series.locations?.length || 0}
                            />
                        )}

                        {activeTab === "story" && (
                            <SeriesStoryEngine seriesId={seriesId} />
                        )}

                        {activeTab === "assets" && (
                            <SeriesAssetLibrary
                                seriesId={seriesId}
                                series={series}
                                onRefreshSeries={refreshSeries}
                            />
                        )}

                        {activeTab === "settings" && (
                            <SeriesSettingsGroup
                                formState={formState}
                                updateField={updateField}
                                seriesId={seriesId}
                                series={series}
                                onRefreshSeries={refreshSeries}
                                onDeleteSeries={() => setDeleteDialogState(prev => ({ ...prev, isOpen: true }))}
                            />
                        )}
                    </div>
                </main>
            </div>

            {/* Bottom Action Bar */}
            <div className="border-t bg-background/80 backdrop-blur-md p-4 sticky bottom-0 z-50">
                <div className="max-w-[1920px] mx-auto flex items-center justify-between gap-4">
                    <div className="flex items-center gap-4 text-sm text-muted-foreground">
                        <div className="flex items-center gap-1.5">
                            <div className={`w-2 h-2 rounded-full ${formState.name ? "bg-green-500" : "bg-amber-500"}`} />
                            {formState.name ? "就绪" : "草稿"}
                        </div>
                        <span className="text-slate-300">|</span>
                        <span>上次更新: {(series.updatedAt ? new Date(series.updatedAt) : new Date()).toLocaleString()}</span>
                    </div>

                    <div className="flex items-center gap-3">
                        <Button
                            variant="outline"
                            onClick={() => refreshSeries()}
                            disabled={isLoading || isSaving}
                            className="hidden sm:flex"
                        >
                            重置更改
                        </Button>
                        <Button
                            onClick={handleSave}
                            disabled={isLoading || isSaving}
                            className="min-w-[120px] shadow-lg shadow-primary/20"
                        >
                            {isSaving ? (
                                <>
                                    <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                                    保存中...
                                </>
                            ) : (
                                <>
                                    <Save className="mr-2 h-4 w-4" />
                                    保存更改
                                </>
                            )}
                        </Button>
                    </div>
                </div>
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
        </div>
    );
}
