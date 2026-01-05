"use client";

import { useState, use, useEffect } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import {
    Button, useToast, ConfirmDialog
} from "@/components/ui";
import { SeriesOverview } from "@/components/series/settings/SeriesOverview";
import { SeriesStyleSettings } from "@/components/series/settings/SeriesStyleSettings";
import { SeriesProductionRules } from "@/components/series/settings/SeriesProductionRules";
import { SeriesCharacterLibrary } from "@/components/series/settings/SeriesCharacterLibrary";
import { SeriesLocationLibrary } from "@/components/series/settings/SeriesLocationLibrary";
import { SeriesTemplates } from "@/components/series/settings/SeriesTemplates";
import { SeriesDangerZone } from "@/components/series/settings/SeriesDangerZone";
import { PlotThreadPanel, type PlotThread, type CreateThreadData } from "@/components/series/settings/PlotThreadPanel";
import { SeriesBiblePanel } from "@/components/series/settings/SeriesBiblePanel";
import { SeriesOutlinePanel } from "@/components/series/settings/SeriesOutlinePanel";
import { TimelinePanel } from "@/components/series/settings/TimelinePanel";
import { UsedElementsPanel } from "@/components/series/settings/UsedElementsPanel";
import { ConsistencyPanel } from "@/components/series/settings/ConsistencyPanel";
import { SeriesHeader } from "@/components/series/SeriesHeader";
import {
    Loader2, Save, Palette, Users, MapPin,
    ArrowLeft, AlertTriangle, Lock, FileText,
    LayoutDashboard, BookOpen, GitBranch, Clock, Copy, ShieldCheck
} from "lucide-react";
import { STYLE_PRESET_CATALOG, type RepresentationType } from "@/lib/styleProfiles";
import type { Series, SeriesCharacter, SeriesLocation } from "@/types/project";

interface SeriesPageProps {
    params: Promise<{ id: string }>;
}

interface SeriesPageProps {
    params: Promise<{ id: string }>;
}

type SettingsTab = "overview" | "style" | "production" | "characters" | "locations" | "plotthreads" | "bible" | "outline" | "timeline" | "used-elements" | "consistency" | "templates" | "danger";

const NAV_ITEMS = [
    { id: "overview", label: "系列概览", icon: LayoutDashboard, description: "基本信息与统计" },
    { id: "style", label: "美术风格", icon: Palette, description: "系列视觉基调与调色板" },
    { id: "production", label: "生产规范", icon: Lock, description: "模型锁定与技术参数" },
    { id: "characters", label: "角色库", icon: Users, description: "管理系列常驻角色" },
    { id: "locations", label: "场景库", icon: MapPin, description: "管理系列常用场景" },
    { id: "plotthreads", label: "剧情线", icon: GitBranch, description: "跟踪主线、支线和角色弧" },
    { id: "bible", label: "系列圣经", icon: BookOpen, description: "世界观、主题与叙事规则" },
    { id: "outline", label: "大纲规划", icon: FileText, description: "系列大纲与剧集规划" },
    { id: "timeline", label: "时间线", icon: Clock, description: "故事内事件时间线" },
    { id: "used-elements", label: "已用元素", icon: Copy, description: "追踪重复元素与变奏" },
    { id: "consistency", label: "一致性检查", icon: ShieldCheck, description: "自动检测漏洞与冲突" },
    { id: "templates", label: "故事模板", icon: FileText, description: "剧本结构与基调模板" },
    { id: "danger", label: "危险区域", icon: AlertTriangle, description: "删除系列" },
];

export default function SeriesPage({ params }: SeriesPageProps) {
    const { id: seriesId } = use(params);
    const router = useRouter();
    const toast = useToast();

    const [series, setSeries] = useState<Series | null>(null);
    const [isLoading, setIsLoading] = useState(true);
    const [isSaving, setIsSaving] = useState(false);
    const [hasChanges, setHasChanges] = useState(false);
    const [activeTab, setActiveTab] = useState<SettingsTab>("overview");
    const [isDeleteDialogOpen, setIsDeleteDialogOpen] = useState(false);
    const [isDeleting, setIsDeleting] = useState(false);
    const [isAddingCharacter, setIsAddingCharacter] = useState(false);
    const [isAddingLocation, setIsAddingLocation] = useState(false);
    const [newCharacterName, setNewCharacterName] = useState("");
    const [newLocationName, setNewLocationName] = useState("");

    // Template state
    interface StoryTemplate {
        id: string;
        name: string;
        description?: string | null;
        genre?: string | null;
        toneGuidance?: string | null;
        requiredCharacters?: string | null;
        forbiddenElements?: string | null;
    }
    const [templates, setTemplates] = useState<StoryTemplate[]>([]);
    const [isAddingTemplate, setIsAddingTemplate] = useState(false);
    const [newTemplateName, setNewTemplateName] = useState("");
    const [newTemplateGenre, setNewTemplateGenre] = useState("");
    const [newTemplateTone, setNewTemplateTone] = useState("");
    const [isDeletingTemplateId, setIsDeletingTemplateId] = useState<string | null>(null);

    // Plot thread state
    const [plotThreads, setPlotThreads] = useState<PlotThread[]>([]);
    const [isCreatingThread, setIsCreatingThread] = useState(false);
    const [isUpdatingThreadId, setIsUpdatingThreadId] = useState<string | null>(null);
    const [isDeletingThreadId, setIsDeletingThreadId] = useState<string | null>(null);


    // Form state
    const [formState, setFormState] = useState({
        name: "",
        description: "",
        representationType: "comic" as RepresentationType | null,
        stylePreset: null as string | null,
        styleDetail: "",
        globalNegativePrompt: "",
        colorPalette: "",
        lightingStyle: "",
        textureStyle: "",
        ttsModel: "volcengine",
        toneGuideline: "",
        imageGenModel: "gemini",
        videoModel: "volcengine-seedance",
        imageResolution: "1K",
        highFidelityMode: false,
        // Production locks
        lockImageGenModel: false,
        lockVideoModel: false,
        lockImageResolution: false,
        lockHighFidelityMode: false,
    });

    // Fetch templates
    useEffect(() => {
        async function fetchTemplates() {
            try {
                const res = await fetch(`/api/series/${seriesId}/templates`);
                if (res.ok) {
                    const data = await res.json();
                    setTemplates(data);
                }
            } catch (error) {
                console.error("Failed to fetch templates:", error);
            }
        }
        fetchTemplates();
    }, [seriesId]);

    // Fetch plot threads
    useEffect(() => {
        async function fetchPlotThreads() {
            try {
                const res = await fetch(`/api/series/${seriesId}/plot-threads`);
                if (res.ok) {
                    const data = await res.json();
                    setPlotThreads(data);
                }
            } catch (error) {
                console.error("Failed to fetch plot threads:", error);
            }
        }
        fetchPlotThreads();
    }, [seriesId]);

    useEffect(() => {
        async function fetchSeries() {
            try {
                const res = await fetch(`/api/series/${seriesId}`);
                if (!res.ok) throw new Error("Failed to fetch series");
                const data = await res.json();
                setSeries(data);

                // Parse production locks
                let locks: Record<string, boolean> = {};
                if (data.productionLocks) {
                    try {
                        locks = typeof data.productionLocks === "string"
                            ? JSON.parse(data.productionLocks)
                            : data.productionLocks;
                    } catch { /* ignore */ }
                }

                // Parse color palette
                let colorPaletteStr = "";
                if (data.colorPalette) {
                    try {
                        const palette = typeof data.colorPalette === "string"
                            ? JSON.parse(data.colorPalette)
                            : data.colorPalette;
                        colorPaletteStr = palette.hex?.join(", ") || "";
                    } catch { /* ignore */ }
                }

                setFormState({
                    name: data.name || "",
                    description: data.description || "",
                    representationType: data.representationType || null,
                    stylePreset: data.stylePreset || null,
                    styleDetail: data.styleDetail || "",
                    globalNegativePrompt: data.globalNegativePrompt || "",
                    colorPalette: colorPaletteStr,
                    lightingStyle: data.lightingStyle || "",
                    textureStyle: data.textureStyle || "",
                    ttsModel: data.ttsModel || "volcengine",
                    toneGuideline: data.toneGuideline || "",
                    imageGenModel: data.imageGenModel || "gemini",
                    videoModel: data.videoModel || "volcengine-seedance",
                    imageResolution: data.imageResolution || "1K",
                    highFidelityMode: data.highFidelityMode || false,
                    lockImageGenModel: !!locks.imageGenModel,
                    lockVideoModel: !!locks.videoModel,
                    lockImageResolution: !!locks.imageResolution,
                    lockHighFidelityMode: locks.highFidelityMode !== undefined,
                });
            } catch (error) {
                console.error("Failed to fetch series:", error);
                toast.error("加载系列失败");
            } finally {
                setIsLoading(false);
            }
        }
        fetchSeries();
    }, [seriesId, toast]);

    function updateField<K extends keyof typeof formState>(key: K, value: typeof formState[K]) {
        setFormState(prev => ({ ...prev, [key]: value }));
        setHasChanges(true);
    }

    async function handleSave() {
        setIsSaving(true);
        try {
            // Build production locks object
            const productionLocks: Record<string, string | boolean | undefined> = {};
            if (formState.lockImageGenModel) productionLocks.imageGenModel = formState.imageGenModel;
            if (formState.lockVideoModel) productionLocks.videoModel = formState.videoModel;
            if (formState.lockImageResolution) productionLocks.imageResolution = formState.imageResolution;
            if (formState.lockHighFidelityMode) productionLocks.highFidelityMode = formState.highFidelityMode;

            // Build color palette object
            let colorPalette = null;
            if (formState.colorPalette.trim()) {
                const hexColors = formState.colorPalette.split(",").map(c => c.trim()).filter(Boolean);
                colorPalette = { hex: hexColors };
            }

            const res = await fetch(`/api/series/${seriesId}`, {
                method: "PATCH",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({
                    name: formState.name,
                    description: formState.description || null,
                    representationType: formState.representationType,
                    stylePreset: formState.stylePreset,
                    styleDetail: formState.styleDetail || null,
                    globalNegativePrompt: formState.globalNegativePrompt || null,
                    colorPalette,
                    lightingStyle: formState.lightingStyle || null,
                    textureStyle: formState.textureStyle || null,
                    ttsModel: formState.ttsModel,
                    toneGuideline: formState.toneGuideline || null,
                    imageGenModel: formState.imageGenModel,
                    videoModel: formState.videoModel,
                    imageResolution: formState.imageResolution,
                    highFidelityMode: formState.highFidelityMode,
                    productionLocks: Object.keys(productionLocks).length > 0 ? productionLocks : null,
                }),
            });

            if (!res.ok) throw new Error("Failed to save");
            toast.success("系列设置已保存");
            setHasChanges(false);
            router.refresh();
        } catch {
            toast.error("保存失败");
        } finally {
            setIsSaving(false);
        }
    }

    async function handleDelete() {
        setIsDeleting(true);
        try {
            const res = await fetch(`/api/series/${seriesId}`, { method: "DELETE" });
            if (!res.ok) {
                const data = await res.json();
                throw new Error(data.message || "Failed to delete");
            }
            toast.success("系列已删除");
            router.push("/");
        } catch (error) {
            const msg = error instanceof Error ? error.message : "删除失败";
            toast.error(msg);
        } finally {
            setIsDeleting(false);
            setIsDeleteDialogOpen(false);
        }
    }

    async function handleAddCharacter() {
        if (!newCharacterName.trim()) return;
        setIsAddingCharacter(true);
        try {
            const res = await fetch(`/api/series/${seriesId}/characters`, {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({
                    name: newCharacterName.trim(),
                    appearance: "待补充",
                    clothing: "待补充",
                    colors: "#000000",
                }),
            });
            if (!res.ok) throw new Error("Failed to add character");
            const newChar = await res.json();

            toast.success(`角色 "${newChar.name}" 已添加`);
            setNewCharacterName("");

            // Navigate to the new character's detail page
            router.push(`/series/${seriesId}/characters/${newChar.id}`);
        } catch {
            toast.error("添加角色失败");
        } finally {
            setIsAddingCharacter(false);
        }
    }

    async function handleAddTemplate() {
        if (!newTemplateName.trim()) return;
        setIsAddingTemplate(true);
        try {
            const res = await fetch(`/api/series/${seriesId}/templates`, {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({
                    name: newTemplateName.trim(),
                    genre: newTemplateGenre.trim() || undefined,
                    toneGuidance: newTemplateTone.trim() || undefined,
                }),
            });
            if (!res.ok) throw new Error("Failed to add template");
            const newTemplate = await res.json();
            setTemplates(prev => [newTemplate, ...prev]);
            toast.success(`模板 "${newTemplateName}" 已创建`);
            setNewTemplateName("");
            setNewTemplateGenre("");
            setNewTemplateTone("");
        } catch {
            toast.error("创建模板失败");
        } finally {
            setIsAddingTemplate(false);
        }
    }

    async function handleDeleteTemplate(templateId: string) {
        setIsDeletingTemplateId(templateId);
        try {
            const res = await fetch(`/api/series/${seriesId}/templates/${templateId}`, {
                method: "DELETE",
            });
            if (!res.ok) throw new Error("Failed to delete template");
            setTemplates(prev => prev.filter(t => t.id !== templateId));
            toast.success("模板已删除");
        } catch {
            toast.error("删除模板失败");
        } finally {
            setIsDeletingTemplateId(null);
        }
    }

    async function handleAddLocation() {
        if (!newLocationName.trim()) return;
        setIsAddingLocation(true);
        try {
            const res = await fetch(`/api/series/${seriesId}/locations`, {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({
                    name: newLocationName.trim(),
                }),
            });
            if (!res.ok) throw new Error("Failed to add location");
            const newLoc = await res.json();
            toast.success(`场景 "${newLocationName}" 已添加`);
            setNewLocationName("");
            // Navigate to the new location's detail page
            router.push(`/series/${seriesId}/locations/${newLoc.id}`);
        } catch {
            toast.error("添加场景失败");
        } finally {
            setIsAddingLocation(false);
        }
    }

    async function handleCreateThread(data: CreateThreadData) {
        setIsCreatingThread(true);
        try {
            const res = await fetch(`/api/series/${seriesId}/plot-threads`, {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify(data),
            });
            if (!res.ok) throw new Error("Failed to create plot thread");
            const newThread = await res.json();
            setPlotThreads(prev => [newThread, ...prev]);
            toast.success(`剧情线 "${data.name}" 已创建`);
        } catch {
            toast.error("创建剧情线失败");
        } finally {
            setIsCreatingThread(false);
        }
    }

    async function handleUpdateThread(threadId: string, data: Partial<PlotThread>) {
        setIsUpdatingThreadId(threadId);
        try {
            const res = await fetch(`/api/series/${seriesId}/plot-threads/${threadId}`, {
                method: "PATCH",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify(data),
            });
            if (!res.ok) throw new Error("Failed to update plot thread");
            const updated = await res.json();
            setPlotThreads(prev => prev.map(t => t.id === threadId ? updated : t));
        } catch {
            toast.error("更新剧情线失败");
        } finally {
            setIsUpdatingThreadId(null);
        }
    }

    async function handleDeleteThread(threadId: string) {
        setIsDeletingThreadId(threadId);
        try {
            const res = await fetch(`/api/series/${seriesId}/plot-threads/${threadId}`, {
                method: "DELETE",
            });
            if (!res.ok) throw new Error("Failed to delete plot thread");
            setPlotThreads(prev => prev.filter(t => t.id !== threadId));
            toast.success("剧情线已删除");
        } catch {
            toast.error("删除剧情线失败");
        } finally {
            setIsDeletingThreadId(null);
        }
    }

    if (isLoading) {
        return (
            <div className="min-h-screen flex items-center justify-center bg-background">
                <Loader2 className="h-8 w-8 animate-spin text-primary" />
            </div>
        );
    }

    const characters = (series?.characters || []) as SeriesCharacter[];
    const locations = (series?.locations || []) as SeriesLocation[];

    return (
        <div className="h-screen w-full bg-background flex flex-col overflow-hidden">
            <SeriesHeader
                seriesName={series?.name || "加载中..."}
            />

            <div className="flex-1 flex overflow-hidden">
                {/* Sidebar Navigation */}
                <aside className="w-64 border-r bg-muted/10 flex flex-col overflow-y-auto">
                    <div className="p-6">
                        <div className="flex items-center gap-2 mb-1">
                            <Link href="/">
                                <Button variant="ghost" size="icon" className="h-6 w-6 -ml-2 text-muted-foreground hover:text-foreground">
                                    <ArrowLeft className="h-4 w-4" />
                                </Button>
                            </Link>
                            <h2 className="text-lg font-semibold">系列设置</h2>
                        </div>
                        <p className="text-xs text-muted-foreground">管理系列规范与共享资产</p>
                    </div>
                    <nav className="flex-1 px-4 space-y-1">
                        {NAV_ITEMS.map((item) => {
                            const Icon = item.icon;
                            const isActive = activeTab === item.id;
                            return (
                                <button
                                    key={item.id}
                                    onClick={() => setActiveTab(item.id as SettingsTab)}
                                    className={`w-full flex items-start gap-3 p-3 rounded-xl transition-all text-left group ${isActive
                                        ? "bg-primary/10 text-primary shadow-sm ring-1 ring-primary/20"
                                        : "hover:bg-muted/50 text-muted-foreground hover:text-foreground"
                                        }`}
                                >
                                    <div className={`p-2 rounded-lg ${isActive ? "bg-primary text-primary-foreground" : "bg-muted group-hover:bg-background border"}`}>
                                        <Icon className="h-4 w-4" />
                                    </div>
                                    <div className="flex-1 min-w-0">
                                        <div className={`text-sm font-medium ${isActive ? "text-primary" : "text-foreground"}`}>
                                            {item.label}
                                        </div>
                                        <div className="text-[10px] text-muted-foreground mt-0.5 truncate">
                                            {item.description}
                                        </div>
                                    </div>
                                </button>
                            );
                        })}
                    </nav>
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
                                    updateField={updateField as any}
                                    characters={characters}
                                    locations={locations}
                                />
                            )}

                            {/* Style Tab */}
                            {activeTab === "style" && (
                                <SeriesStyleSettings
                                    formState={formState}
                                    updateField={updateField as any}
                                />
                            )}

                            {/* Production Rules Tab */}
                            {activeTab === "production" && (
                                <SeriesProductionRules
                                    formState={formState}
                                    updateField={updateField as any}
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

                            {/* Plot Threads Tab */}
                            {activeTab === "plotthreads" && (
                                <PlotThreadPanel
                                    threads={plotThreads}
                                    onCreateThread={handleCreateThread}
                                    onUpdateThread={handleUpdateThread}
                                    onDeleteThread={handleDeleteThread}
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
                                <SeriesOutlinePanel seriesId={seriesId} />
                            )}

                            {/* Timeline Tab */}
                            {activeTab === "timeline" && (
                                <TimelinePanel seriesId={seriesId} />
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
                                    onAddTemplate={handleAddTemplate}
                                    onDeleteTemplate={handleDeleteTemplate}
                                    isAdding={isAddingTemplate}
                                    isDeletingId={isDeletingTemplateId}
                                />
                            )}

                            {/* Danger Zone */}
                            {activeTab === "danger" && (
                                <SeriesDangerZone onDelete={() => setIsDeleteDialogOpen(true)} />
                            )}

                        </div>
                    </div>
                </main>
            </div>

            {/* Floating Save Bar */}
            <div className="fixed bottom-6 right-8">
                <div className={`flex items-center gap-3 p-2 pl-4 rounded-full shadow-lg border backdrop-blur-md transition-all duration-300 ${hasChanges ? "bg-background/90 translate-y-0 opacity-100" : "bg-transparent border-transparent translate-y-10 opacity-0 pointer-events-none"}`}>
                    <span className="text-xs font-medium text-amber-600 flex items-center gap-1.5 whitespace-nowrap">
                        <span className="w-1.5 h-1.5 rounded-full bg-amber-500 animate-pulse" />
                        未保存更改
                    </span>
                    <div className="h-4 w-px bg-border mx-1" />
                    <Button variant="ghost" size="sm" onClick={() => setHasChanges(false)} className="h-8 text-muted-foreground hover:text-foreground rounded-full px-3">
                        放弃
                    </Button>
                    <Button onClick={handleSave} disabled={isSaving} size="sm" className="h-8 rounded-full px-4 shadow-sm">
                        {isSaving ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <><Save className="h-3.5 w-3.5 mr-1" />保存</>}
                    </Button>
                </div>
            </div>

            <ConfirmDialog
                open={isDeleteDialogOpen}
                onClose={() => setIsDeleteDialogOpen(false)}
                onConfirm={handleDelete}
                title="确认删除系列？"
                message="此操作将永久删除该系列及其所有角色和场景。已关联的剧集不会被删除，但会失去系列关联。此操作无法撤销。"
                confirmText="确认删除"
                cancelText="取消"
                variant="destructive"
                isLoading={isDeleting}
            />
        </div>
    );
}
