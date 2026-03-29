"use client";

import Link from "next/link";
import { useMemo, useState, useEffect } from "react";
import { Button, Input } from "@/components/ui";
import { Sparkles, Loader2, AlertCircle, ArrowLeft, Wand2 } from "lucide-react";

import { useNewEpisodeForm } from "@/hooks/useNewEpisodeForm";
import { EpisodeModeSelector } from "@/components/episode/EpisodeModeSelector";
import { SeriesSelector } from "@/components/episode/SeriesSelector";
import { VisualStyleSection } from "@/components/episode/VisualStyleSection";
import { GenerationConfigSection } from "@/components/episode/GenerationConfigSection";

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
        panelingStrategy,
        setPanelingStrategy,
        stylePreset,
        setStylePreset,
        styleDetail,
        setStyleDetail,
        targetDuration,
        setTargetDuration,
        editingBuffer,
        setEditingBuffer,
        isTargetDurationLocked,
        isPanelingStrategyLocked,
        videoMode,
        setVideoMode,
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
            <header className="sticky top-0 z-50 border-b bg-background/95 backdrop-blur-sm">
                <div className="max-w-5xl mx-auto px-4 h-11 flex items-center gap-2">
                    <Link href="/" className="p-1.5 -ml-1.5 rounded hover:bg-muted transition-colors">
                        <ArrowLeft className="h-4 w-4 text-muted-foreground" />
                    </Link>
                    <div className="flex items-center gap-2">
                        <Wand2 className="h-4 w-4 text-primary" />
                        <h1 className="text-sm font-semibold">创建新剧集</h1>
                    </div>
                </div>
            </header>

            <main className="py-4 pb-16">
                <div className="max-w-5xl mx-auto px-4">
                    <form onSubmit={handleSubmit} className="space-y-4">
                        {error && (
                            <div className="p-3 rounded-lg bg-red-50 dark:bg-red-900/20 border border-red-200 dark:border-red-800 flex items-start gap-2">
                                <AlertCircle className="h-4 w-4 text-red-600 dark:text-red-400 shrink-0 mt-0.5" />
                                <div>
                                    <p className="text-sm font-medium text-red-800 dark:text-red-300">创建失败</p>
                                    <p className="text-xs text-red-600 dark:text-red-400 mt-0.5">{error}</p>
                                </div>
                            </div>
                        )}

                        {/* Episode Mode + Basic Info */}
                        <div className="grid grid-cols-[280px,1fr] gap-4">
                            <div>
                                <EpisodeModeSelector mode={episodeMode} onModeChange={handleModeChange} />
                                {episodeMode === "series" && (
                                    <SeriesSelector
                                        seriesList={seriesList}
                                        seriesId={seriesId}
                                        onSeriesChange={setSeriesId}
                                        episodeNumber={episodeNumber}
                                        onEpisodeNumberChange={setEpisodeNumber}
                                        episodeConflict={episodeConflict}
                                        isCheckingEpisode={isCheckingEpisode}
                                        suggestedEpisodeNumber={suggestedEpisodeNumber}
                                        disabled={isLoading || isLoadingSeries}
                                    />
                                )}
                            </div>

                            {/* Basic Info */}
                            <div className="space-y-2">
                                <label className="text-xs font-medium text-muted-foreground uppercase tracking-wider">基本信息</label>
                                <div className="space-y-2">
                                    <Input
                                        value={name}
                                        onChange={(e) => setName(e.target.value)}
                                        placeholder="剧集名称 *"
                                        required
                                        maxLength={100}
                                        disabled={isLoading}
                                        className="h-8 text-sm"
                                    />
                                    <textarea
                                        value={description}
                                        onChange={(e) => setDescription(e.target.value)}
                                        placeholder="简介（可选）"
                                        maxLength={500}
                                        disabled={isLoading}
                                        rows={3}
                                        className="w-full p-2 rounded border bg-background text-xs resize-none focus:ring-1 focus:ring-primary/30"
                                    />
                                </div>
                            </div>
                        </div>

                        {/* Visual Style */}
                        <div className="space-y-2">
                            <label className="text-xs font-medium text-muted-foreground uppercase tracking-wider">视觉风格</label>
                            <VisualStyleSection
                                isSeriesInherited={isSeriesSelected}
                                representationType={representationType}
                                onRepresentationTypeChange={handleRepresentationTypeChange}
                                stylePreset={stylePreset}
                                onStylePresetChange={setStylePreset}
                                styleDetail={styleDetail}
                                onStyleDetailChange={setStyleDetail}
                                disabled={isLoading}
                            />
                        </div>

                        {/* Generation Config */}
                        <div className="space-y-2">
                            <label className="text-xs font-medium text-muted-foreground uppercase tracking-wider">生成配置</label>
                            <GenerationConfigSection
                                isSeriesInherited={isSeriesSelected}
                                panelingStrategy={panelingStrategy}
                                onPanelingStrategyChange={setPanelingStrategy}
                                isPanelingStrategyLocked={isPanelingStrategyLocked}
                                targetDuration={targetDuration}
                                onTargetDurationChange={setTargetDuration}
                                isTargetDurationLocked={isTargetDurationLocked}
                                editingBuffer={editingBuffer}
                                onEditingBufferChange={setEditingBuffer}
                                videoMode={videoMode}
                                onVideoModeChange={setVideoMode}
                                ttsModel={ttsModel}
                                onTtsModelChange={setTtsModel}
                                imageGenModel={imageGenModel}
                                onImageGenModelChange={setImageGenModel}
                                disabled={isLoading}
                            />
                        </div>
                    </form>
                </div>
            </main>

            {/* Fixed Bottom Bar */}
            <div className="fixed bottom-0 inset-x-0 z-50 border-t bg-background/95 backdrop-blur-sm">
                <div className="max-w-5xl mx-auto px-4 py-2 flex items-center justify-between">
                    <Link href="/">
                        <Button type="button" variant="ghost" size="sm" disabled={isLoading}>
                            取消
                        </Button>
                    </Link>
                    <div className="flex items-center gap-3">
                        {!canSubmit && episodeMode === "series" && (
                            <span className="text-xs text-muted-foreground">请选择系列</span>
                        )}
                        <Button
                            type="submit"
                            onClick={(e) => {
                                e.preventDefault();
                                const form = document.querySelector('form');
                                if (form) form.requestSubmit();
                            }}
                            disabled={isLoading || !canSubmit}
                            size="sm"
                            className="min-w-[120px]"
                        >
                            {isLoading ? (
                                <><Loader2 className="mr-2 h-3.5 w-3.5 animate-spin" />创建中...</>
                            ) : (
                                <><Sparkles className="mr-2 h-3.5 w-3.5" />开始创作</>
                            )}
                        </Button>
                    </div>
                </div>
            </div>
        </div>
    );
}
