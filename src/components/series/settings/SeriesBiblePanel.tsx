"use client";

import { useState, useEffect, forwardRef, useImperativeHandle } from "react";
import { AlertCircle, Loader2, Sparkles } from "lucide-react";
import { useToast } from "@/components/ui";
import { WorldBibleTab } from "./bible/WorldBibleTab";
import { ThemeBibleTab } from "./bible/ThemeBibleTab";
import { RulesBibleTab } from "./bible/RulesBibleTab";

interface SeriesBible {
    id?: string;
    seriesId: string;
    worldSetting?: string | null;
    timePeriod?: string | null;
    geography?: string | null;
    socialRules?: string | null;
    magicSystem?: string | null;
    centralTheme?: string | null;
    thematicMotifs?: string | null;
    narrativeRules?: string | null;
    toneSpectrum?: string | null;
}

export interface SeriesBiblePanelHandle {
    save: () => Promise<void>;
}

interface SeriesBiblePanelProps {
    seriesId: string;
    defaultTab?: string;
    onDirty?: (isDirty: boolean) => void;
}

export const SeriesBiblePanel = forwardRef<SeriesBiblePanelHandle, SeriesBiblePanelProps>(({ seriesId, defaultTab, onDirty }, ref) => {
    const toast = useToast();
    const [isLoading, setIsLoading] = useState(true);
    const [isSaving, setIsSaving] = useState(false);
    const [activeTab, setActiveTab] = useState(defaultTab || "world");
    const [hasChanges, setHasChanges] = useState(false);

    const [formData, setFormData] = useState<SeriesBible>({
        seriesId,
        worldSetting: "",
        timePeriod: "",
        geography: "",
        socialRules: "",
        magicSystem: "",
        centralTheme: "",
        thematicMotifs: "",
        narrativeRules: "",
        toneSpectrum: "",
    });

    useEffect(() => {
        async function fetchBible() {
            try {
                const res = await fetch(`/api/series/${seriesId}/bible`);
                if (res.ok) {
                    const data = await res.json();
                    setFormData({
                        ...data,
                        seriesId,
                    });
                }
            } catch (error) {
                console.error("Failed to fetch series bible:", error);
            } finally {
                setIsLoading(false);
            }
        }
        fetchBible();
    }, [seriesId]);

    // Sync tab when prop changes (e.g. via sidebar navigation)
    useEffect(() => {
        if (defaultTab) {
            setActiveTab(defaultTab);
        }
    }, [defaultTab]);

    useEffect(() => {
        onDirty?.(hasChanges);
    }, [hasChanges, onDirty]);

    const handleChange = (field: string, value: string) => {
        setFormData(prev => ({ ...prev, [field]: value }));
        setHasChanges(true);
    };

    const handleSave = async () => {
        setIsSaving(true);
        try {
            const res = await fetch(`/api/series/${seriesId}/bible`, {
                method: "PUT",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify(formData),
            });
            if (!res.ok) throw new Error("Failed to save");
            toast.success("系列圣经已保存");
            setHasChanges(false);
        } catch {
            toast.error("保存失败");
        } finally {
            setIsSaving(false);
        }
    };

    useImperativeHandle(ref, () => ({
        save: handleSave
    }));

    const completionFields = [
        { key: "worldSetting", label: "世界观主设定" },
        { key: "socialRules", label: "社会规则" },
        { key: "magicSystem", label: "体系设定" },
        { key: "centralTheme", label: "核心主题" },
        { key: "thematicMotifs", label: "主题母题" },
        { key: "narrativeRules", label: "叙事规则" },
        { key: "toneSpectrum", label: "基调光谱" },
    ] as const;

    const completedCount = completionFields.filter(({ key }) => {
        const value = formData[key];
        return typeof value === "string" && value.trim().length > 0;
    }).length;

    const completionPercent = Math.round((completedCount / completionFields.length) * 100);
    const readyThreshold = 5;
    const isReadyForPlanning = completedCount >= readyThreshold;

    const missingFields = completionFields
        .filter(({ key }) => {
            const value = formData[key];
            return !(typeof value === "string" && value.trim().length > 0);
        })
        .map(({ label }) => label);

    if (isLoading) {
        return (
            <div className="flex items-center justify-center py-12">
                <Loader2 className="h-6 w-6 animate-spin text-primary" />
            </div>
        );
    }

    return (
        <div className="space-y-4">
            <div className="rounded-xl border bg-card/60 p-4">
                <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
                    <div className="space-y-1">
                        <div className="flex items-center gap-2">
                            <Sparkles className="h-4 w-4 text-primary" />
                            <h3 className="text-sm font-semibold text-foreground">系列圣经完成度</h3>
                        </div>
                        <p className="text-xs leading-6 text-muted-foreground">
                            已完成 {completedCount}/{completionFields.length} 项，当前可用度 {completionPercent}%
                        </p>
                    </div>
                    <div className="min-w-[220px] space-y-1">
                        <div className="h-2 w-full overflow-hidden rounded-full bg-muted">
                            <div
                                className="h-full rounded-full bg-primary transition-all duration-300"
                                style={{ width: `${completionPercent}%` }}
                            />
                        </div>
                    </div>
                </div>
                <div className={`mt-3 rounded-lg border p-3 ${isReadyForPlanning ? "border-emerald-300/40 bg-emerald-50/70" : "border-slate-300/40 bg-slate-50/70"}`}>
                    <p className={`text-xs leading-6 ${isReadyForPlanning ? "text-emerald-700" : "text-slate-700"}`}>
                        {isReadyForPlanning
                            ? "状态：已达到分集规划建议门槛，可进入下一步进行分集设计。"
                            : `状态：建议至少完成 ${readyThreshold} 项关键设定后，再进入分集规划。`}
                    </p>
                </div>
                {missingFields.length > 0 && (
                    <div className="mt-3 flex items-start gap-2 rounded-lg border border-amber-300/40 bg-amber-50/60 p-3">
                        <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-amber-600" />
                        <p className="text-xs leading-6 text-amber-700">
                            待补全：{missingFields.slice(0, 5).join("、")}
                            {missingFields.length > 5 ? " 等字段" : ""}
                        </p>
                    </div>
                )}
            </div>
            {/* Tab Content */}
            <div className="space-y-4">
                {activeTab === "world" && (
                    <WorldBibleTab
                        worldSetting={formData.worldSetting || ""}
                        timePeriod={formData.timePeriod || ""}
                        geography={formData.geography || ""}
                        socialRules={formData.socialRules || ""}
                        magicSystem={formData.magicSystem || ""}
                        onChange={handleChange}
                    />
                )}

                {activeTab === "theme" && (
                    <ThemeBibleTab
                        centralTheme={formData.centralTheme || ""}
                        thematicMotifs={formData.thematicMotifs || ""}
                        onChange={handleChange}
                    />
                )}

                {activeTab === "rules" && (
                    <RulesBibleTab
                        narrativeRules={formData.narrativeRules || ""}
                        toneSpectrum={formData.toneSpectrum || ""}
                        onChange={handleChange}
                    />
                )}
            </div>
        </div>
    );
});
