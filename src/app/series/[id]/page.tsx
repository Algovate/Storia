"use client";

import { useState, use, useEffect } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import {
    Button, useToast, Tabs, TabsList, TabsTrigger, TabsContent,
    CompactSelect, SwitchRow, ChipSelector, Card, CardContent, ConfirmDialog
} from "@/components/ui";
import { Header, PageContainer } from "@/components/layout";
import {
    Loader2, Save, Palette, Video, Cog, Settings, Users, MapPin,
    ArrowLeft, Trash2, Plus, AlertTriangle, Lock, FileText, Pencil
} from "lucide-react";
import { REPRESENTATION_TYPES, STYLE_PRESET_CATALOG, type RepresentationType } from "@/lib/styleProfiles";
import type { Series, SeriesCharacter, SeriesLocation } from "@/types/project";
import { SeriesAssetDetailModal } from "@/components/series/SeriesAssetDetailModal";

interface SeriesPageProps {
    params: Promise<{ id: string }>;
}

// Model options (same as project settings)
const VIDEO_MODELS = [
    { value: "local-ffmpeg", label: "镜头动效", badge: "快速" },
    { value: "volcengine-seedance", label: "豆包 Seedance 1.5", badge: "推荐" },
    { value: "gptproto-sora2", label: "Sora 2 智能", badge: "4-25s" },
];

const TTS_MODELS = [
    { value: "volcengine", label: "火山引擎", badge: "推荐" },
    { value: "gemini", label: "Gemini", badge: "备选" },
];

const IMAGE_GEN_MODELS = [
    { value: "gemini", label: "Gemini 3 Pro Image", badge: "推荐" },
    { value: "doubao", label: "豆包·即梦", badge: "火山引擎" },
];

const IMAGE_RESOLUTIONS = [
    { value: "1K", label: "1K", badge: "标准" },
    { value: "2K", label: "2K", badge: "高清" },
    { value: "4K", label: "4K", badge: "超高清" },
];

export default function SeriesPage({ params }: SeriesPageProps) {
    const { id: seriesId } = use(params);
    const router = useRouter();
    const toast = useToast();

    const [series, setSeries] = useState<Series | null>(null);
    const [isLoading, setIsLoading] = useState(true);
    const [isSaving, setIsSaving] = useState(false);
    const [hasChanges, setHasChanges] = useState(false);
    const [activeTab, setActiveTab] = useState("visual");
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

    // Asset detail modal state
    const [selectedAssetType, setSelectedAssetType] = useState<"character" | "location">("character");
    const [selectedAssetId, setSelectedAssetId] = useState<string | null>(null);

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
            toast.success(`角色 "${newCharacterName}" 已添加`);
            setNewCharacterName("");
            // Refresh series data
            const seriesRes = await fetch(`/api/series/${seriesId}`);
            if (seriesRes.ok) {
                const data = await seriesRes.json();
                setSeries(data);
            }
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
            toast.success(`场景 "${newLocationName}" 已添加`);
            setNewLocationName("");
            // Refresh series data
            const seriesRes = await fetch(`/api/series/${seriesId}`);
            if (seriesRes.ok) {
                const data = await seriesRes.json();
                setSeries(data);
            }
        } catch {
            toast.error("添加场景失败");
        } finally {
            setIsAddingLocation(false);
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
            <Header />

            <main className="flex-1 overflow-auto">
                {/* Header */}
                <div className="border-b bg-gradient-to-r from-primary/5 via-transparent to-transparent">
                    <PageContainer>
                        <div className="py-4 flex items-center justify-between">
                            <div className="flex items-center gap-3">
                                <Link href="/">
                                    <Button variant="ghost" size="sm">
                                        <ArrowLeft className="h-4 w-4 mr-1" />
                                        返回
                                    </Button>
                                </Link>
                                <div className="p-2 rounded-lg bg-primary/10">
                                    <Settings className="h-5 w-5 text-primary" />
                                </div>
                                <div>
                                    <h1 className="text-lg font-semibold">{formState.name || "系列设置"}</h1>
                                    <p className="text-xs text-muted-foreground">
                                        {characters.length} 个角色 · {locations.length} 个场景 · {templates.length} 个模板 · {series?.projects?.length || 0} 个剧集
                                    </p>
                                </div>
                            </div>
                        </div>
                    </PageContainer>
                </div>

                {/* Tabs Content */}
                <PageContainer>
                    <div className="py-4 max-w-4xl mx-auto">
                        <Tabs value={activeTab} onValueChange={setActiveTab} className="w-full">
                            <TabsList className="w-full grid grid-cols-5 mb-4">
                                <TabsTrigger value="visual" className="gap-1.5 text-xs"><Palette className="h-3.5 w-3.5" />视觉</TabsTrigger>
                                <TabsTrigger value="audio" className="gap-1.5 text-xs"><Video className="h-3.5 w-3.5" />音频</TabsTrigger>
                                <TabsTrigger value="production" className="gap-1.5 text-xs"><Lock className="h-3.5 w-3.5" />生产</TabsTrigger>
                                <TabsTrigger value="templates" className="gap-1.5 text-xs"><FileText className="h-3.5 w-3.5" />模板</TabsTrigger>
                                <TabsTrigger value="assets" className="gap-1.5 text-xs"><Users className="h-3.5 w-3.5" />资产</TabsTrigger>
                            </TabsList>

                            {/* Visual Baseline Tab */}
                            <TabsContent value="visual" className="space-y-4 mt-0">
                                <div className="p-4 rounded-xl bg-card/50 border space-y-4">
                                    <div className="space-y-1.5">
                                        <label className="text-xs font-medium text-muted-foreground uppercase tracking-wide">系列名称</label>
                                        <input
                                            type="text"
                                            value={formState.name}
                                            onChange={(e) => updateField("name", e.target.value)}
                                            className="w-full h-9 px-3 rounded-lg border border-input bg-background text-sm focus:ring-2 focus:ring-primary/20 focus:border-primary transition-all"
                                        />
                                    </div>
                                    <div className="space-y-1.5">
                                        <label className="text-xs font-medium text-muted-foreground uppercase tracking-wide">系列描述</label>
                                        <textarea
                                            value={formState.description}
                                            onChange={(e) => updateField("description", e.target.value)}
                                            className="w-full min-h-[60px] p-3 rounded-lg border border-input bg-background text-sm focus:ring-2 focus:ring-primary/20 focus:border-primary transition-all resize-y"
                                            placeholder="简要描述这个系列..."
                                        />
                                    </div>
                                </div>

                                <div className="p-4 rounded-xl bg-card/50 border space-y-4">
                                    <ChipSelector
                                        label="默认表现类型"
                                        options={REPRESENTATION_TYPES.map(t => ({ value: t.value, label: t.label }))}
                                        value={formState.representationType}
                                        onChange={(v) => { updateField("representationType", v as RepresentationType); updateField("stylePreset", null); }}
                                        allowNull
                                        note="可选"
                                    />
                                    {formState.representationType && (
                                        <ChipSelector
                                            label="默认风格预设"
                                            options={STYLE_PRESET_CATALOG[formState.representationType].map(p => ({ value: p.id, label: p.label }))}
                                            value={formState.stylePreset}
                                            onChange={(v) => updateField("stylePreset", v)}
                                            allowNull
                                            note="可选"
                                        />
                                    )}
                                    <div className="space-y-1.5">
                                        <label className="text-xs font-medium text-muted-foreground uppercase tracking-wide">风格细节描述</label>
                                        <input
                                            type="text"
                                            placeholder="例如：noir lighting, gritty texture..."
                                            value={formState.styleDetail}
                                            onChange={(e) => updateField("styleDetail", e.target.value)}
                                            className="w-full h-9 px-3 rounded-lg border border-input bg-background text-sm focus:ring-2 focus:ring-primary/20 focus:border-primary transition-all"
                                        />
                                    </div>
                                </div>

                                <div className="p-4 rounded-xl bg-card/50 border space-y-4">
                                    <div className="space-y-1.5">
                                        <label className="text-xs font-medium text-muted-foreground uppercase tracking-wide">调色板 (颜色值用逗号分隔)</label>
                                        <input
                                            type="text"
                                            placeholder="#FF6B6B, #FFC09F, #A8E6CF..."
                                            value={formState.colorPalette}
                                            onChange={(e) => updateField("colorPalette", e.target.value)}
                                            className="w-full h-9 px-3 rounded-lg border border-input bg-background text-sm focus:ring-2 focus:ring-primary/20 focus:border-primary transition-all"
                                        />
                                    </div>
                                    <div className="space-y-1.5">
                                        <label className="text-xs font-medium text-muted-foreground uppercase tracking-wide">光照风格</label>
                                        <input
                                            type="text"
                                            placeholder="例如：soft warm lighting, dramatic shadows..."
                                            value={formState.lightingStyle}
                                            onChange={(e) => updateField("lightingStyle", e.target.value)}
                                            className="w-full h-9 px-3 rounded-lg border border-input bg-background text-sm focus:ring-2 focus:ring-primary/20 focus:border-primary transition-all"
                                        />
                                    </div>
                                    <div className="space-y-1.5">
                                        <label className="text-xs font-medium text-muted-foreground uppercase tracking-wide">纹理风格</label>
                                        <input
                                            type="text"
                                            placeholder="例如：smooth matte finish, grainy film texture..."
                                            value={formState.textureStyle}
                                            onChange={(e) => updateField("textureStyle", e.target.value)}
                                            className="w-full h-9 px-3 rounded-lg border border-input bg-background text-sm focus:ring-2 focus:ring-primary/20 focus:border-primary transition-all"
                                        />
                                    </div>
                                    <div className="space-y-1.5">
                                        <label className="text-xs font-medium text-muted-foreground uppercase tracking-wide">全局负向提示词</label>
                                        <textarea
                                            placeholder="text, speech bubbles, watermark, blurry..."
                                            value={formState.globalNegativePrompt}
                                            onChange={(e) => updateField("globalNegativePrompt", e.target.value)}
                                            className="w-full min-h-[60px] p-3 rounded-lg border border-input bg-background text-sm focus:ring-2 focus:ring-primary/20 focus:border-primary transition-all resize-y"
                                        />
                                    </div>
                                </div>
                            </TabsContent>

                            {/* Audio Baseline Tab */}
                            <TabsContent value="audio" className="space-y-4 mt-0">
                                <div className="p-4 rounded-xl bg-card/50 border space-y-4">
                                    <CompactSelect
                                        label="默认 TTS 模型"
                                        value={formState.ttsModel}
                                        options={TTS_MODELS}
                                        onChange={(v) => updateField("ttsModel", v)}
                                    />
                                    <div className="space-y-1.5">
                                        <label className="text-xs font-medium text-muted-foreground uppercase tracking-wide">文案语气指南</label>
                                        <textarea
                                            placeholder="描述系列的整体语气风格，如：温暖治愈、紧张刺激、幽默轻松..."
                                            value={formState.toneGuideline}
                                            onChange={(e) => updateField("toneGuideline", e.target.value)}
                                            className="w-full min-h-[80px] p-3 rounded-lg border border-input bg-background text-sm focus:ring-2 focus:ring-primary/20 focus:border-primary transition-all resize-y"
                                        />
                                    </div>
                                </div>
                            </TabsContent>

                            {/* Production Locks Tab */}
                            <TabsContent value="production" className="space-y-4 mt-0">
                                <div className="p-4 rounded-xl bg-card/50 border space-y-4">
                                    <div className="flex items-center gap-2 text-xs text-muted-foreground mb-2">
                                        <Lock className="h-3.5 w-3.5" />
                                        <span>锁定的设置将强制应用到所有剧集，剧集无法修改这些字段</span>
                                    </div>

                                    <CompactSelect
                                        label="图像生成模型"
                                        value={formState.imageGenModel}
                                        options={IMAGE_GEN_MODELS}
                                        onChange={(v) => updateField("imageGenModel", v)}
                                    />
                                    <SwitchRow
                                        icon={Lock}
                                        label="锁定图像生成模型"
                                        description="剧集将无法更改此设置"
                                        checked={formState.lockImageGenModel}
                                        onCheckedChange={(v) => updateField("lockImageGenModel", v)}
                                    />

                                    <CompactSelect
                                        label="视频生成模型"
                                        value={formState.videoModel}
                                        options={VIDEO_MODELS}
                                        onChange={(v) => updateField("videoModel", v)}
                                    />
                                    <SwitchRow
                                        icon={Lock}
                                        label="锁定视频生成模型"
                                        description="剧集将无法更改此设置"
                                        checked={formState.lockVideoModel}
                                        onCheckedChange={(v) => updateField("lockVideoModel", v)}
                                    />

                                    <CompactSelect
                                        label="图像分辨率"
                                        value={formState.imageResolution}
                                        options={IMAGE_RESOLUTIONS}
                                        onChange={(v) => updateField("imageResolution", v)}
                                    />
                                    <SwitchRow
                                        icon={Lock}
                                        label="锁定图像分辨率"
                                        description="剧集将无法更改此设置"
                                        checked={formState.lockImageResolution}
                                        onCheckedChange={(v) => updateField("lockImageResolution", v)}
                                    />

                                    <SwitchRow
                                        icon={Cog}
                                        label="高保真模式"
                                        description="启用 Nano Banana Pro 多角色一致性"
                                        checked={formState.highFidelityMode}
                                        onCheckedChange={(v) => updateField("highFidelityMode", v)}
                                    />
                                    <SwitchRow
                                        icon={Lock}
                                        label="锁定高保真模式"
                                        description="剧集将无法更改此设置"
                                        checked={formState.lockHighFidelityMode}
                                        onCheckedChange={(v) => updateField("lockHighFidelityMode", v)}
                                    />
                                </div>
                            </TabsContent>

                            {/* Templates Tab */}
                            <TabsContent value="templates" className="space-y-4 mt-0">
                                <div className="p-4 rounded-xl bg-card/50 border">
                                    <div className="flex items-center justify-between mb-3">
                                        <div className="flex items-center gap-2">
                                            <FileText className="h-4 w-4 text-muted-foreground" />
                                            <h3 className="text-sm font-medium">故事模板 ({templates.length})</h3>
                                        </div>
                                    </div>
                                    <p className="text-xs text-muted-foreground mb-4">
                                        故事模板可以约束AI生成故事时的结构、角色和基调。
                                    </p>

                                    {/* Create new template form */}
                                    <div className="p-3 rounded-lg bg-muted/50 border border-dashed mb-4 space-y-3">
                                        <div className="flex items-center gap-2">
                                            <Plus className="h-4 w-4 text-muted-foreground" />
                                            <span className="text-sm font-medium">创建新模板</span>
                                        </div>
                                        <div className="grid grid-cols-2 gap-2">
                                            <input
                                                type="text"
                                                placeholder="模板名称 *"
                                                value={newTemplateName}
                                                onChange={(e) => setNewTemplateName(e.target.value)}
                                                className="col-span-2 h-8 px-2 rounded border border-input bg-background text-sm focus:ring-2 focus:ring-primary/20 focus:border-primary"
                                            />
                                            <input
                                                type="text"
                                                placeholder="类型（如：悬疑、喜剧）"
                                                value={newTemplateGenre}
                                                onChange={(e) => setNewTemplateGenre(e.target.value)}
                                                className="h-8 px-2 rounded border border-input bg-background text-sm focus:ring-2 focus:ring-primary/20 focus:border-primary"
                                            />
                                            <input
                                                type="text"
                                                placeholder="基调（如：紧张、温馨）"
                                                value={newTemplateTone}
                                                onChange={(e) => setNewTemplateTone(e.target.value)}
                                                className="h-8 px-2 rounded border border-input bg-background text-sm focus:ring-2 focus:ring-primary/20 focus:border-primary"
                                            />
                                        </div>
                                        <Button
                                            variant="outline"
                                            size="sm"
                                            onClick={handleAddTemplate}
                                            disabled={isAddingTemplate || !newTemplateName.trim()}
                                            className="w-full"
                                        >
                                            {isAddingTemplate ? <Loader2 className="h-3.5 w-3.5 animate-spin mr-1" /> : <Plus className="h-3.5 w-3.5 mr-1" />}
                                            创建模板
                                        </Button>
                                    </div>

                                    {/* Template list */}
                                    {templates.length === 0 ? (
                                        <p className="text-sm text-muted-foreground py-4 text-center">暂无模板</p>
                                    ) : (
                                        <div className="space-y-2">
                                            {templates.map((template) => (
                                                <Card key={template.id} className="p-3">
                                                    <CardContent className="p-0">
                                                        <div className="flex items-start justify-between">
                                                            <div className="flex-1 min-w-0">
                                                                <div className="flex items-center gap-2">
                                                                    <p className="text-sm font-medium">{template.name}</p>
                                                                    {template.genre && (
                                                                        <span className="text-xs px-1.5 py-0.5 rounded bg-primary/10 text-primary">{template.genre}</span>
                                                                    )}
                                                                </div>
                                                                {template.toneGuidance && (
                                                                    <p className="text-xs text-muted-foreground mt-1">{template.toneGuidance}</p>
                                                                )}
                                                            </div>
                                                            <Button
                                                                variant="ghost"
                                                                size="sm"
                                                                onClick={() => handleDeleteTemplate(template.id)}
                                                                disabled={isDeletingTemplateId === template.id}
                                                                className="h-7 w-7 p-0 text-muted-foreground hover:text-destructive"
                                                            >
                                                                {isDeletingTemplateId === template.id ? (
                                                                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                                                                ) : (
                                                                    <Trash2 className="h-3.5 w-3.5" />
                                                                )}
                                                            </Button>
                                                        </div>
                                                    </CardContent>
                                                </Card>
                                            ))}
                                        </div>
                                    )}
                                </div>
                            </TabsContent>

                            {/* Assets Tab */}
                            <TabsContent value="assets" className="space-y-4 mt-0">
                                <div className="p-4 rounded-xl bg-card/50 border">
                                    <div className="flex items-center justify-between mb-3">
                                        <div className="flex items-center gap-2">
                                            <Users className="h-4 w-4 text-muted-foreground" />
                                            <h3 className="text-sm font-medium">系列角色 ({characters.length})</h3>
                                        </div>
                                        <div className="flex gap-2">
                                            <input
                                                type="text"
                                                placeholder="输入角色名称..."
                                                value={newCharacterName}
                                                onChange={(e) => setNewCharacterName(e.target.value)}
                                                onKeyDown={(e) => e.key === "Enter" && handleAddCharacter()}
                                                className="flex-1 h-8 px-2 rounded border border-input bg-background text-sm focus:ring-2 focus:ring-primary/20 focus:border-primary"
                                            />
                                            <Button
                                                variant="outline"
                                                size="sm"
                                                onClick={handleAddCharacter}
                                                disabled={isAddingCharacter || !newCharacterName.trim()}
                                            >
                                                {isAddingCharacter ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Plus className="h-3.5 w-3.5" />}
                                            </Button>
                                        </div>
                                    </div>
                                    {characters.length === 0 ? (
                                        <p className="text-sm text-muted-foreground py-4 text-center">暂无角色</p>
                                    ) : (
                                        <div className="grid grid-cols-2 gap-2">
                                            {characters.map((char) => (
                                                <Card
                                                    key={char.id}
                                                    className="p-2 cursor-pointer hover:bg-muted/50 transition-colors"
                                                    onClick={() => {
                                                        setSelectedAssetType("character");
                                                        setSelectedAssetId(char.id);
                                                    }}
                                                >
                                                    <CardContent className="p-0 flex items-center gap-2">
                                                        {char.imageUrl ? (
                                                            <img src={char.thumbnailUrl || char.imageUrl} alt={char.name} className="w-10 h-10 rounded object-cover" />
                                                        ) : (
                                                            <div className="w-10 h-10 rounded bg-muted flex items-center justify-center">
                                                                <Users className="h-4 w-4 text-muted-foreground" />
                                                            </div>
                                                        )}
                                                        <div className="flex-1 min-w-0">
                                                            <p className="text-sm font-medium truncate">{char.name}</p>
                                                            <p className="text-xs text-muted-foreground truncate">{char.storyRole || char.profession || "角色"}</p>
                                                        </div>
                                                    </CardContent>
                                                </Card>
                                            ))}
                                        </div>
                                    )}
                                </div>

                                <div className="p-4 rounded-xl bg-card/50 border">
                                    <div className="flex items-center justify-between mb-3">
                                        <div className="flex items-center gap-2">
                                            <MapPin className="h-4 w-4 text-muted-foreground" />
                                            <h3 className="text-sm font-medium">系列场景 ({locations.length})</h3>
                                        </div>
                                        <div className="flex gap-2">
                                            <input
                                                type="text"
                                                placeholder="输入场景名称..."
                                                value={newLocationName}
                                                onChange={(e) => setNewLocationName(e.target.value)}
                                                onKeyDown={(e) => e.key === "Enter" && handleAddLocation()}
                                                className="flex-1 h-8 px-2 rounded border border-input bg-background text-sm focus:ring-2 focus:ring-primary/20 focus:border-primary"
                                            />
                                            <Button
                                                variant="outline"
                                                size="sm"
                                                onClick={handleAddLocation}
                                                disabled={isAddingLocation || !newLocationName.trim()}
                                            >
                                                {isAddingLocation ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Plus className="h-3.5 w-3.5" />}
                                            </Button>
                                        </div>
                                    </div>
                                    {locations.length === 0 ? (
                                        <p className="text-sm text-muted-foreground py-4 text-center">暂无场景</p>
                                    ) : (
                                        <div className="grid grid-cols-2 gap-2">
                                            {locations.map((loc) => (
                                                <Card
                                                    key={loc.id}
                                                    className="p-2 cursor-pointer hover:bg-muted/50 transition-colors"
                                                    onClick={() => {
                                                        setSelectedAssetType("location");
                                                        setSelectedAssetId(loc.id);
                                                    }}
                                                >
                                                    <CardContent className="p-0 flex items-center gap-2">
                                                        {loc.imageUrl ? (
                                                            <img src={loc.thumbnailUrl || loc.imageUrl} alt={loc.name} className="w-10 h-10 rounded object-cover" />
                                                        ) : (
                                                            <div className="w-10 h-10 rounded bg-muted flex items-center justify-center">
                                                                <MapPin className="h-4 w-4 text-muted-foreground" />
                                                            </div>
                                                        )}
                                                        <div className="flex-1 min-w-0">
                                                            <p className="text-sm font-medium truncate">{loc.name}</p>
                                                            <p className="text-xs text-muted-foreground truncate">{loc.setting || "场景"}</p>
                                                        </div>
                                                    </CardContent>
                                                </Card>
                                            ))}
                                        </div>
                                    )}
                                </div>

                                {/* Danger Zone */}
                                <div className="p-4 rounded-xl bg-red-50/50 dark:bg-red-900/10 border border-red-200 dark:border-red-900">
                                    <div className="flex items-center gap-2 mb-3">
                                        <AlertTriangle className="h-4 w-4 text-red-600 dark:text-red-400" />
                                        <h3 className="text-xs font-medium text-red-600 dark:text-red-400 uppercase tracking-wide">危险区域</h3>
                                    </div>
                                    <div className="flex items-center justify-between">
                                        <div>
                                            <p className="text-sm font-medium text-red-800 dark:text-red-300">删除系列</p>
                                            <p className="text-xs text-red-600/80 dark:text-red-400/80 mt-0.5">删除系列及所有关联的角色和场景</p>
                                        </div>
                                        <Button variant="destructive" size="sm" onClick={() => setIsDeleteDialogOpen(true)}>
                                            <Trash2 className="h-3.5 w-3.5 mr-1" />
                                            删除
                                        </Button>
                                    </div>
                                </div>
                            </TabsContent>
                        </Tabs>
                    </div>
                </PageContainer>
            </main>

            {/* Sticky Save Bar */}
            <div className="sticky bottom-0 border-t bg-background/95 backdrop-blur-sm">
                <PageContainer>
                    <div className="py-3 flex items-center justify-between">
                        <div className="flex items-center gap-2">
                            {hasChanges && (
                                <>
                                    <span className="flex items-center gap-1.5 text-xs text-amber-600">
                                        <span className="w-1.5 h-1.5 rounded-full bg-amber-500 animate-pulse" />
                                        有未保存的更改
                                    </span>
                                    <button onClick={() => setHasChanges(false)} className="text-xs text-muted-foreground hover:text-foreground ml-2">放弃</button>
                                </>
                            )}
                        </div>
                        <Button onClick={handleSave} disabled={isSaving || !hasChanges} size="sm" className="min-w-[100px]">
                            {isSaving ? <><Loader2 className="mr-1.5 h-3.5 w-3.5 animate-spin" />保存中</> : <><Save className="mr-1.5 h-3.5 w-3.5" />保存</>}
                        </Button>
                    </div>
                </PageContainer>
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

            <SeriesAssetDetailModal
                seriesId={seriesId}
                assetType={selectedAssetType}
                assetId={selectedAssetId}
                onClose={() => setSelectedAssetId(null)}
            />
        </div>
    );
}
