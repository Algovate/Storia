"use client";

import { useState, useEffect, forwardRef, useImperativeHandle } from "react";
import { Loader2 } from "lucide-react";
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

    if (isLoading) {
        return (
            <div className="flex items-center justify-center py-12">
                <Loader2 className="h-6 w-6 animate-spin text-primary" />
            </div>
        );
    }

    return (
        <div className="space-y-6">
            {/* Tab Content */}
            <div className="space-y-6">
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
