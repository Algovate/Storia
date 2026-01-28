"use client";

import { useState, useEffect } from "react";
import { Lock, Unlock, Loader2 } from "lucide-react";
import { SwitchRow, Button, useToast, Separator } from "@/components/ui";
import { cn } from "@/lib/infra/utils";
import type { StyleLocks } from "@/types/style";

interface StyleLocksConfigProps {
    seriesId: string;
    onRefreshSeries?: () => Promise<void>;
}

const STYLE_FIELDS = [
    { key: "colorPalette", label: "调色板" },
    { key: "lightingStyle", label: "光照风格" },
    { key: "textureStyle", label: "纹理质感" },
    { key: "cinematicStyle", label: "拍摄风格" },
    { key: "toneGuideline", label: "色调指南" },
    { key: "globalNegativePrompt", label: "负向提示词" },
    { key: "styleDetail", label: "风格细节" },
    { key: "stylePreset", label: "风格预设" },
] as const;

export function StyleLocksConfig({ seriesId, onRefreshSeries }: StyleLocksConfigProps) {
    const toast = useToast();
    const [styleLocks, setStyleLocks] = useState<StyleLocks>({
        lockedFields: [],
        allowEpisodeOverride: true,
        forceSyncToEpisodes: false,
    });
    const [isLoadingLocks, setIsLoadingLocks] = useState(true);
    const [isSavingLocks, setIsSavingLocks] = useState(false);

    // Load style locks
    useEffect(() => {
        let mounted = true;
        const loadStyleLocks = async () => {
            try {
                const res = await fetch(`/api/series/${seriesId}/style-locks`);
                if (!res.ok) throw new Error("Failed to load style locks");
                const data = await res.json();
                if (mounted) {
                    setStyleLocks(data.styleLocks || {
                        lockedFields: [],
                        allowEpisodeOverride: true,
                        forceSyncToEpisodes: false,
                    });
                }
            } catch (err) {
                console.error("Failed to load style locks:", err);
            } finally {
                if (mounted) setIsLoadingLocks(false);
            }
        };
        loadStyleLocks();
        return () => { mounted = false; };
    }, [seriesId]);

    const handleStyleLocksUpdate = async (updatedLocks: StyleLocks) => {
        setIsSavingLocks(true);
        try {
            const res = await fetch(`/api/series/${seriesId}/style-locks`, {
                method: "PATCH",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify(updatedLocks),
            });

            if (!res.ok) {
                const data = await res.json();
                throw new Error(data.error || "保存失败");
            }

            const result = await res.json();
            setStyleLocks(result.styleLocks);
            toast.success("风格锁定配置已保存");
            onRefreshSeries?.();
        } catch (err) {
            toast.error(err instanceof Error ? err.message : "保存失败");
        } finally {
            setIsSavingLocks(false);
        }
    };

    const handleSyncToAllEpisodes = async () => {
        if (!confirm("确定要将系列风格同步到所有剧集吗？这将更新所有剧集的风格设置。")) {
            return;
        }

        setIsSavingLocks(true);
        try {
            const res = await fetch(`/api/series/${seriesId}/style-locks/sync-all`, {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ forceSync: false }),
            });

            if (!res.ok) {
                const data = await res.json();
                throw new Error(data.error || "同步失败");
            }

            const result = await res.json();
            toast.success(`已同步 ${result.synced} 个剧集，共更新 ${result.totalSyncedFields} 个字段`);
        } catch (err) {
            toast.error(err instanceof Error ? err.message : "同步失败");
        } finally {
            setIsSavingLocks(false);
        }
    };

    return (
        <div className="space-y-3">
            <div className="flex items-center gap-2">
                <Lock className="h-4 w-4 text-primary" />
                <h3 className="text-sm font-semibold text-foreground">风格锁定配置</h3>
            </div>

            <div className="p-4 rounded-lg border bg-card/50 shadow-sm space-y-4">
                {isLoadingLocks ? (
                    <div className="flex items-center justify-center py-8">
                        <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
                    </div>
                ) : (
                    <>
                        <div className="space-y-3">
                            <div className="flex items-center justify-between">
                                <label className="text-xs font-medium text-muted-foreground">锁定字段</label>
                                <p className="text-[10px] text-muted-foreground">
                                    锁定的字段无需手动应用，将强制从系列配置继承
                                </p>
                            </div>
                            <div className="grid grid-cols-2 md:grid-cols-4 gap-2">
                                {STYLE_FIELDS.map((field) => {
                                    const isLocked = styleLocks.lockedFields?.includes(field.key) ?? false;
                                    return (
                                        <label
                                            key={field.key}
                                            className={cn(
                                                "flex items-center gap-2 p-2 rounded border cursor-pointer transition-all",
                                                isLocked ? "bg-primary/5 border-primary/30" : "bg-background border-input hover:bg-accent/50"
                                            )}
                                        >
                                            <input
                                                type="checkbox"
                                                checked={isLocked}
                                                onChange={(e) => {
                                                    const newLockedFields = e.target.checked
                                                        ? [...(styleLocks.lockedFields || []), field.key]
                                                        : (styleLocks.lockedFields || []).filter(f => f !== field.key);
                                                    handleStyleLocksUpdate({
                                                        ...styleLocks,
                                                        lockedFields: newLockedFields,
                                                    });
                                                }}
                                                className="sr-only"
                                            />
                                            <span className={cn("text-[10px] font-medium", isLocked && "text-primary")}>{field.label}</span>
                                            {isLocked && <Lock className="h-3 w-3 text-primary ml-auto" />}
                                        </label>
                                    );
                                })}
                            </div>
                        </div>

                        <Separator className="bg-border/50" />

                        <div className="grid md:grid-cols-2 gap-4">
                            <SwitchRow
                                icon={styleLocks.allowEpisodeOverride ? Unlock : Lock}
                                label="允许剧集覆盖未锁定字段"
                                description="关闭后，即使字段未锁定，剧集也不可修改"
                                checked={styleLocks.allowEpisodeOverride !== false}
                                onCheckedChange={(checked) => {
                                    handleStyleLocksUpdate({
                                        ...styleLocks,
                                        allowEpisodeOverride: checked,
                                    });
                                }}
                                size="sm"
                            />

                            <SwitchRow
                                icon={styleLocks.forceSyncToEpisodes ? Lock : Unlock}
                                label="强制同步到所有剧集"
                                description="开启后，系列风格更新将自动同步至所有剧集"
                                checked={styleLocks.forceSyncToEpisodes ?? false}
                                onCheckedChange={(checked) => {
                                    handleStyleLocksUpdate({
                                        ...styleLocks,
                                        forceSyncToEpisodes: checked,
                                    });
                                }}
                                size="sm"
                            />
                        </div>

                        <div className="flex items-center justify-end pt-2">
                            <Button
                                onClick={handleSyncToAllEpisodes}
                                disabled={isSavingLocks}
                                variant="outline"
                                size="sm"
                                className="h-8 text-xs"
                            >
                                {isSavingLocks ? (
                                    <>
                                        <Loader2 className="h-3 w-3 animate-spin mr-2" />
                                        同步中...
                                    </>
                                ) : (
                                    <>
                                        <Lock className="h-3 w-3 mr-2" />
                                        立即同步到所有剧集
                                    </>
                                )}
                            </Button>
                        </div>
                    </>
                )}
            </div>
        </div>
    );
}
