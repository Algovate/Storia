"use client";

import { useState } from "react";
import { Settings, Palette, ShieldCheck, AlertTriangle, Clapperboard } from "lucide-react";
import type { SeriesFormState } from "@/types/series";
import type { Series } from "@/types/episode";
import { SeriesGeneralSettings } from "./SeriesGeneralSettings";
import { SeriesStyleSettings } from "../SeriesStyleSettings";
import { SeriesProductionSettings } from "../SeriesProductionSettings";
import { ConsistencyPanel } from "../ConsistencyPanel";
import { SeriesDangerZone } from "../SeriesDangerZone";

interface SeriesSettingsGroupProps {
    formState: SeriesFormState;
    updateField: <K extends keyof SeriesFormState>(key: K, value: SeriesFormState[K]) => void;
    seriesId: string;
    series: Series | null;
    onRefreshSeries: () => Promise<void>;
    onDeleteSeries: () => void;
}

const TABS = [
    { id: "general", label: "常规设置", icon: Settings },
    { id: "production", label: "生产规范", icon: Clapperboard },
    { id: "style", label: "风格设置", icon: Palette },
    { id: "consistency", label: "一致性检查", icon: ShieldCheck },
    { id: "danger", label: "危险区域", icon: AlertTriangle },
];

export function SeriesSettingsGroup({ formState, updateField, seriesId, series, onRefreshSeries, onDeleteSeries }: SeriesSettingsGroupProps) {
    const [activeTab, setActiveTab] = useState("general");

    return (
        <div className="space-y-6">
            <div>
                <h3 className="text-lg font-semibold flex items-center gap-2">
                    <Settings className="h-5 w-5" />
                    系列设置
                </h3>
                <p className="text-sm text-muted-foreground">配置系列名称、生产规范、风格设定与一致性</p>
            </div>

            {/* Inner Tab Navigation */}
            <div className="flex border-b overflow-x-auto">
                {TABS.map((tab) => {
                    const Icon = tab.icon;
                    const isActive = activeTab === tab.id;
                    return (
                        <button
                            key={tab.id}
                            onClick={() => setActiveTab(tab.id)}
                            className={`flex items-center gap-2 px-6 py-3 text-sm font-medium border-b-2 transition-colors whitespace-nowrap ${isActive
                                ? "border-primary text-primary"
                                : "border-transparent text-muted-foreground hover:text-foreground hover:border-slate-300"
                                }`}
                        >
                            <Icon className="h-4 w-4" />
                            {tab.label}
                        </button>
                    );
                })}
            </div>

            {/* Content Area */}
            <div className="min-h-[500px]">
                {activeTab === "general" && (
                    <SeriesGeneralSettings formState={formState} updateField={updateField} />
                )}
                {activeTab === "production" && (
                    <SeriesProductionSettings
                        formState={formState}
                        updateField={updateField}
                        seriesId={seriesId}
                        series={series}
                        onRefreshSeries={onRefreshSeries}
                    />
                )}
                {activeTab === "style" && (
                    <SeriesStyleSettings
                        formState={formState}
                        updateField={updateField}
                        seriesId={seriesId}
                        series={series}
                        onRefreshSeries={onRefreshSeries}
                    />
                )}
                {activeTab === "consistency" && (
                    <ConsistencyPanel seriesId={seriesId} />
                )}
                {activeTab === "danger" && (
                    <div className="space-y-6">
                        <div>
                            <h3 className="text-lg font-semibold flex items-center gap-2 text-red-600">
                                <AlertTriangle className="h-5 w-5" />
                                危险区域
                            </h3>
                            <p className="text-sm text-muted-foreground">删除或重置系列（不可恢复）</p>
                        </div>
                        <SeriesDangerZone onDelete={onDeleteSeries} />
                    </div>
                )}
            </div>
        </div>
    );
}
