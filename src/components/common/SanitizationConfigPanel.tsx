"use client";

import { useState } from "react";
import { Shield, Zap, Lock, Info } from "lucide-react";
import { SwitchRow, Input, Separator } from "@/components/ui";
import type { EpisodeSanitizationConfig, SeriesSanitizationConfig } from "@/types/episode";

interface SanitizationConfigPanelProps {
    /** 当前配置值 */
    value: EpisodeSanitizationConfig | SeriesSanitizationConfig | null | undefined;
    /** 配置更新回调 */
    onChange: (config: EpisodeSanitizationConfig | SeriesSanitizationConfig | null) => void;
    /** 父级配置（Series 或 Global），用于显示继承关系 */
    parentConfig?: EpisodeSanitizationConfig | SeriesSanitizationConfig | null;
    /** 全局配置，用于显示继承关系 */
    globalConfig?: {
        enabled: boolean;
        min_length: number;
        whitelist?: { enabled: boolean };
    } | null;
    /** 级别类型，用于显示标签 */
    level: "episode" | "series";
}

type PresetType = "performance" | "security" | "custom";

const PRESETS: Record<PresetType, EpisodeSanitizationConfig> = {
    performance: {
        enabled: false,
        enableLazySanitize: true,
        minLength: 100,
        whitelistEnabled: true,
    },
    security: {
        enabled: true,
        enableLazySanitize: false,
        minLength: 20,
        whitelistEnabled: true,
    },
    custom: {},
};

/**
 * Sanitization 配置面板组件
 * 用于 Episode 和 Series 设置页面
 */
export function SanitizationConfigPanel({
    value,
    onChange,
    parentConfig,
    globalConfig,
    level,
}: SanitizationConfigPanelProps) {
    const config = value || {};
    const [selectedPreset, setSelectedPreset] = useState<PresetType | null>(() => {
        // 判断当前配置匹配哪个预设
        if (config.enabled === false) return "performance";
        if (config.enabled === true && config.enableLazySanitize === false) return "security";
        return "custom";
    });

    // 获取有效配置（用于显示继承关系）
    const effectiveConfig = {
        enabled: config.enabled ?? parentConfig?.enabled ?? globalConfig?.enabled ?? false,
        enableLazySanitize: config.enableLazySanitize ?? parentConfig?.enableLazySanitize ?? true,
        minLength: config.minLength ?? parentConfig?.minLength ?? globalConfig?.min_length ?? 50,
        whitelistEnabled: config.whitelistEnabled ?? parentConfig?.whitelistEnabled ?? globalConfig?.whitelist?.enabled ?? true,
    };

    const updateConfig = (updates: Partial<EpisodeSanitizationConfig | SeriesSanitizationConfig>) => {
        const newConfig = { ...config, ...updates };
        // 移除 undefined 值
        Object.keys(newConfig).forEach(key => {
            if (newConfig[key as keyof typeof newConfig] === undefined) {
                delete newConfig[key as keyof typeof newConfig];
            }
        });
        // 如果配置为空，设置为 null
        const isEmpty = Object.keys(newConfig).length === 0;
        onChange(isEmpty ? null : newConfig);
        setSelectedPreset("custom");
    };

    const applyPreset = (preset: PresetType) => {
        if (preset === "custom") {
            setSelectedPreset("custom");
            return;
        }
        const presetConfig = PRESETS[preset];
        onChange(presetConfig);
        setSelectedPreset(preset);
    };

    const getEffectiveValue = <K extends keyof EpisodeSanitizationConfig>(
        key: K
    ): EpisodeSanitizationConfig[K] | undefined => {
        return config[key] ?? parentConfig?.[key] ?? undefined;
    };

    return (
        <div className="space-y-4">
            <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                    <Shield className="h-4 w-4 text-muted-foreground" />
                    <h4 className="text-sm font-medium">内容安全配置</h4>
                </div>
                <span className="text-xs text-muted-foreground">
                    {level === "episode" ? "剧集级别" : "系列级别"}
                </span>
            </div>

            {/* 配置预设 */}
            <div className="p-3 rounded-lg bg-muted/30 border space-y-2">
                <label className="text-xs font-medium text-muted-foreground">配置预设</label>
                <div className="flex flex-wrap gap-2">
                    <button
                        onClick={() => applyPreset("performance")}
                        className={`px-3 py-1.5 rounded-md text-xs font-medium transition-all ${selectedPreset === "performance"
                                ? "bg-primary text-primary-foreground shadow-sm"
                                : "bg-background hover:bg-muted border border-input"
                            }`}
                    >
                        <Zap className="h-3 w-3 inline mr-1.5" />
                        高性能
                    </button>
                    <button
                        onClick={() => applyPreset("security")}
                        className={`px-3 py-1.5 rounded-md text-xs font-medium transition-all ${selectedPreset === "security"
                                ? "bg-primary text-primary-foreground shadow-sm"
                                : "bg-background hover:bg-muted border border-input"
                            }`}
                    >
                        <Shield className="h-3 w-3 inline mr-1.5" />
                        高安全性
                    </button>
                    <button
                        onClick={() => applyPreset("custom")}
                        className={`px-3 py-1.5 rounded-md text-xs font-medium transition-all ${selectedPreset === "custom"
                                ? "bg-primary text-primary-foreground shadow-sm"
                                : "bg-background hover:bg-muted border border-input"
                            }`}
                    >
                        自定义
                    </button>
                </div>
                <p className="text-xs text-muted-foreground">
                    <strong>高性能</strong>：禁用 sanitize，减少 API 调用，适合内容安全的项目
                    <br />
                    <strong>高安全性</strong>：启用预先 sanitize，提高内容安全，适合敏感内容
                </p>
            </div>

            <Separator />

            {/* 配置项 */}
            <div className="space-y-3">
                <SwitchRow
                    icon={Shield}
                    label="启用 Sanitize"
                    description="启用后，系统会在需要时调用 sanitize 函数来改写可能被拦截的内容"
                    checked={config.enabled ?? false}
                    onCheckedChange={(checked) => updateConfig({ enabled: checked })}
                />

                {effectiveConfig.enabled && (
                    <>
                        <SwitchRow
                            icon={Zap}
                            label="延迟 Sanitize（推荐）"
                            description="启用后只在 API 调用失败时 sanitize，减少不必要的 API 调用。关闭则预先 sanitize 所有输入"
                            checked={config.enableLazySanitize ?? true}
                            onCheckedChange={(checked) => updateConfig({ enableLazySanitize: checked })}
                        />

                        <div className="space-y-2">
                            <label className="text-sm font-medium flex items-center gap-2">
                                <Lock className="h-4 w-4 text-muted-foreground" />
                                最小长度阈值
                            </label>
                            <Input
                                type="number"
                                min={0}
                                value={config.minLength ?? ""}
                                onChange={(e) => {
                                    const val = parseInt(e.target.value, 10);
                                    updateConfig({ minLength: isNaN(val) ? undefined : val });
                                }}
                                placeholder={`默认: ${effectiveConfig.minLength}`}
                                className="w-full"
                            />
                            <p className="text-xs text-muted-foreground">
                                只 sanitize 长度 {'>='} 此值的文本（短文本风险低，跳过可节省 API 成本）
                            </p>
                        </div>

                        <SwitchRow
                            icon={Shield}
                            label="启用白名单"
                            description="跳过明显安全的内容模式，减少不必要的 sanitize 调用"
                            checked={config.whitelistEnabled ?? true}
                            onCheckedChange={(checked) => updateConfig({ whitelistEnabled: checked })}
                        />
                    </>
                )}
            </div>

            {/* 配置继承关系说明 */}
            <div className="p-3 rounded-lg bg-primary/5 border border-primary/10 space-y-2">
                <div className="flex items-start gap-2">
                    <Info className="h-4 w-4 text-primary mt-0.5 flex-shrink-0" />
                    <div className="space-y-1 flex-1 min-w-0">
                        <h5 className="text-xs font-medium text-primary">配置继承关系</h5>
                        <div className="text-xs text-muted-foreground space-y-0.5">
                            <p>优先级：<strong>{level === "episode" ? "剧集" : "系列"}</strong> &gt; 系列 &gt; 全局</p>
                            <p className="mt-1">
                                <strong>当前有效配置：</strong>
                            </p>
                            <ul className="list-disc list-inside ml-2 space-y-0.5">
                                <li>启用：{effectiveConfig.enabled ? "是" : "否"}</li>
                                <li>延迟模式：{effectiveConfig.enableLazySanitize ? "是" : "否"}</li>
                                <li>最小长度：{effectiveConfig.minLength}</li>
                                <li>白名单：{effectiveConfig.whitelistEnabled ? "启用" : "禁用"}</li>
                            </ul>
                        </div>
                    </div>
                </div>
            </div>
        </div>
    );
}
