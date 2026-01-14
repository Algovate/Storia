"use client";

import { useState, use } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import {
    Button, useToast
} from "@/components/ui";
import { DeleteSeriesDialog } from "@/components/series/DeleteSeriesDialog";
import { SeriesOverview } from "@/components/series/settings/SeriesOverview";
import { SeriesStyleSettings } from "@/components/series/settings/SeriesStyleSettings";
import { SeriesProductionRules } from "@/components/series/settings/SeriesProductionRules";
import { SeriesCharacterLibrary } from "@/components/series/settings/SeriesCharacterLibrary";
import { SeriesLocationLibrary } from "@/components/series/settings/SeriesLocationLibrary";
import { SeriesItemLibrary } from "@/components/series/settings/SeriesItemLibrary";
import { SeriesTemplates } from "@/components/series/settings/SeriesTemplates";
import { SeriesDangerZone } from "@/components/series/settings/SeriesDangerZone";
import { PlotThreadPanel } from "@/components/series/settings/PlotThreadPanel";
import { SeriesBiblePanel } from "@/components/series/settings/SeriesBiblePanel";
import { SeriesPlanningTab } from "@/components/series/planning/SeriesPlanningTab";
import { ProductionDashboard } from "@/components/series/planning/ProductionDashboard";
import { TimelinePanel } from "@/components/series/settings/TimelinePanel";
import { UsedElementsPanel } from "@/components/series/settings/UsedElementsPanel";
import { ConsistencyPanel } from "@/components/series/settings/ConsistencyPanel";
import { SeriesHeader, SeriesMode } from "@/components/series/SeriesHeader";
import {
    Loader2, Save, Palette, Users, MapPin, Package,
    ArrowLeft, AlertTriangle, Lock, FileText,
    LayoutDashboard, BookOpen, GitBranch, Clock, Copy, ShieldCheck,
    Clapperboard
} from "lucide-react";
import type { SeriesCharacter, SeriesLocation, SeriesItem } from "@/types/episode";
import { useSeriesData } from "@/hooks/useSeriesData";
import { useSeriesTemplates } from "@/hooks/useSeriesTemplates";
import { useSeriesPlotThreads } from "@/hooks/useSeriesPlotThreads";

interface SeriesPageProps {
    params: Promise<{ id: string }>;
}

type SettingsTab = "overview" | "style" | "production" | "characters" | "locations" | "items" | "plotthreads" | "bible" | "outline" | "timeline" | "used-elements" | "consistency" | "templates" | "danger" | "production-tools";

// ... (SeriesPageProps interface and SettingsTab type remain same)

// Nav Items Grouped by Mode
const NAV_GROUPS: Record<SeriesMode, string[]> = {
    planning: ["outline", "production-tools", "plotthreads", "bible", "timeline", "consistency"],
    assets: ["characters", "locations", "items", "used-elements", "templates"],
    settings: ["overview", "style", "production", "danger"],
};

const NAV_ITEMS_MAP = {
    overview: { label: "系列概览", icon: LayoutDashboard, description: "基本信息与统计" },
    style: { label: "美术风格", icon: Palette, description: "系列视觉基调与调色板" },
    production: { label: "生产规范", icon: Lock, description: "模型锁定与技术参数" },
    characters: { label: "角色库", icon: Users, description: "管理系列常驻角色" },
    locations: { label: "地点库", icon: MapPin, description: "管理系列常用地点" },
    items: { label: "物品库", icon: Package, description: "管理系列常用物品" },
    plotthreads: { label: "剧情线", icon: GitBranch, description: "跟踪主线、支线和角色弧" },
    bible: { label: "系列圣经", icon: BookOpen, description: "世界观、主题与叙事规则" },
    outline: { label: "大纲规划", icon: FileText, description: "系列大纲与剧集规划" },
    timeline: { label: "时间线", icon: Clock, description: "故事内事件时间线" },
    "used-elements": { label: "已用元素", icon: Copy, description: "追踪重复元素与变奏" },
    consistency: { label: "一致性检查", icon: ShieldCheck, description: "自动检测漏洞与冲突" },
    templates: { label: "故事模板", icon: FileText, description: "剧本结构与基调模板" },
    danger: { label: "危险区域", icon: AlertTriangle, description: "删除系列" },
    "production-tools": { label: "生产控制台", icon: Clapperboard, description: "批量生产与导出" },
};

export default function SeriesPage({ params }: SeriesPageProps) {
    const { id: seriesId } = use(params);
    const router = useRouter();
    const toast = useToast();

    // Mode & Tab state
    const [currentMode, setCurrentMode] = useState<SeriesMode>("planning");
    const [activeTab, setActiveTab] = useState<SettingsTab>("outline"); // Default to outline for planning

    // Handle mode change
    function handleModeChange(mode: SeriesMode) {
        setCurrentMode(mode);
        // Switch to first tab of new mode
        setActiveTab(NAV_GROUPS[mode][0] as SettingsTab);
    }
    const [deleteDialogState, setDeleteDialogState] = useState<{
        isOpen: boolean;
        requiresForce: boolean;
        isDeleting: boolean;
    }>({
        isOpen: false,
        requiresForce: false,
        isDeleting: false,
    });

    const [isSidebarCollapsed, setIsSidebarCollapsed] = useState(false);

    // Character/Location/Item state (kept inline as quick operations)
    const [isAddingCharacter, setIsAddingCharacter] = useState(false);
    const [isAddingLocation, setIsAddingLocation] = useState(false);
    const [isAddingItem, setIsAddingItem] = useState(false);

    // Use extracted hooks
    const {
        series,
        isLoading,
        isSaving,
        hasChanges,
        formState,
        updateField,
        save,
        deleteSeries,
        discardChanges,
        refreshSeries,
    } = useSeriesData({ seriesId });

    const {
        templates,
        isAdding: isAddingTemplate,
        isDeletingId: isDeletingTemplateId,
        addTemplate,
        deleteTemplate,
    } = useSeriesTemplates({ seriesId });

    const {
        plotThreads,
        isCreating: isCreatingThread,
        isUpdatingId: isUpdatingThreadId,
        isDeletingId: isDeletingThreadId,
        createThread,
        updateThread,
        deleteThread,
    } = useSeriesPlotThreads({ seriesId });

    // Character/Location handlers (kept inline - quick operations)
    async function handleAddCharacter(name: string) {
        if (!name.trim()) return;
        setIsAddingCharacter(true);
        try {
            const res = await fetch(`/api/series/${seriesId}/characters`, {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({
                    name: name.trim(),
                    appearance: "待补充",
                    clothing: "待补充",
                    colors: "#000000",
                }),
            });
            if (!res.ok) throw new Error("Failed to add character");
            const newChar = await res.json();

            toast.success(`角色 "${newChar.name}" 已添加`);
            router.push(`/series/${seriesId}/characters/${newChar.id}`);
        } catch {
            toast.error("添加角色失败");
        } finally {
            setIsAddingCharacter(false);
        }
    }

    async function handleAddLocation(name: string) {
        if (!name.trim()) return;
        setIsAddingLocation(true);
        try {
            const res = await fetch(`/api/series/${seriesId}/locations`, {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({
                    name: name.trim(),
                }),
            });
            if (!res.ok) throw new Error("Failed to add location");
            const newLoc = await res.json();
            toast.success(`场景 "${name}" 已添加`);
            router.push(`/series/${seriesId}/locations/${newLoc.id}`);
        } catch {
            toast.error("添加场景失败");
        } finally {
            setIsAddingLocation(false);
        }
    }

    async function handleAddItem(name: string) {
        if (!name.trim()) return;
        setIsAddingItem(true);
        try {
            const res = await fetch(`/api/series/${seriesId}/items`, {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({
                    name: name.trim(),
                }),
            });
            if (!res.ok) throw new Error("Failed to add item");
            const newItem = await res.json();
            toast.success(`物品 "${name}" 已添加`);
            router.push(`/series/${seriesId}/items/${newItem.id}`);
        } catch {
            toast.error("添加物品失败");
        } finally {
            setIsAddingItem(false);
        }
    }

    async function handleDelete(force = false) {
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
                toast.error(result.message || "删除失败");
            }
        }
    }

    const handleSave = async () => {
        const result = await save();
        if (result.success) {
            toast.success(result.message || "系列设置已保存");
        } else {
            toast.error(result.message || "保存失败");
        }
    };

    if (isLoading) {
        return (
            <div className="min-h-screen flex items-center justify-center bg-background">
                <Loader2 className="h-8 w-8 animate-spin text-primary" />
            </div>
        );
    }

    const characters = (series?.characters || []) as SeriesCharacter[];
    const locations = (series?.locations || []) as SeriesLocation[];
    const items = (series?.items || []) as SeriesItem[];

    const currentNavItems = NAV_GROUPS[currentMode];

    return (
        <div className="h-screen w-full bg-background flex flex-col overflow-hidden">
            <SeriesHeader
                seriesName={series?.name || "加载中..."}
                currentMode={currentMode}
                onModeChange={handleModeChange}
            />

            <div className="flex-1 flex overflow-hidden">
                {/* Sidebar Navigation */}
                <aside
                    className={`border-r bg-muted/10 flex flex-col overflow-y-auto hidden md:flex transition-all duration-300 ease-in-out ${isSidebarCollapsed ? "w-[70px]" : "w-64"
                        }`}
                >
                    <nav className="flex-1 px-4 space-y-1 py-6">
                        {NAV_GROUPS[currentMode].map((key) => {
                            const item = NAV_ITEMS_MAP[key as keyof typeof NAV_ITEMS_MAP];
                            const isActive = activeTab === key;

                            return (
                                <button
                                    key={key}
                                    onClick={() => setActiveTab(key as SettingsTab)}
                                    title={isSidebarCollapsed ? item.label : undefined}
                                    className={`w-full flex items-center gap-3 px-3 py-2 rounded-lg text-sm font-medium transition-all group ${isActive
                                        ? "bg-primary text-primary-foreground shadow-md"
                                        : "text-muted-foreground hover:bg-muted hover:text-foreground"
                                        } ${isSidebarCollapsed ? "justify-center px-0" : ""}`}
                                >
                                    <item.icon className="h-4 w-4 shrink-0" />
                                    {!isSidebarCollapsed && (
                                        <span className="whitespace-nowrap overflow-hidden transition-all duration-300 animate-in fade-in">
                                            {item.label}
                                        </span>
                                    )}
                                </button>
                            );
                        })}
                    </nav>

                    {/* Toggle Button */}
                    <div className={`p-4 border-t flex ${isSidebarCollapsed ? "justify-center" : "justify-end"}`}>
                        <Button
                            variant="ghost"
                            size="sm"
                            className="h-8 w-8 p-0"
                            onClick={() => setIsSidebarCollapsed(!isSidebarCollapsed)}
                        >
                            {isSidebarCollapsed ? (
                                <ArrowLeft className="h-4 w-4 rotate-180 transition-transform" />
                            ) : (
                                <ArrowLeft className="h-4 w-4 transition-transform" />
                            )}
                        </Button>
                    </div>
                </aside>

                {/* Main Content Area */}
                <main className="flex-1 overflow-y-auto min-w-0 bg-background">
                    <div className="w-full max-w-[1920px] mx-auto p-6 lg:p-10 space-y-8 pb-32">
                        <div className="animate-in fade-in slide-in-from-bottom-4 duration-300">
                            {/* Overview Tab */}
                            {activeTab === "overview" && (
                                <SeriesOverview
                                    series={series}
                                    formState={formState}
                                    updateField={updateField}
                                    characters={characters}
                                    locations={locations}
                                />
                            )}

                            {/* Style Tab */}
                            {activeTab === "style" && (
                                <SeriesStyleSettings
                                    formState={formState}
                                    updateField={updateField}
                                    seriesId={seriesId}
                                    onRefreshSeries={refreshSeries}
                                />
                            )}

                            {/* Production Rules Tab */}
                            {activeTab === "production" && (
                                <SeriesProductionRules
                                    formState={formState}
                                    updateField={updateField}
                                    series={series}
                                    seriesId={seriesId}
                                    onRefreshSeries={refreshSeries}
                                />
                            )}

                            {/* Characters Tab */}
                            {activeTab === "characters" && (
                                <SeriesCharacterLibrary
                                    characters={characters}
                                    seriesId={seriesId}
                                    onAddCharacter={handleAddCharacter}
                                    isAdding={isAddingCharacter}
                                />
                            )}

                            {/* Locations Tab */}
                            {activeTab === "locations" && (
                                <SeriesLocationLibrary
                                    locations={locations}
                                    seriesId={seriesId}
                                    onAddLocation={handleAddLocation}
                                    isAdding={isAddingLocation}
                                />
                            )}

                            {/* Items Tab */}
                            {activeTab === "items" && (
                                <SeriesItemLibrary
                                    items={items}
                                    seriesId={seriesId}
                                    onAddItem={handleAddItem}
                                    isAdding={isAddingItem}
                                />
                            )}

                            {/* Plot Threads Tab */}
                            {activeTab === "plotthreads" && (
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

                            {/* Series Bible Tab */}
                            {activeTab === "bible" && (
                                <SeriesBiblePanel seriesId={seriesId} />
                            )}

                            {/* Outline Tab */}
                            {activeTab === "outline" && (
                                <SeriesPlanningTab seriesId={seriesId} />
                            )}

                            {/* Timeline Tab */}
                            {activeTab === "timeline" && (
                                <TimelinePanel seriesId={seriesId} />
                            )}

                            {/* Production Tools Tab */}
                            {activeTab === "production-tools" && (
                                <ProductionDashboard seriesId={seriesId} />
                            )}

                            {/* Used Elements Tab */}
                            {activeTab === "used-elements" && (
                                <UsedElementsPanel seriesId={seriesId} />
                            )}

                            {/* Consistency Tab */}
                            {activeTab === "consistency" && (
                                <ConsistencyPanel seriesId={seriesId} />
                            )}

                            {/* Templates Tab */}
                            {activeTab === "templates" && (
                                <SeriesTemplates
                                    templates={templates}
                                    onAddTemplate={addTemplate}
                                    onDeleteTemplate={deleteTemplate}
                                    isAdding={isAddingTemplate}
                                    isDeletingId={isDeletingTemplateId}
                                />
                            )}

                            {/* Danger Zone */}
                            {activeTab === "danger" && (
                                <SeriesDangerZone onDelete={() => setDeleteDialogState({
                                    isOpen: true,
                                    requiresForce: false,
                                    isDeleting: false
                                })} />
                            )}
                        </div>
                    </div>
                </main>
            </div>

            {/* Floating Save Bar */}
            <div className="fixed bottom-6 right-8 z-50">
                <div className={`flex items-center gap-3 p-2 pl-4 rounded-full shadow-lg border backdrop-blur-md transition-all duration-300 ${hasChanges ? "bg-background/90 translate-y-0 opacity-100" : "bg-transparent border-transparent translate-y-10 opacity-0 pointer-events-none"}`}>
                    <span className="text-xs font-medium text-amber-600 flex items-center gap-1.5 whitespace-nowrap">
                        <span className="w-1.5 h-1.5 rounded-full bg-amber-500 animate-pulse" />
                        未保存更改
                    </span>
                    <div className="h-4 w-px bg-border mx-1" />
                    <Button variant="ghost" size="sm" onClick={discardChanges} className="h-8 text-muted-foreground hover:text-foreground rounded-full px-3">
                        放弃
                    </Button>
                    <Button onClick={handleSave} disabled={isSaving} size="sm" className="h-8 rounded-full px-4 shadow-sm">
                        {isSaving ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <><Save className="h-3.5 w-3.5 mr-1" />保存</>}
                    </Button>
                </div>
            </div>

            <DeleteSeriesDialog
                isOpen={deleteDialogState.isOpen}
                onOpenChange={(open) => {
                    if (!open) {
                        setDeleteDialogState(prev => ({ ...prev, isOpen: false }));
                    }
                }}
                seriesName={series?.name || "此系列"}
                onDelete={() => handleDelete(false)}
                onForceDelete={() => handleDelete(true)}
                isDeleting={deleteDialogState.isDeleting}
                requiresForceDelete={deleteDialogState.requiresForce}
            />
        </div >
    );
}
