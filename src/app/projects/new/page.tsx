"use client";

import Link from "next/link";
import { Button, Input } from "@/components/ui";
import { REPRESENTATION_TYPES, STYLE_PRESET_CATALOG, type RepresentationType } from "@/lib/styleProfiles";
import { Sparkles, Loader2, AlertCircle, ArrowLeft, Clock, Volume2, Image, Wand2, Palette, Film, Layers, ChevronDown } from "lucide-react";
import { cn } from "@/lib/utils";

import { useNewProjectForm } from "@/hooks/useNewProjectForm";
import { DURATION_OPTIONS, TTS_OPTIONS, IMAGE_GEN_OPTIONS } from "@/lib/projectFormConfig";

export default function NewProjectPage() {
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
        handleSubmit,
    } = useNewProjectForm();

    return (
        <div className="min-h-screen bg-gradient-to-br from-background via-background to-primary/5">
            {/* Animated Background Elements */}
            <div className="fixed inset-0 -z-10 overflow-hidden">
                <div className="absolute top-1/4 -left-32 w-64 h-64 bg-primary/10 rounded-full blur-3xl animate-pulse" />
                <div className="absolute bottom-1/4 -right-32 w-96 h-96 bg-purple-500/5 rounded-full blur-3xl animate-pulse delay-1000" />
            </div>

            {/* Header */}
            <header className="sticky top-0 z-50 border-b bg-background/80 backdrop-blur-xl">
                <div className="max-w-3xl mx-auto px-6 h-16 flex items-center gap-4">
                    <Link href="/" className="p-2 -ml-2 rounded-xl hover:bg-muted transition-colors group">
                        <ArrowLeft className="h-5 w-5 text-muted-foreground group-hover:text-foreground transition-colors" />
                    </Link>
                    <div className="flex items-center gap-3">
                        <div className="p-2 rounded-xl bg-gradient-to-br from-primary/20 to-primary/5 shadow-sm">
                            <Wand2 className="h-5 w-5 text-primary" />
                        </div>
                        <div>
                            <h1 className="text-lg font-semibold">创建新项目</h1>
                            <p className="text-xs text-muted-foreground">开始你的 AI 漫画创作之旅</p>
                        </div>
                    </div>
                </div>
            </header>

            {/* Main Content */}
            <main className="py-8 pb-32">
                <div className="max-w-3xl mx-auto px-6">
                    <form onSubmit={handleSubmit} className="space-y-8">
                        {/* Error Alert */}
                        {error && (
                            <div className="p-4 rounded-2xl bg-red-50 dark:bg-red-900/20 border border-red-200 dark:border-red-800 flex items-start gap-3 animate-in fade-in-0 slide-in-from-top-2">
                                <AlertCircle className="h-5 w-5 text-red-600 dark:text-red-400 shrink-0 mt-0.5" />
                                <div>
                                    <p className="text-sm font-medium text-red-800 dark:text-red-300">创建失败</p>
                                    <p className="text-sm text-red-600 dark:text-red-400 mt-0.5">{error}</p>
                                </div>
                            </div>
                        )}

                        {/* Basic Info Section */}
                        <section className="space-y-6">
                            <div className="flex items-center gap-2">
                                <Sparkles className="h-4 w-4 text-primary" />
                                <h2 className="text-sm font-semibold tracking-wide">基本信息</h2>
                            </div>

                            <div className="p-6 rounded-2xl bg-card/50 backdrop-blur-sm border border-border/50 shadow-lg shadow-black/5 space-y-5">
                                <div className="space-y-2">
                                    <label className="text-sm font-medium">
                                        项目名称 <span className="text-red-500">*</span>
                                    </label>
                                    <Input
                                        value={name}
                                        onChange={(e) => setName(e.target.value)}
                                        placeholder="给你的作品起个名字..."
                                        required
                                        maxLength={100}
                                        disabled={isLoading}
                                        className="h-12 text-base rounded-xl border-border/50 bg-background/50 focus:bg-background transition-colors"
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
                                        className="w-full p-4 rounded-xl border border-border/50 bg-background/50 text-sm focus:bg-background focus:ring-2 focus:ring-primary/20 focus:border-primary transition-all resize-none"
                                    />
                                </div>
                            </div>
                        </section>

                        {/* Series Linking Section */}
                        <section className="space-y-6">
                            <div className="flex items-center gap-2">
                                <Layers className="h-4 w-4 text-primary" />
                                <h2 className="text-sm font-semibold tracking-wide">系列关联</h2>
                                <span className="text-xs text-muted-foreground">(可选)</span>
                            </div>

                            <div className="p-6 rounded-2xl bg-card/50 backdrop-blur-sm border border-border/50 shadow-lg shadow-black/5 space-y-5">
                                <div className="space-y-2">
                                    <label className="text-sm font-medium">所属系列</label>
                                    <p className="text-xs text-muted-foreground mb-3">
                                        关联系列后，项目会继承系列的风格设置和角色模板
                                    </p>
                                    <div className="relative">
                                        <select
                                            value={seriesId || ""}
                                            onChange={(e) => setSeriesId(e.target.value || null)}
                                            disabled={isLoading || isLoadingSeries}
                                            className="w-full h-12 px-4 pr-10 rounded-xl border border-border/50 bg-background/50 text-sm focus:bg-background focus:ring-2 focus:ring-primary/20 focus:border-primary transition-all appearance-none cursor-pointer"
                                        >
                                            <option value="">不关联系列（独立项目）</option>
                                            {seriesList.map((series) => (
                                                <option key={series.id} value={series.id}>
                                                    {series.name}
                                                </option>
                                            ))}
                                        </select>
                                        <ChevronDown className="absolute right-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground pointer-events-none" />
                                    </div>
                                </div>

                                {seriesId && (
                                    <div className="space-y-2 animate-in fade-in-0 slide-in-from-top-2">
                                        <label className="text-sm font-medium">剧集编号</label>
                                        <Input
                                            type="number"
                                            min={1}
                                            value={episodeNumber || ""}
                                            onChange={(e) => setEpisodeNumber(e.target.value ? parseInt(e.target.value) : null)}
                                            placeholder="如：1"
                                            disabled={isLoading}
                                            className="h-11 w-32 rounded-xl border-border/50 bg-background/50 focus:bg-background"
                                        />
                                        <p className="text-xs text-muted-foreground">
                                            创建后会自动同步系列的角色和设置
                                        </p>
                                    </div>
                                )}
                            </div>
                        </section>

                        {/* Style Section */}
                        <section className="space-y-6">
                            <div className="flex items-center gap-2">
                                <Palette className="h-4 w-4 text-primary" />
                                <h2 className="text-sm font-semibold tracking-wide">视觉风格</h2>
                            </div>

                            <div className="p-6 rounded-2xl bg-card/50 backdrop-blur-sm border border-border/50 shadow-lg shadow-black/5 space-y-6">
                                {/* Representation Type */}
                                <div className="space-y-3">
                                    <label className="text-sm font-medium">表现类型</label>
                                    <div className="grid grid-cols-5 gap-2">
                                        {REPRESENTATION_TYPES.map((type) => (
                                            <button
                                                key={type.value}
                                                type="button"
                                                onClick={() => handleRepresentationTypeChange(type.value as RepresentationType)}
                                                className={cn(
                                                    "py-2.5 px-3 rounded-xl text-sm font-medium transition-all duration-200",
                                                    "hover:scale-[1.02] active:scale-[0.98]",
                                                    representationType === type.value
                                                        ? "bg-gradient-to-br from-primary to-primary/80 text-primary-foreground shadow-md shadow-primary/20"
                                                        : "bg-muted/50 hover:bg-muted text-foreground"
                                                )}
                                            >
                                                {type.label}
                                            </button>
                                        ))}
                                    </div>
                                </div>

                                {/* Style Presets */}
                                <div className="space-y-3">
                                    <label className="text-sm font-medium text-muted-foreground">风格预设 <span className="text-xs">(可选)</span></label>
                                    <div className="flex flex-wrap gap-2">
                                        {STYLE_PRESET_CATALOG[representationType].map((preset) => (
                                            <button
                                                key={preset.id}
                                                type="button"
                                                onClick={() => setStylePreset(stylePreset === preset.id ? null : preset.id)}
                                                className={cn(
                                                    "px-4 py-2 rounded-full text-sm font-medium transition-all duration-200",
                                                    "hover:scale-[1.02] active:scale-[0.98]",
                                                    stylePreset === preset.id
                                                        ? "bg-primary/15 text-primary border-2 border-primary/30"
                                                        : "bg-muted/30 hover:bg-muted/50 text-muted-foreground hover:text-foreground border-2 border-transparent"
                                                )}
                                            >
                                                {preset.label}
                                            </button>
                                        ))}
                                    </div>
                                </div>

                                {/* Style Detail */}
                                <div className="space-y-2">
                                    <label className="text-sm font-medium text-muted-foreground">
                                        细节描述 <span className="text-xs">(可选)</span>
                                    </label>
                                    <Input
                                        value={styleDetail}
                                        onChange={(e) => setStyleDetail(e.target.value)}
                                        placeholder="如：复古色调、赛博朋克光效..."
                                        disabled={isLoading}
                                        className="h-11 rounded-xl border-border/50 bg-background/50 focus:bg-background"
                                    />
                                </div>
                            </div>
                        </section>

                        {/* Duration & Models Section */}
                        <section className="space-y-6">
                            <div className="flex items-center gap-2">
                                <Film className="h-4 w-4 text-primary" />
                                <h2 className="text-sm font-semibold tracking-wide">生成配置</h2>
                            </div>

                            <div className="p-6 rounded-2xl bg-card/50 backdrop-blur-sm border border-border/50 shadow-lg shadow-black/5 space-y-6">
                                {/* Duration */}
                                <div className="space-y-3">
                                    <div className="flex items-center gap-2">
                                        <Clock className="h-4 w-4 text-muted-foreground" />
                                        <label className="text-sm font-medium">目标时长</label>
                                    </div>
                                    <div className="grid grid-cols-3 gap-3">
                                        {DURATION_OPTIONS.map((opt) => (
                                            <button
                                                key={opt.value}
                                                type="button"
                                                onClick={() => setTargetDuration(opt.value)}
                                                className={cn(
                                                    "relative p-4 rounded-xl text-left transition-all duration-200",
                                                    "hover:scale-[1.01] active:scale-[0.99]",
                                                    targetDuration === opt.value
                                                        ? "bg-gradient-to-br from-primary/10 to-primary/5 border-2 border-primary/30 shadow-md"
                                                        : "bg-muted/30 hover:bg-muted/50 border-2 border-transparent"
                                                )}
                                            >
                                                {opt.badge && (
                                                    <span className={cn(
                                                        "absolute top-2 right-2 text-[10px] px-2 py-0.5 rounded-full font-medium",
                                                        targetDuration === opt.value
                                                            ? "bg-primary/20 text-primary"
                                                            : "bg-muted text-muted-foreground"
                                                    )}>
                                                        {opt.badge}
                                                    </span>
                                                )}
                                                <div className="text-base font-semibold">{opt.label}</div>
                                                <div className="text-xs text-muted-foreground mt-0.5">{opt.sublabel}</div>
                                            </button>
                                        ))}
                                    </div>
                                </div>

                                {/* TTS Model */}
                                <div className="space-y-3">
                                    <div className="flex items-center gap-2">
                                        <Volume2 className="h-4 w-4 text-muted-foreground" />
                                        <label className="text-sm font-medium">语音合成</label>
                                        <span className="text-xs text-muted-foreground">(创建后不可改)</span>
                                    </div>
                                    <div className="grid grid-cols-2 gap-3">
                                        {TTS_OPTIONS.map((opt) => (
                                            <button
                                                key={opt.value}
                                                type="button"
                                                onClick={() => setTtsModel(opt.value)}
                                                className={cn(
                                                    "flex flex-col items-start p-4 rounded-xl text-left transition-all duration-200",
                                                    "hover:scale-[1.01] active:scale-[0.99]",
                                                    ttsModel === opt.value
                                                        ? "bg-gradient-to-br from-primary/10 to-primary/5 border-2 border-primary/30 shadow-md"
                                                        : "bg-muted/30 hover:bg-muted/50 border-2 border-transparent"
                                                )}
                                            >
                                                <div className="flex items-center gap-2">
                                                    <span className="text-sm font-semibold">{opt.label}</span>
                                                    <span className={cn(
                                                        "text-[10px] px-2 py-0.5 rounded-full font-medium",
                                                        ttsModel === opt.value
                                                            ? "bg-primary/20 text-primary"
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

                                {/* Image Gen Model */}
                                <div className="space-y-3">
                                    <div className="flex items-center gap-2">
                                        <Image className="h-4 w-4 text-muted-foreground" />
                                        <label className="text-sm font-medium">图像生成</label>
                                    </div>
                                    <div className="grid grid-cols-2 gap-3">
                                        {IMAGE_GEN_OPTIONS.map((opt) => (
                                            <button
                                                key={opt.value}
                                                type="button"
                                                onClick={() => setImageGenModel(opt.value)}
                                                className={cn(
                                                    "flex flex-col items-start p-4 rounded-xl text-left transition-all duration-200",
                                                    "hover:scale-[1.01] active:scale-[0.99]",
                                                    imageGenModel === opt.value
                                                        ? "bg-gradient-to-br from-primary/10 to-primary/5 border-2 border-primary/30 shadow-md"
                                                        : "bg-muted/30 hover:bg-muted/50 border-2 border-transparent"
                                                )}
                                            >
                                                <div className="flex items-center gap-2">
                                                    <span className="text-sm font-semibold">{opt.label}</span>
                                                    <span className={cn(
                                                        "text-[10px] px-2 py-0.5 rounded-full font-medium",
                                                        imageGenModel === opt.value
                                                            ? "bg-primary/20 text-primary"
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
                            </div>
                        </section>
                    </form>
                </div>
            </main>

            {/* Sticky Footer */}
            <div className="fixed bottom-0 inset-x-0 z-50">
                <div className="bg-gradient-to-t from-background via-background to-transparent h-8" />
                <div className="bg-background/95 backdrop-blur-xl border-t">
                    <div className="max-w-3xl mx-auto px-6 py-4 flex items-center justify-between">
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
                            disabled={isLoading || !isValid}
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
                    </div>
                </div>
            </div>
        </div>
    );
}
