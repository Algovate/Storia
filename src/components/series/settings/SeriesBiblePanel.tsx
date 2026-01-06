"use client";

import { useState, useEffect } from "react";
import { Loader2, BookOpen, Save, Globe, Sparkles, Scroll } from "lucide-react";
import { Button, useToast } from "@/components/ui";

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

interface SeriesBiblePanelProps {
    seriesId: string;
}

const TABS = [
    { id: "world", label: "世界观", icon: Globe },
    { id: "theme", label: "核心主题", icon: Sparkles },
    { id: "rules", label: "叙事规则", icon: Scroll },
];

export function SeriesBiblePanel({ seriesId }: SeriesBiblePanelProps) {
    const toast = useToast();
    const [isLoading, setIsLoading] = useState(true);
    const [isSaving, setIsSaving] = useState(false);
    const [activeTab, setActiveTab] = useState("world");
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

    const handleChange = (field: keyof SeriesBible, value: string) => {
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

    if (isLoading) {
        return (
            <div className="flex items-center justify-center py-12">
                <Loader2 className="h-6 w-6 animate-spin text-primary" />
            </div>
        );
    }

    return (
        <div className="space-y-6">
            {/* Header */}
            <div className="flex items-center justify-between">
                <div>
                    <h3 className="text-lg font-semibold flex items-center gap-2">
                        <BookOpen className="h-5 w-5" />
                        系列圣经
                    </h3>
                    <p className="text-sm text-muted-foreground">
                        定义世界观、核心主题与叙事规则
                    </p>
                </div>
                {hasChanges && (
                    <Button size="sm" onClick={handleSave} disabled={isSaving}>
                        {isSaving ? <Loader2 className="h-4 w-4 animate-spin mr-1" /> : <Save className="h-4 w-4 mr-1" />}
                        保存
                    </Button>
                )}
            </div>

            {/* Tab Navigation */}
            <div className="flex gap-1 p-1 bg-muted/50 rounded-lg w-fit">
                {TABS.map(tab => {
                    const Icon = tab.icon;
                    return (
                        <button
                            key={tab.id}
                            onClick={() => setActiveTab(tab.id)}
                            className={`flex items-center gap-2 px-4 py-2 text-sm font-medium rounded-md transition-all ${activeTab === tab.id
                                ? "bg-background shadow-sm text-foreground"
                                : "text-muted-foreground hover:text-foreground"
                                }`}
                        >
                            <Icon className="h-4 w-4" />
                            {tab.label}
                        </button>
                    );
                })}
            </div>

            {/* Tab Content */}
            <div className="space-y-6">
                {activeTab === "world" && (
                    <div className="space-y-6 p-6 rounded-xl border bg-card">
                        <div className="space-y-3">
                            <label className="block text-sm font-medium">世界观设定</label>
                            <textarea
                                value={formData.worldSetting || ""}
                                onChange={e => handleChange("worldSetting", e.target.value)}
                                placeholder="描述故事发生的世界。例：现代都市、架空奇幻大陆、未来赛博朋克城市..."
                                className="w-full min-h-[140px] p-4 rounded-lg border border-input bg-background text-sm leading-relaxed resize-y focus:ring-2 focus:ring-primary/20 focus:border-primary transition-all"
                            />
                        </div>
                        <div className="grid grid-cols-2 gap-6">
                            <div className="space-y-3">
                                <label className="block text-sm font-medium">时代背景</label>
                                <input
                                    type="text"
                                    value={formData.timePeriod || ""}
                                    onChange={e => handleChange("timePeriod", e.target.value)}
                                    placeholder="例：现代（2020年代）、中世纪、未来2077年"
                                    className="w-full h-11 px-4 rounded-lg border border-input bg-background text-sm focus:ring-2 focus:ring-primary/20 focus:border-primary transition-all"
                                />
                            </div>
                            <div className="space-y-3">
                                <label className="block text-sm font-medium">地理设定</label>
                                <input
                                    type="text"
                                    value={formData.geography || ""}
                                    onChange={e => handleChange("geography", e.target.value)}
                                    placeholder="例：虚构小镇、东京涩谷、架空大陆"
                                    className="w-full h-11 px-4 rounded-lg border border-input bg-background text-sm focus:ring-2 focus:ring-primary/20 focus:border-primary transition-all"
                                />
                            </div>
                        </div>
                        <div className="space-y-3">
                            <label className="block text-sm font-medium">社会规则</label>
                            <textarea
                                value={formData.socialRules || ""}
                                onChange={e => handleChange("socialRules", e.target.value)}
                                placeholder="描述这个世界的社会运作规则、权力结构、禁忌等..."
                                className="w-full min-h-[120px] p-4 rounded-lg border border-input bg-background text-sm leading-relaxed resize-y focus:ring-2 focus:ring-primary/20 focus:border-primary transition-all"
                            />
                        </div>
                        <div className="space-y-3">
                            <label className="block text-sm font-medium">魔法/科技体系</label>
                            <textarea
                                value={formData.magicSystem || ""}
                                onChange={e => handleChange("magicSystem", e.target.value)}
                                placeholder="如果适用，描述世界中的魔法或科技系统的运作规则..."
                                className="w-full min-h-[120px] p-4 rounded-lg border border-input bg-background text-sm leading-relaxed resize-y focus:ring-2 focus:ring-primary/20 focus:border-primary transition-all"
                            />
                        </div>
                    </div>
                )}

                {activeTab === "theme" && (
                    <div className="space-y-6 p-6 rounded-xl border bg-card">
                        <div className="space-y-3">
                            <label className="block text-sm font-medium">核心主题</label>
                            <input
                                type="text"
                                value={formData.centralTheme || ""}
                                onChange={e => handleChange("centralTheme", e.target.value)}
                                placeholder="故事探讨的核心主题，如：成长、救赎、复仇、爱与牺牲"
                                className="w-full h-11 px-4 rounded-lg border border-input bg-background text-sm focus:ring-2 focus:ring-primary/20 focus:border-primary transition-all"
                            />
                        </div>
                        <div className="space-y-3">
                            <label className="block text-sm font-medium">主题母题</label>
                            <textarea
                                value={formData.thematicMotifs || ""}
                                onChange={e => handleChange("thematicMotifs", e.target.value)}
                                placeholder="反复出现的象征和母题，每行一个。例：&#10;镜子 - 身份与自我认知&#10;雨天 - 情感转折点&#10;飞鸟 - 自由与束缚"
                                className="w-full min-h-[160px] p-4 rounded-lg border border-input bg-background text-sm leading-relaxed resize-y focus:ring-2 focus:ring-primary/20 focus:border-primary transition-all"
                            />
                            <p className="text-xs text-muted-foreground">
                                列出故事中反复使用的符号、意象
                            </p>
                        </div>
                    </div>
                )}

                {activeTab === "rules" && (
                    <div className="space-y-6 p-6 rounded-xl border bg-card">
                        <div className="space-y-3">
                            <label className="block text-sm font-medium">叙事规则</label>
                            <textarea
                                value={formData.narrativeRules || ""}
                                onChange={e => handleChange("narrativeRules", e.target.value)}
                                placeholder="定义叙事的基本规则。例：&#10;- 视角：主角限定视角&#10;- 时态：过去时叙述&#10;- 允许：回忆、梦境插叙&#10;- 禁止：打破第四面墙、上帝视角透露秘密"
                                className="w-full min-h-[180px] p-4 rounded-lg border border-input bg-background text-sm leading-relaxed resize-y focus:ring-2 focus:ring-primary/20 focus:border-primary transition-all"
                            />
                        </div>
                        <div className="space-y-3">
                            <label className="block text-sm font-medium">基调光谱</label>
                            <textarea
                                value={formData.toneSpectrum || ""}
                                onChange={e => handleChange("toneSpectrum", e.target.value)}
                                placeholder="定义故事的情绪基调范围。例：&#10;默认基调：略带忧郁的温暖&#10;最暗：绝望，但保留希望的微光&#10;最亮：欢乐但不失深度"
                                className="w-full min-h-[140px] p-4 rounded-lg border border-input bg-background text-sm leading-relaxed resize-y focus:ring-2 focus:ring-primary/20 focus:border-primary transition-all"
                            />
                        </div>
                    </div>
                )}
            </div>
        </div>
    );
}
