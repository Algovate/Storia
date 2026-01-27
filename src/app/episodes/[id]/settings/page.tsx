"use client";

import { useState, use } from "react";
import { useRouter } from "next/navigation";
import { Button, useToast, ConfirmDialog } from "@/components/ui";
import { EpisodeHeader } from "@/components/episode";
import {
    LayoutDashboard, Palette, FileAudio, AlertTriangle, Loader2
} from "lucide-react";
import { useEpisodeSettings } from "@/hooks/useEpisodeSettings";
import { useEpisodeNameUpdate } from "@/hooks/useEpisodeNameUpdate";
import {
    GeneralTab,
    VisualTab,
    VideoAudioTab,
    DangerTab
} from "@/components/episode/settings";

interface SettingsPageProps {
    params: Promise<{ id: string }>;
}

type SettingsTab = "general" | "visual" | "video_audio" | "assets" | "danger";

const NAV_ITEMS = [
    { id: "general", label: "基本设置", icon: LayoutDashboard, description: "剧集信息与系列关联" },
    { id: "visual", label: "视觉风格", icon: Palette, description: "画面与一致性设置" },
    { id: "video_audio", label: "视听体验", icon: FileAudio, description: "视频生成与配音旁白" },
    { id: "danger", label: "危险区域", icon: AlertTriangle, description: "重置与删除" },
];

export default function SettingsPage({ params }: SettingsPageProps) {
    const { id: episodeId } = use(params);
    const router = useRouter();
    const toast = useToast();

    const { episode, seriesList, linkedSeries, seriesLocks, styleLocks, isLoading, isSaving, isSyncing, hasChanges, formState, updateField, save, discard, syncSeries, updateSeriesLink, refreshEpisode } = useEpisodeSettings(episodeId);

    const { updateName: handleNameUpdate } = useEpisodeNameUpdate({
        episodeId,
        onSuccess: refreshEpisode,
    });

    const [activeTab, setActiveTab] = useState<SettingsTab>("general");
    const [isResetDialogOpen, setIsResetDialogOpen] = useState(false);
    const [isResetting, setIsResetting] = useState(false);

    async function handleResetEpisode() {
        setIsResetting(true);
        try {
            const res = await fetch(`/api/episodes/${episodeId}/reset`, { method: "POST" });
            if (!res.ok) throw new Error("清空剧集失败");
            toast.success("剧集已清空");
            setIsResetDialogOpen(false);
            router.refresh();
            window.location.reload();
        } catch {
            toast.error("清空剧集失败");
        } finally {
            setIsResetting(false);
        }
    }

    if (isLoading) {
        return (
            <div className="min-h-screen flex items-center justify-center bg-background">
                <Loader2 className="h-8 w-8 animate-spin text-primary" />
            </div>
        );
    }

    const navItems = NAV_ITEMS;

    return (
        <div className="h-screen w-full bg-background flex flex-col overflow-hidden">
            <EpisodeHeader
                episodeId={episodeId}
                episodeName={episode?.name}
                seriesId={episode?.seriesId || undefined}
                seriesName={linkedSeries?.name}
                onNameUpdate={handleNameUpdate}
                isUpdating={isSaving}
            />

            <div className="flex-1 overflow-hidden">
                <div className="flex h-full flex-col lg:flex-row">
                    <aside className="border-b border-border/40 bg-background/80 px-4 py-4 lg:w-64 lg:border-b-0 lg:border-r">
                        <div className="mb-4 space-y-1">
                            <p className="text-[10px] uppercase tracking-[0.25em] text-muted-foreground font-semibold">
                                导航
                            </p>
                        </div>
                        <div className="grid gap-2 md:grid-cols-2 lg:grid-cols-1">
                            {navItems.map((item) => {
                                const Icon = item.icon;
                                const isActive = activeTab === item.id;
                                return (
                                    <button
                                        key={item.id}
                                        onClick={() => setActiveTab(item.id as SettingsTab)}
                                        aria-pressed={isActive}
                                        className={`group flex items-center gap-3 rounded-lg border px-3 py-2 text-left transition-all duration-200 ${isActive
                                            ? "border-primary/40 bg-primary/5 shadow-sm"
                                            : "border-transparent hover:bg-muted/50"
                                            }`}
                                    >
                                        <div
                                            className={`flex h-7 w-7 items-center justify-center rounded-md text-xs ${isActive
                                                ? "bg-primary text-primary-foreground"
                                                : "bg-muted text-muted-foreground"
                                                }`}
                                        >
                                            <Icon className="h-3.5 w-3.5" />
                                        </div>
                                        <div className="flex-1 min-w-0">
                                            <p className={`text-sm font-medium ${isActive ? "text-foreground" : "text-muted-foreground group-hover:text-foreground"}`}>
                                                {item.label}
                                            </p>
                                        </div>
                                    </button>
                                );
                            })}
                        </div>
                    </aside>

                    <main className="flex-1 overflow-y-auto bg-background/50">
                        <div className="flex flex-col space-y-6 px-6 py-6 max-w-6xl mx-auto">
                            <div className="space-y-6 animate-in fade-in slide-in-from-bottom-2 duration-300">
                                {activeTab === "general" && (
                                    <GeneralTab
                                        episode={episode}
                                        seriesList={seriesList}
                                        updateSeriesLink={updateSeriesLink}
                                        syncSeries={syncSeries}
                                        isSyncing={isSyncing}
                                        isSaving={isSaving}
                                        linkedSeries={linkedSeries}
                                        onEpisodeUpdate={refreshEpisode}
                                    />
                                )}

                                {activeTab === "visual" && (
                                    <VisualTab
                                        formState={formState}
                                        seriesLocks={seriesLocks}
                                        styleLocks={styleLocks}
                                        linkedSeries={linkedSeries ? { ...linkedSeries, id: linkedSeries.id } as { id: string;[key: string]: unknown } : null}
                                        episodeId={episodeId}
                                        updateField={updateField}
                                    />
                                )}

                                {activeTab === "video_audio" && (
                                    <VideoAudioTab
                                        formState={formState}
                                        seriesLocks={seriesLocks}
                                        updateField={updateField}
                                        episode={episode}
                                        linkedSeries={linkedSeries}
                                        onRefreshEpisode={refreshEpisode}
                                    />
                                )}



                                {activeTab === "danger" && (
                                    <DangerTab onReset={() => setIsResetDialogOpen(true)} />
                                )}
                            </div>
                        </div>
                    </main>
                </div>
            </div>

            <div className="fixed bottom-6 right-8">
                <div className={`flex items-center gap-3 p-2 pl-4 rounded-full shadow-lg border backdrop-blur-md transition-all duration-300 ${hasChanges ? "bg-background/90 translate-y-0 opacity-100" : "bg-transparent border-transparent translate-y-10 opacity-0 pointer-events-none"}`}>
                    <span className="text-xs font-medium text-amber-600 flex items-center gap-1.5 whitespace-nowrap">
                        <span className="w-1.5 h-1.5 rounded-full bg-amber-500 animate-pulse" />
                        未保存更改
                    </span>
                    <div className="h-4 w-px bg-border mx-1" />
                    <Button variant="ghost" size="sm" onClick={discard} className="h-8 text-muted-foreground hover:text-foreground rounded-full px-3">
                        放弃
                    </Button>
                    <Button onClick={save} disabled={isSaving} size="sm" className="h-8 rounded-full px-4 shadow-sm">
                        {isSaving ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : "保存"}
                    </Button>
                </div>
            </div>

            <ConfirmDialog
                open={isResetDialogOpen}
                onClose={() => setIsResetDialogOpen(false)}
                onConfirm={handleResetEpisode}
                title="确认清空剧集？"
                message="此操作将永久删除该剧集的所有分镜、生成图片、音效和视频数据。此操作无法撤销。"
                confirmText="确认清空"
                cancelText="取消"
                variant="destructive"
                isLoading={isResetting}
            />
        </div>
    );
}
