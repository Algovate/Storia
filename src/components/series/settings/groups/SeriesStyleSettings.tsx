"use client";

import { Laugh, Wand2, Palette, Settings2 } from "lucide-react";
import { ChipSelector, Separator, SwitchRow, CompactSelect, Input, Textarea } from "@/components/ui";
import { REPRESENTATION_TYPES, STYLE_PRESET_CATALOG, getStylePreset, type RepresentationType } from "@/lib/style/profiles";
import { isSoraFamilyModel } from "@/lib/video/modelCapabilities";
import { SORA_STYLES } from "@/lib/video/soraStyles";
import type { SeriesFormState } from "@/types/series";
import type { Series } from "@/types/episode";
import { StyleReferenceSection } from "./components/StyleReferenceSection";
import { StyleLocksConfig } from "./components/StyleLocksConfig";

interface SeriesStyleSettingsProps {
    formState: SeriesFormState;
    updateField: <K extends keyof SeriesFormState>(key: K, value: SeriesFormState[K]) => void;
    seriesId: string;
    series: Series | null;
    onRefreshSeries?: () => Promise<void>;
}

export function SeriesStyleSettings({ formState, updateField, seriesId, series, onRefreshSeries }: SeriesStyleSettingsProps) {
    const isVideoDisabled = formState.sandiaoMode; // sandiaoMode affects video options
    const isUsingReferencePreset = formState.stylePreset === 'use_reference';
    const isSoraFamily = isSoraFamilyModel(formState.videoModel);

    // Fetch the active unified style preset to extract its default values
    const currentPreset = formState.representationType && formState.stylePreset
        ? getStylePreset(formState.representationType, formState.stylePreset)
        : null;

    return (
        <div className="space-y-4">
            <div className="flex items-center gap-2 mb-2">
                <Settings2 className="h-4 w-4 text-primary" />
                <h3 className="text-sm font-semibold text-foreground">生产规范与风格</h3>
            </div>

            <div className="p-5 rounded-lg border bg-card/50 shadow-sm space-y-5">
                {/* Visual Style presets & Mode */}
                <div className="grid gap-5 md:grid-cols-2">
                    <div className="space-y-4">
                        <ChipSelector
                            label="默认表现类型"
                            options={REPRESENTATION_TYPES.map(t => ({ value: t.value, label: t.label }))}
                            value={formState.representationType}
                            onChange={(v) => { updateField("representationType", v as RepresentationType); updateField("stylePreset", null); }}
                            className="text-xs"
                        />

                        {formState.representationType && (
                            <ChipSelector
                                label="默认风格预设"
                                options={STYLE_PRESET_CATALOG[formState.representationType].map(p => ({ value: p.id, label: p.label }))}
                                value={formState.stylePreset}
                                onChange={(v) => updateField("stylePreset", v)}
                                allowNull
                                className="text-xs"
                            />
                        )}
                    </div>

                    <div className="space-y-4">
                        <SwitchRow
                            icon={Laugh}
                            label="沙雕漫模式（长条 9–12 格）"
                            description="开启后，默认按长条节奏生成分镜（仅漫画生效）"
                            checked={formState.sandiaoMode}
                            onCheckedChange={(checked) => updateField("sandiaoMode", checked)}
                            size="sm"
                        />

                        <div className="grid grid-cols-2 gap-3">
                            <CompactSelect
                                label="拍摄风格"
                                value={formState.cinematicStyle || ''}
                                options={[
                                    { value: '', label: `默认 ${currentPreset?.cinematicStyle ? `(${currentPreset.cinematicStyle})` : ''}` },
                                    { value: 'cinematic', label: '🎬 电影化' },
                                    { value: 'documentary', label: '📹 纪录片' },
                                    { value: 'music_video', label: '🎵 MV风格' },
                                    { value: 'vlog', label: '📱 Vlog' },
                                    { value: 'surveillance', label: '📷 监控' },
                                ]}
                                onChange={(v) => updateField("cinematicStyle", v || null)}
                            />

                            <div className="space-y-1">
                                <CompactSelect
                                    label="Sora 模板风格（仅 Sora）"
                                    value={formState.soraGenerationStyle || ''}
                                    options={[
                                        { value: '', label: 'AI 自动选择' },
                                        ...Object.entries(SORA_STYLES).map(([k, v]) => ({ value: k, label: v }))
                                    ]}
                                    onChange={(v) => updateField("soraGenerationStyle", v || null)}
                                    disabled={!isSoraFamily}
                                />
                                {!isSoraFamily && (
                                    <p className="text-[10px] text-muted-foreground">当前视频模型非 Sora 家族，此项不生效</p>
                                )}
                            </div>
                        </div>
                    </div>
                </div>

                <div className="space-y-3">
                    <div className="flex items-center gap-2 mb-1">
                        <Wand2 className="h-3.5 w-3.5 text-primary" />
                        <label className="text-xs font-medium">风格细节 (Style Detail)</label>
                    </div>
                    <Textarea
                        placeholder={currentPreset?.prompt ? `[预设自带] ${currentPreset.prompt}` : "例如：noir lighting, gritty texture, cinematic composition..."}
                        value={formState.styleDetail}
                        onChange={(e) => updateField("styleDetail", e.target.value)}
                        className="min-h-[60px] text-xs leading-relaxed"
                    />
                </div>

                <Separator className="bg-border/50" />

                {/* Technical Style Params - 3 col grid */}
                <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                    <div className="space-y-2">
                        <label className="text-xs font-medium text-muted-foreground flex items-center gap-1.5">
                            <Palette className="h-3 w-3" />
                            调色板
                        </label>
                        <Input
                            placeholder={currentPreset?.colorPalette || "#FF6B6B, #FFC09F..."}
                            value={formState.colorPalette}
                            onChange={(e) => updateField("colorPalette", e.target.value)}
                            className={`h-8 text-xs ${!formState.colorPalette && currentPreset?.colorPalette ? 'placeholder:text-primary/50' : ''}`}
                        />
                    </div>
                    <div className="space-y-2">
                        <label className="text-xs font-medium text-muted-foreground">光照风格</label>
                        <Input
                            placeholder={currentPreset?.lightingStyle || "soft warm lighting..."}
                            value={formState.lightingStyle}
                            onChange={(e) => updateField("lightingStyle", e.target.value)}
                            className={`h-8 text-xs ${!formState.lightingStyle && currentPreset?.lightingStyle ? 'placeholder:text-primary/50' : ''}`}
                        />
                    </div>
                    <div className="space-y-2">
                        <label className="text-xs font-medium text-muted-foreground">纹理质感</label>
                        <Input
                            placeholder={currentPreset?.textureStyle || "grainy film texture..."}
                            value={formState.textureStyle}
                            onChange={(e) => updateField("textureStyle", e.target.value)}
                            className={`h-8 text-xs ${!formState.textureStyle && currentPreset?.textureStyle ? 'placeholder:text-primary/50' : ''}`}
                        />
                    </div>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <div className="space-y-2">
                        <label className="text-xs font-medium text-muted-foreground">全局负向提示词</label>
                        <Textarea
                            placeholder="text, watermark, blurry..."
                            value={formState.globalNegativePrompt}
                            onChange={(e) => updateField("globalNegativePrompt", e.target.value)}
                            className="min-h-[80px] text-xs leading-relaxed resize-none"
                        />
                    </div>
                    <div className="space-y-2">
                        <label className="text-xs font-medium text-muted-foreground">文案语气指南</label>
                        <Textarea
                            placeholder="描述系列的整体语气风格..."
                            value={formState.toneGuideline}
                            onChange={(e) => updateField("toneGuideline", e.target.value)}
                            className="min-h-[80px] text-xs leading-relaxed resize-none"
                        />
                    </div>
                </div>
            </div>

            {/* Style Reference Images Section */}
            {isUsingReferencePreset && (
                <StyleReferenceSection
                    seriesId={seriesId}
                    formState={formState}
                    updateField={updateField}
                    onRefreshSeries={onRefreshSeries}
                />
            )}

            {/* Style Locks Configuration Section */}
            <StyleLocksConfig
                seriesId={seriesId}
                onRefreshSeries={onRefreshSeries}
            />
        </div>
    );
}
