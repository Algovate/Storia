"use client";

import Link from "next/link";
import { useMemo, useState, useEffect } from "react";
import { Button, Input, SwitchRow, LockedBadge } from "@/components/ui";
import { REPRESENTATION_TYPES, STYLE_PRESET_CATALOG, type RepresentationType } from "@/lib/style/profiles";
import {
    Sparkles,
    Loader2,
    AlertCircle,
    ArrowLeft,
    Clock,
    Volume2,
    Image,
    Wand2,
    Palette,
    Film,
    Layers,
    ChevronDown,
    Orbit,
    ShieldCheck,
    ScrollText,
    Laugh,
} from "lucide-react";
import { cn } from "@/lib/infra/utils";

import { useNewEpisodeForm } from "@/hooks/useNewEpisodeForm";
import { DURATION_OPTIONS, TTS_OPTIONS, IMAGE_GEN_OPTIONS } from "@/lib/episode/formConfig";

export default function NewEpisodePage() {
    const {
        isLoading,
        error,
        isValid,
        name,
        setName,
        description,
        setDescription,
        seriesList,
        isLoadingSeries,
        seriesId,
        setSeriesId,
        episodeNumber,
        setEpisodeNumber,
        episodeConflict,
        isCheckingEpisode,
        suggestedEpisodeNumber,
        ttsModel,
        setTtsModel,
        imageGenModel,
        setImageGenModel,
        representationType,
        handleRepresentationTypeChange,
        stylePreset,
        setStylePreset,
        styleDetail,
        setStyleDetail,
        targetDuration,
        setTargetDuration,
        editingBuffer,
        setEditingBuffer,
        isTargetDurationLocked,
        sandiaoMode,
        setSandiaoMode,
        handleSubmit,
    } = useNewEpisodeForm();

    const [episodeMode, setEpisodeMode] = useState<"standalone" | "series">(seriesId ? "series" : "standalone");

    useEffect(() => {
        if (seriesId && episodeMode !== "series") {
            setEpisodeMode("series");
        }
    }, [seriesId, episodeMode]);

    const selectedSeries = useMemo(
        () => seriesList.find((series) => series.id === seriesId) || null,
        [seriesList, seriesId]
    );
    const isSeriesSelected = episodeMode === "series" && Boolean(selectedSeries);

    const representationLabel = useMemo(() => {
        const match = REPRESENTATION_TYPES.find((type) => type.value === representationType);
        return match?.label || "未设置";
    }, [representationType]);

    const stylePresetLabel = useMemo(() => {
        const catalog = STYLE_PRESET_CATALOG[representationType];
        const match = catalog?.find((preset) => preset.id === stylePreset);
        return match?.label || "未设置";
    }, [representationType, stylePreset]);

    const ttsLabel = useMemo(() => {
        const match = TTS_OPTIONS.find((opt) => opt.value === ttsModel);
        return match?.label || "默认";
    }, [ttsModel]);

    const imageGenLabel = useMemo(() => {
        const match = IMAGE_GEN_OPTIONS.find((opt) => opt.value === imageGenModel);
        return match?.label || "默认";
    }, [imageGenModel]);

    const inheritedVisualFields = useMemo(
        () => [
            { id: "representation", label: "表现类型", value: representationLabel },
            { id: "stylePreset", label: "风格预设", value: stylePresetLabel },
            { id: "styleDetail", label: "细节描述", value: styleDetail || "暂无" },
            { id: "sandiao", label: "沙雕漫模式", value: sandiaoMode ? "已开启" : "未开启" },
        ],
        [representationLabel, stylePresetLabel, styleDetail, sandiaoMode]
    );

    const canSubmit = isValid && (episodeMode === "standalone" || Boolean(seriesId)) && !episodeConflict;

    const handleModeChange = (mode: "standalone" | "series") => {
        setEpisodeMode(mode);
        if (mode === "standalone") {
            setSeriesId(null);
            setEpisodeNumber(null);
        } else if (!seriesId && seriesList.length === 1) {
            setSeriesId(seriesList[0].id);
        }
    };

    return (
        <div className="min-h-screen bg-background">
            <header className="sticky top-0 z-50 border-b bg-background/80 backdrop-blur">
                <div className="max-w-6xl mx-auto px-6 h-14 flex items-center gap-3">
                    <Link href="/" className="p-2 -ml-2 rounded-lg hover:bg-muted transition-colors group">
                        <ArrowLeft className="h-5 w-5 text-muted-foreground group-hover:text-foreground transition-colors" />
                    </Link>
                    <div className="flex items-center gap-3">
                        <div className="p-2 rounded-lg bg-primary/10 border border-primary/15">
                            <Wand2 className="h-4.5 w-4.5 text-primary" />
                        </div>
                        <div>
                            <h1 className="text-lg font-semibold">创建新剧集</h1>
                            <p className="text-xs text-muted-foreground">选择系列或独立剧集，快速开始</p>
                        </div>
                    </div>
                </div>
            </header>

            <main className="py-6 pb-24">
                <div className="max-w-6xl mx-auto px-6">
                    <form onSubmit={handleSubmit} className="space-y-6">
                        {error && (
                            <div className="p-4 rounded-2xl bg-red-50 dark:bg-red-900/20 border border-red-200 dark:border-red-800 flex items-start gap-3">
                                <AlertCircle className="h-5 w-5 text-red-600 dark:text-red-400 shrink-0 mt-0.5" />
                                <div>
                                    <p className="text-sm font-medium text-red-800 dark:text-red-300">创建失败</p>
                                    <p className="text-sm text-red-600 dark:text-red-400 mt-0.5">{error}</p>
                                </div>
                            </div>
                        )}

                        <div className="grid gap-6 lg:grid-cols-[1.05fr,0.95fr]">
                            <div className="space-y-6">
                                <section className="space-y-4">
                                    <div className="flex items-center gap-2">
                                        <Layers className="h-4 w-4 text-primary" />
                                        <h2 className="text-sm font-semibold tracking-wide">剧集模式</h2>
                                    </div>

                                    <div className="grid gap-3 md:grid-cols-2">
                                        <button
                                            type="button"
                                            onClick={() => handleModeChange("series")}
                                            className={cn(
                                                "rounded-xl border p-4 text-left transition-all",
                                                episodeMode === "series"
                                                    ? "border-primary/40 bg-primary/5"
                                                    : "border-border/60 bg-card/60 hover:bg-card"
                                            )}
                                        >
                                            <div className="flex items-center gap-2 text-sm font-semibold">
                                                <Orbit className="h-4 w-4 text-primary" />
                                                系列剧集
                                            </div>
                                            <p className="mt-1 text-xs text-muted-foreground">
                                                继承系列设定，适合连续创作。
                                            </p>
                                        </button>

                                        <button
                                            type="button"
                                            onClick={() => handleModeChange("standalone")}
                                            className={cn(
                                                "rounded-xl border p-4 text-left transition-all",
                                                episodeMode === "standalone"
                                                    ? "border-primary/40 bg-primary/5"
                                                    : "border-border/60 bg-card/60 hover:bg-card"
                                            )}
                                        >
                                            <div className="flex items-center gap-2 text-sm font-semibold">
                                                <ScrollText className="h-4 w-4 text-primary" />
                                                独立剧集
                                            </div>
                                            <p className="mt-1 text-xs text-muted-foreground">
                                                不依赖系列，适合快速试验。
                                            </p>
                                        </button>
                                    </div>

                                    {episodeMode === "series" && (
                                        <div className="p-4 rounded-xl border border-primary/20 bg-card/60 space-y-3">
                                            <div className="grid gap-3 md:grid-cols-[1.2fr,0.6fr]">
                                                <div className="space-y-2">
                                                    <label className="text-sm font-medium">选择系列</label>
                                                    <div className="relative">
                                                        <select
                                                            value={seriesId || ""}
                                                            onChange={(e) => setSeriesId(e.target.value || null)}
                                                            disabled={isLoading || isLoadingSeries}
                                                            className="w-full h-10 px-3 pr-9 rounded-lg border border-border/70 bg-background text-sm focus:bg-background focus:ring-2 focus:ring-primary/20 focus:border-primary/40 transition-all appearance-none cursor-pointer"
                                                        >
                                                            <option value="">请选择系列</option>
                                                            {seriesList.map((series) => (
                                                                <option key={series.id} value={series.id}>
                                                                    {series.name}
                                                                </option>
                                                            ))}
                                                        </select>
                                                        <ChevronDown className="absolute right-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground pointer-events-none" />
                                                    </div>
                                                </div>

                                                <div className="space-y-2">
                                                    <label className="text-sm font-medium">剧集编号</label>
                                                    <Input
                                                        type="number"
                                                        min={1}
                                                        value={episodeNumber || ""}
                                                        onChange={(e) => setEpisodeNumber(e.target.value ? parseInt(e.target.value) : null)}
                                                        placeholder="如：1"
                                                        disabled={isLoading || !seriesId}
                                                        className="h-10 rounded-lg border-border/70 bg-background focus:bg-background"
                                                    />
                                                    {seriesId && (
                                                        <div className="flex items-center gap-2 text-xs">
                                                            <p className={cn(
                                                                "text-xs",
                                                                episodeConflict ? "text-red-600" : "text-muted-foreground"
                                                            )}>
                                                                {isCheckingEpisode
                                                                    ? "正在检查编号..."
                                                                    : episodeConflict
                                                                        ? "该编号已被占用"
                                                                        : "编号可用"}
                                                            </p>
                                                            {suggestedEpisodeNumber && (
                                                                <button
                                                                    type="button"
                                                                    onClick={() => setEpisodeNumber(suggestedEpisodeNumber)}
                                                                    className="rounded-full border border-border/60 px-2 py-0.5 text-[11px] text-muted-foreground hover:text-foreground hover:bg-muted transition-colors"
                                                                >
                                                                    建议：{suggestedEpisodeNumber}
                                                                </button>
                                                            )}
                                                        </div>
                                                    )}
                                                </div>
                                            </div>

                                            {seriesList.length === 0 && !isLoadingSeries && (
                                                <div className="flex items-center justify-between rounded-lg border border-dashed border-border/60 bg-background/60 px-3 py-2 text-xs text-muted-foreground">
                                                    <span>还没有系列，先创建一个。</span>
                                                    <Link href="/">
                                                        <Button size="sm" variant="outline">创建系列</Button>
                                                    </Link>
                                                </div>
                                            )}

                                            {seriesId && selectedSeries?.description && (
                                                <p className="text-xs text-muted-foreground">
                                                    {selectedSeries.description}
                                                </p>
                                            )}
                                        </div>
                                    )}
                                </section>

                                <section className="space-y-4">
                                    <div className="flex items-center gap-2">
                                        <Sparkles className="h-4 w-4 text-primary" />
                                        <h2 className="text-sm font-semibold tracking-wide">基本信息</h2>
                                    </div>

                                    <div className="p-5 rounded-2xl bg-card/60 backdrop-blur-sm border border-border/50 shadow-lg shadow-black/5 space-y-4">
                                        <div className="space-y-2">
                                            <label className="text-sm font-medium">
                                                剧集名称 <span className="text-red-500">*</span>
                                            </label>
                                            <Input
                                                value={name}
                                                onChange={(e) => setName(e.target.value)}
                                                placeholder="给你的作品起个名字..."
                                                required
                                                maxLength={100}
                                                disabled={isLoading}
                                                className="h-10 text-sm rounded-lg border-border/60 bg-background focus:bg-background transition-colors"
                                            />
                                        </div>

                                        <div className="space-y-2">
                                            <label className="text-sm font-medium text-muted-foreground">
                                                简介 <span className="text-xs">(可选)</span>
                                            </label>
                                            <textarea
                                                value={description}
                                                onChange={(e) => setDescription(e.target.value)}
                                                placeholder="简单描述你想创作的故事..."
                                                maxLength={500}
                                                disabled={isLoading}
                                                rows={3}
                                                className="w-full p-3 rounded-lg border border-border/60 bg-background text-sm focus:bg-background focus:ring-2 focus:ring-primary/20 focus:border-primary/40 transition-all resize-none"
                                            />
                                        </div>
                                    </div>
                                </section>
                            </div>

                            <div className="space-y-6">
                                <section className="space-y-4">
                                    <div className="flex items-center gap-2">
                                        <Palette className="h-4 w-4 text-primary" />
                                        <h2 className="text-sm font-semibold tracking-wide">视觉风格</h2>
                                    </div>

                                    {isSeriesSelected ? (
                                        <div className="space-y-3 rounded-2xl border border-border/60 bg-card/70 p-4 shadow-[0_20px_40px_rgba(15,23,42,0.08)]">
                                            <div className="flex flex-col space-y-1">
                                                <div className="flex items-center gap-2 text-sm font-semibold text-foreground">
                                                    <ShieldCheck className="h-4 w-4 text-primary" />
                                                    已继承系列视觉设定
                                                </div>
                                                <p className="text-[11px] text-muted-foreground">
                                                    视觉呈现由系列设定统一管理，无法在本次创建中调整。
                                                </p>
                                            </div>
                                            <div className="grid grid-cols-2 gap-3 text-xs text-muted-foreground sm:grid-cols-4">
                                                {inheritedVisualFields.map((field) => (
                                                    <div
                                                        key={field.id}
                                                        className="relative flex h-28 flex-col justify-between rounded-2xl border border-border/70 bg-gradient-to-br from-slate-50 to-white/90 px-4 pt-3 pb-4 shadow-sm transition hover:border-primary/40"
                                                    >
                                                        <div className="flex items-center justify-between text-[11px] font-semibold uppercase tracking-[0.2em] text-muted-foreground/60">
                                                            <span className="leading-none">{field.label}</span>
                                                            <LockedBadge className="border-amber-500/30 bg-amber-500/10 text-amber-600" />
                                                        </div>
                                                        <p className="text-lg font-semibold text-foreground leading-snug">
                                                            {field.value}
                                                        </p>
                                                    </div>
                                                ))}
                                            </div>
                                        </div>
                                    ) : (
                                        <div className="p-5 rounded-2xl bg-card/60 backdrop-blur-sm border border-border/50 shadow-lg shadow-black/5 space-y-5">
                                            <div className="space-y-3">
                                                <label className="text-sm font-medium">表现类型</label>
                                                <div className="grid grid-cols-3 sm:grid-cols-5 gap-2">
                                                    {REPRESENTATION_TYPES.map((type) => (
                                                        <button
                                                            key={type.value}
                                                            type="button"
                                                            onClick={() => handleRepresentationTypeChange(type.value as RepresentationType)}
                                                            className={cn(
                                                                "py-2 px-3 rounded-lg text-sm font-medium transition-all duration-200",
                                                                "hover:scale-[1.02] active:scale-[0.98]",
                                                                representationType === type.value
                                                                    ? "bg-primary text-primary-foreground shadow-sm"
                                                                    : "bg-muted/50 hover:bg-muted text-foreground"
                                                            )}
                                                        >
                                                            {type.label}
                                                        </button>
                                                    ))}
                                                </div>
                                            </div>

                                            <div className="space-y-3">
                                                <label className="text-sm font-medium text-muted-foreground">风格预设 <span className="text-xs">(可选)</span></label>
                                                <div className="flex flex-wrap gap-2">
                                                    {STYLE_PRESET_CATALOG[representationType].map((preset) => (
                                                        <button
                                                            key={preset.id}
                                                            type="button"
                                                            onClick={() => setStylePreset(stylePreset === preset.id ? null : preset.id)}
                                                            className={cn(
                                                                "px-3 py-1.5 rounded-full text-sm font-medium transition-all duration-200",
                                                                "hover:scale-[1.02] active:scale-[0.98]",
                                                                stylePreset === preset.id
                                                                    ? "bg-primary/15 text-primary border border-primary/30"
                                                                    : "bg-muted/30 hover:bg-muted/50 text-muted-foreground hover:text-foreground border border-transparent"
                                                            )}
                                                        >
                                                            {preset.label}
                                                        </button>
                                                    ))}
                                                </div>
                                            </div>

                                            <div className="space-y-2">
                                                <label className="text-sm font-medium text-muted-foreground">
                                                    细节描述 <span className="text-xs">(可选)</span>
                                                </label>
                                                <Input
                                                    value={styleDetail}
                                                    onChange={(e) => setStyleDetail(e.target.value)}
                                                    placeholder="如：复古色调、赛博朋克光效..."
                                                    disabled={isLoading}
                                                    className="h-10 rounded-lg border-border/60 bg-background focus:bg-background"
                                                />
                                            </div>

                                            <SwitchRow
                                                icon={Laugh}
                                                label="沙雕漫模式（长条 9–12 格）"
                                                description={representationType === "comic" ? "默认按长条节奏解析分镜" : "仅漫画可用"}
                                                checked={sandiaoMode}
                                                onCheckedChange={(checked) => {
                                                    if (representationType !== "comic") return;
                                                    setSandiaoMode(checked);
                                                }}
                                            />
                                        </div>
                                    )}
                                </section>

                                <section className="space-y-4">
                                    <div className="flex items-center gap-2">
                                        <Film className="h-4 w-4 text-primary" />
                                        <h2 className="text-sm font-semibold tracking-wide">生成配置</h2>
                                    </div>

                                    <div className="p-5 rounded-2xl bg-card/60 backdrop-blur-sm border border-border/50 shadow-lg shadow-black/5 space-y-5">
                                        <div className="space-y-3">
                                            <div className="flex items-center gap-2">
                                                <Clock className="h-4 w-4 text-muted-foreground" />
                                                <label className="text-sm font-medium">目标时长</label>
                                                {isSeriesSelected && isTargetDurationLocked && (
                                                    <LockedBadge className="border-amber-500/30 bg-amber-500/10 text-amber-600" />
                                                )}
                                            </div>
                                            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                                                {DURATION_OPTIONS.map((opt) => (
                                                    <button
                                                        key={opt.value}
                                                        type="button"
                                                        onClick={() => !isTargetDurationLocked && setTargetDuration(opt.value)}
                                                        disabled={isTargetDurationLocked}
                                                        className={cn(
                                                            "relative p-3 rounded-xl text-left transition-all duration-200",
                                                            isTargetDurationLocked
                                                                ? "opacity-60 cursor-not-allowed"
                                                                : "hover:scale-[1.01] active:scale-[0.99]",
                                                            targetDuration === opt.value
                                                                ? "bg-primary/10 border border-primary/20"
                                                                : "bg-muted/30 hover:bg-muted/50 border border-transparent"
                                                        )}
                                                    >
                                                        {opt.badge && (
                                                            <span className={cn(
                                                                "absolute top-2 right-2 text-[10px] px-2 py-0.5 rounded-full font-medium",
                                                                targetDuration === opt.value
                                                                    ? "bg-primary/15 text-primary"
                                                                    : "bg-muted text-muted-foreground"
                                                            )}>
                                                                {opt.badge}
                                                            </span>
                                                        )}
                                                        <div className="text-sm font-semibold">{opt.label}</div>
                                                        <div className="text-[11px] text-muted-foreground mt-0.5">{opt.sublabel}</div>
                                                    </button>
                                                ))}
                                            </div>
                                            <div className="text-xs text-muted-foreground">
                                                当前设置: {targetDuration} 秒 ({(parseInt(targetDuration) / 60).toFixed(1)} 分钟)
                                            </div>
                                            {isSeriesSelected && isTargetDurationLocked && (
                                                <p className="text-xs text-amber-600 dark:text-amber-400">
                                                    该系列已锁定目标时长，无法修改
                                                </p>
                                            )}
                                        </div>

                                        <div className="space-y-3">
                                            <div className="flex items-center gap-2">
                                                <Film className="h-4 w-4 text-muted-foreground" />
                                                <label className="text-sm font-medium">剪辑缓冲</label>
                                                <span className="text-xs text-muted-foreground">(后期素材倍数)</span>
                                            </div>
                                            <div className="flex items-center gap-3">
                                                <Input
                                                    type="number"
                                                    min={1.0}
                                                    max={3.0}
                                                    step={0.1}
                                                    value={editingBuffer}
                                                    onChange={(e) => setEditingBuffer(parseFloat(e.target.value) || 1.0)}
                                                    disabled={isLoading}
                                                    className="h-10 w-24 rounded-lg border-border/60 bg-background focus:bg-background"
                                                />
                                                <span className="text-sm text-muted-foreground">
                                                    × (生成 {Math.round(parseInt(targetDuration) * editingBuffer)}s 素材)
                                                </span>
                                            </div>
                                            <div className="text-xs text-muted-foreground">
                                                生成额外素材用于后期剪辑。1.0 = 无缓冲，2.0 = 双倍素材
                                            </div>
                                        </div>

                                        {isSeriesSelected ? (
                                            <div className="space-y-3">
                                                <div className="flex items-center gap-2 text-sm font-semibold">
                                                    <ShieldCheck className="h-4 w-4 text-primary" />
                                                    已继承系列配置
                                                </div>
                                                <div className="grid gap-3 sm:grid-cols-2 text-xs text-muted-foreground">
                                                    <div className="rounded-lg border border-border/60 bg-background/70 p-3">
                                                        <p className="text-[11px] text-muted-foreground">语音合成</p>
                                                        <p className="mt-1 text-sm font-semibold text-foreground">{ttsLabel}</p>
                                                    </div>
                                                    <div className="rounded-lg border border-border/60 bg-background/70 p-3">
                                                        <p className="text-[11px] text-muted-foreground">图像生成</p>
                                                        <p className="mt-1 text-sm font-semibold text-foreground">{imageGenLabel}</p>
                                                    </div>
                                                </div>
                                            </div>
                                        ) : (
                                            <>
                                                <div className="space-y-3">
                                                    <div className="flex items-center gap-2">
                                                        <Volume2 className="h-4 w-4 text-muted-foreground" />
                                                        <label className="text-sm font-medium">语音合成</label>
                                                        <span className="text-xs text-muted-foreground">(创建后不可改)</span>
                                                    </div>
                                                    <div className="grid grid-cols-2 gap-2">
                                                        {TTS_OPTIONS.map((opt) => (
                                                            <button
                                                                key={opt.value}
                                                                type="button"
                                                                onClick={() => setTtsModel(opt.value)}
                                                                className={cn(
                                                                    "flex flex-col items-start p-3 rounded-xl text-left transition-all duration-200",
                                                                    "hover:scale-[1.01] active:scale-[0.99]",
                                                                    ttsModel === opt.value
                                                                        ? "bg-primary/10 border border-primary/20"
                                                                        : "bg-muted/30 hover:bg-muted/50 border border-transparent"
                                                                )}
                                                            >
                                                                <div className="flex items-center gap-2">
                                                                    <span className="text-sm font-semibold">{opt.label}</span>
                                                                    <span className={cn(
                                                                        "text-[10px] px-2 py-0.5 rounded-full font-medium",
                                                                        ttsModel === opt.value
                                                                            ? "bg-primary/15 text-primary"
                                                                            : "bg-muted text-muted-foreground"
                                                                    )}>
                                                                        {opt.badge}
                                                                    </span>
                                                                </div>
                                                                <span className="text-xs text-muted-foreground mt-1">{opt.description}</span>
                                                            </button>
                                                        ))}
                                                    </div>
                                                </div>

                                                <div className="space-y-3">
                                                    <div className="flex items-center gap-2">
                                                        <Image className="h-4 w-4 text-muted-foreground" aria-hidden="true" />
                                                        <label className="text-sm font-medium">图像生成</label>
                                                    </div>
                                                    <div className="grid grid-cols-2 gap-2">
                                                        {IMAGE_GEN_OPTIONS.map((opt) => (
                                                            <button
                                                                key={opt.value}
                                                                type="button"
                                                                onClick={() => setImageGenModel(opt.value)}
                                                                className={cn(
                                                                    "flex flex-col items-start p-3 rounded-xl text-left transition-all duration-200",
                                                                    "hover:scale-[1.01] active:scale-[0.99]",
                                                                    imageGenModel === opt.value
                                                                        ? "bg-primary/10 border border-primary/20"
                                                                        : "bg-muted/30 hover:bg-muted/50 border border-transparent"
                                                                )}
                                                            >
                                                                <div className="flex items-center gap-2">
                                                                    <span className="text-sm font-semibold">{opt.label}</span>
                                                                    <span className={cn(
                                                                        "text-[10px] px-2 py-0.5 rounded-full font-medium",
                                                                        imageGenModel === opt.value
                                                                            ? "bg-primary/15 text-primary"
                                                                            : "bg-muted text-muted-foreground"
                                                                    )}>
                                                                        {opt.badge}
                                                                    </span>
                                                                </div>
                                                                <span className="text-xs text-muted-foreground mt-1">{opt.description}</span>
                                                            </button>
                                                        ))}
                                                    </div>
                                                </div>
                                            </>
                                        )}
                                    </div>
                                </section>
                            </div>
                        </div>
                    </form>
                </div>
            </main>

            <div className="fixed bottom-0 inset-x-0 z-50 border-t bg-background/95 backdrop-blur">
                <div className="max-w-6xl mx-auto px-6 py-3 flex items-center justify-between">
                    <Link href="/">
                        <Button type="button" variant="ghost" size="lg" disabled={isLoading} className="rounded-xl">
                            取消
                        </Button>
                    </Link>
                    <Button
                        type="submit"
                        onClick={(e) => {
                            e.preventDefault();
                            const form = document.querySelector('form');
                            if (form) form.requestSubmit();
                        }}
                        disabled={isLoading || !canSubmit}
                        size="lg"
                        className={cn(
                            "min-w-[140px] rounded-xl font-semibold",
                            "bg-gradient-to-r from-primary to-primary/90 hover:from-primary/90 hover:to-primary",
                            "shadow-lg hover:shadow-xl shadow-primary/20 hover:shadow-primary/30",
                            "transition-all duration-300"
                        )}
                    >
                        {isLoading ? (
                            <><Loader2 className="mr-2 h-4 w-4 animate-spin" />创建中...</>
                        ) : (
                            <><Sparkles className="mr-2 h-4 w-4" />开始创作</>
                        )}
                    </Button>
                    {!canSubmit && episodeMode === "series" && (
                        <span className="text-xs text-muted-foreground">
                            请选择系列
                        </span>
                    )}
                </div>
            </div>
        </div>
    );
}
