"use client";

import { useState, use } from "react";
import { useRouter } from "next/navigation";
import { Button, useToast, ConfirmDialog } from "@/components/ui";
import { ProjectHeader } from "@/components/project";
import {
    LayoutDashboard, Palette, FileAudio, Database, AlertTriangle, Loader2
} from "lucide-react";
import { useProjectSettings } from "@/hooks/useProjectSettings";
import {
    GeneralTab,
    VisualTab,
    VideoAudioTab,
    AssetsTab,
    DangerTab
} from "@/components/project/settings";

interface SettingsPageProps {
    params: Promise<{ id: string }>;
}

type SettingsTab = "general" | "visual" | "video_audio" | "assets" | "danger";

const NAV_ITEMS = [
    { id: "general", label: "基本设置", icon: LayoutDashboard, description: "项目信息与系列关联" },
    { id: "visual", label: "视觉风格", icon: Palette, description: "画面与一致性设置" },
    { id: "video_audio", label: "视听体验", icon: FileAudio, description: "视频生成与配音旁白" },
    { id: "assets", label: "系列资产", icon: Database, description: "同步与关联资产" },
    { id: "danger", label: "危险区域", icon: AlertTriangle, description: "重置与删除" },
];

export default function SettingsPage({ params }: SettingsPageProps) {
    const { id: projectId } = use(params);
    const router = useRouter();
    const toast = useToast();

    const { project, seriesList, linkedSeries, seriesLocks, isLoading, isSaving, isSyncing, hasChanges, formState, updateField, save, discard, syncSeries, updateSeriesLink, refreshProject } = useProjectSettings(projectId);

    const [activeTab, setActiveTab] = useState<SettingsTab>("general");
    const [isResetDialogOpen, setIsResetDialogOpen] = useState(false);
    const [isResetting, setIsResetting] = useState(false);

    async function handleResetProject() {
        setIsResetting(true);
        try {
            const res = await fetch(`/api/projects/${projectId}/reset`, { method: "POST" });
            if (!res.ok) throw new Error("Failed to reset project");
            toast.success("项目已清空");
            setIsResetDialogOpen(false);
            router.refresh();
            window.location.reload();
        } catch {
            toast.error("清空项目失败");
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

    // Filter nav items based on context
    // Hide "Assets" logic if not connected to series
    const navItems = NAV_ITEMS.filter(item => {
        if (item.id === "assets" && !project?.seriesId) return false;
        return true;
    });

    return (
        <div className="h-screen w-full bg-background flex flex-col overflow-hidden">
            <ProjectHeader
                projectId={projectId}
                projectName={project?.name}
                seriesId={project?.seriesId || undefined}
                seriesName={linkedSeries?.name}
            />

            <div className="flex-1 flex overflow-hidden">
                {/* Sidebar Navigation */}
                <aside className="w-64 border-r bg-muted/10 flex flex-col overflow-y-auto">
                    <div className="p-6">
                        <h2 className="text-lg font-semibold mb-1">项目设置</h2>
                        <p className="text-xs text-muted-foreground">配置您的创意工作流</p>
                    </div>
                    <nav className="flex-1 px-4 space-y-1">
                        {navItems.map((item) => {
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
                    <div className="max-w-3xl mx-auto p-8 space-y-8 pb-32">
                        {/* Tab Content */}
                        <div className="animate-in fade-in slide-in-from-bottom-4 duration-300">
                            {activeTab === "general" && (
                                <GeneralTab
                                    project={project}
                                    seriesList={seriesList}
                                    updateSeriesLink={updateSeriesLink}
                                    syncSeries={syncSeries}
                                    isSyncing={isSyncing}
                                    isSaving={isSaving}
                                />
                            )}

                            {activeTab === "visual" && (
                                <VisualTab
                                    formState={formState}
                                    seriesLocks={seriesLocks}
                                    updateField={updateField}
                                />
                            )}

                            {activeTab === "video_audio" && (
                                <VideoAudioTab
                                    formState={formState}
                                    seriesLocks={seriesLocks}
                                    updateField={updateField}
                                    project={project}
                                />
                            )}

                            {activeTab === "assets" && project && project.seriesId && (
                                <AssetsTab
                                    project={project}
                                    seriesList={seriesList}
                                    refreshProject={refreshProject}
                                />
                            )}

                            {activeTab === "danger" && (
                                <DangerTab onReset={() => setIsResetDialogOpen(true)} />
                            )}
                        </div>
                    </div>
                </main>
            </div>

            {/* Floating Action Bar */}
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
                onConfirm={handleResetProject}
                title="确认清空项目？"
                message="此操作将永久删除该项目的所有分镜、生成图片、音效和视频数据。此操作无法撤销。"
                confirmText="确认清空"
                cancelText="取消"
                variant="destructive"
                isLoading={isResetting}
            />
        </div>
    );
}
