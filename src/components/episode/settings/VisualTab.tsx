"use client";

import { CompactSelect, SwitchRow, ChipSelector, Separator, LockedBadge } from "@/components/ui";
import { Laugh, Wand2, ShieldCheck, ShieldOff } from "lucide-react";
import { REPRESENTATION_TYPES, STYLE_PRESET_CATALOG, type RepresentationType } from "@/lib/style/profiles";
import { IMAGE_GEN_MODELS, IMAGE_EDIT_MODELS } from "@/lib/config/constants";
import { useActiveModels } from "@/hooks/useActiveModels";
import { SORA_STYLES } from "@/lib/video/soraStyles";

import { SettingsFormState } from "@/hooks/useEpisodeSettings";

interface VisualTabProps {
    formState: SettingsFormState;
    seriesLocks: any;
    updateField: <K extends keyof SettingsFormState>(field: K, value: SettingsFormState[K]) => void;
}

export function VisualTab({ formState, seriesLocks, updateField }: VisualTabProps) {
    const { models: activeImageGenModels } = useActiveModels("image");
    const { models: activeImageEditModels } = useActiveModels("image_edit");

    const imageGenOptions = activeImageGenModels.length > 0
        ? activeImageGenModels.map(m => ({ value: m.id, label: m.name, badge: m.badge, description: m.description }))
        : IMAGE_GEN_MODELS;

    const imageEditOptions = activeImageEditModels.length > 0
        ? activeImageEditModels.map(m => ({ value: m.id, label: m.name, badge: m.badge, description: m.description }))
        : IMAGE_EDIT_MODELS;

    return (
        <div className="space-y-6">
            <div>
                <h3 className="text-lg font-semibold">视觉风格</h3>
                <p className="text-sm text-muted-foreground">定义画面的艺术风格与生成模型</p>
            </div>

            <div className="p-6 rounded-xl border bg-card text-card-foreground shadow-sm space-y-6">
                <ChipSelector
                    label="表现形式 (Representation)"
                    options={REPRESENTATION_TYPES.map(t => ({ value: t.value, label: t.label }))}
                    value={formState.representationType}
                    onChange={(v) => { updateField("representationType", v as RepresentationType); updateField("stylePreset", null); }}
                    note="决定画面基础质感"
                />

                <div className="space-y-3">
                    <ChipSelector
                        label="风格预设 (Style Preset)"
                        options={STYLE_PRESET_CATALOG[formState.representationType as RepresentationType]?.map(p => ({ value: p.id, label: p.label })) || []}
                        value={formState.stylePreset}
                        onChange={(v) => updateField("stylePreset", v)}
                        allowNull
                        note="在该表现形式下的具体艺术流派"
                    />
                </div>

                <div className="space-y-2">
                    <div className="flex items-center gap-2">
                        <Wand2 className="h-3.5 w-3.5 text-primary" />
                        <label className="text-sm font-medium">风格微调 (Prompt Detail)</label>
                    </div>
                    <input
                        type="text"
                        placeholder="输入额外的风格描述词，如: noir lighting, cinematic composition, gritty texture..."
                        value={formState.styleDetail}
                        onChange={(e) => updateField("styleDetail", e.target.value)}
                        className="w-full h-10 px-3 rounded-lg border border-input bg-background/50 focus:bg-background text-sm focus:ring-2 focus:ring-primary/20 focus:border-primary transition-all"
                    />
                    <p className="text-[11px] text-muted-foreground">这些提示词将叠加在预设风格之上。</p>
                </div>

                <Separator />

                <div className="space-y-3">
                    <ChipSelector
                        label="Sora 导演风格 (Sora Director Style)"
                        options={Object.entries(SORA_STYLES).map(([k, v]) => ({ value: k, label: v }))}
                        value={formState.soraGenerationStyle || null}
                        onChange={(v) => updateField("soraGenerationStyle", v || null)}
                        allowNull
                        note="强制指定 Sora 生成视频时的导演风格，覆盖 AI 自动选择"
                    />
                </div>

                <Separator />

                <div className="space-y-3">
                    <div className="flex items-center justify-between">
                        <label className="text-sm font-medium">图像生成模型</label>
                        {seriesLocks.imageGenModel && <LockedBadge />}
                    </div>
                    <CompactSelect
                        label=""
                        value={formState.imageGenModel}
                        options={imageGenOptions}
                        onChange={(v) => updateField("imageGenModel", v)}
                        disabled={!!seriesLocks.imageGenModel}
                    />
                    <p className="text-[11px] text-muted-foreground">用于从零生成角色、场景等图像 (Text-to-Image)</p>
                </div>

                <div className="space-y-3">
                    <div className="flex items-center justify-between">
                        <label className="text-sm font-medium">图像编辑模型</label>
                        {seriesLocks.imageEditModel && <LockedBadge />}
                    </div>
                    <CompactSelect
                        label=""
                        value={formState.imageEditModel || "doubao-seededit-3-0-i2i"}
                        options={imageEditOptions}
                        onChange={(v) => updateField("imageEditModel", v)}
                        disabled={!!seriesLocks.imageEditModel}
                    />
                    <p className="text-[11px] text-muted-foreground">用于&quot;快速调整&quot;功能，在现有图像基础上定向编辑 (Image-to-Image)</p>
                </div>

                <div className="space-y-3 pt-2">
                    <div className="flex items-center justify-between">
                        <label className="text-sm font-medium text-muted-foreground">全局负向提示词 (Negative Prompt)</label>
                        <button
                            onClick={() => updateField("globalNegativePrompt", "text, speech bubbles, watermark, blurry, low quality, distorted, ugly, extra limbs, bad anatomy")}
                            className="text-xs text-primary hover:underline font-medium"
                        >填入通用推荐</button>
                    </div>
                    <textarea
                        placeholder="输入不需要出现在画面中的元素..."
                        value={formState.globalNegativePrompt}
                        onChange={(e) => updateField("globalNegativePrompt", e.target.value)}
                        className="w-full min-h-[80px] p-3 rounded-lg border border-input bg-background/50 focus:bg-background text-sm focus:ring-2 focus:ring-primary/20 focus:border-primary transition-all resize-y"
                    />
                </div>

                <SwitchRow
                    icon={formState.skipConsistencyCheck ? ShieldOff : ShieldCheck}
                    label="角色一致性检测"
                    description="开启后，系统会自动检测生成图中的角色特征是否符合设定"
                    checked={!formState.skipConsistencyCheck}
                    onCheckedChange={(checked) => updateField("skipConsistencyCheck", !checked)}
                />

                <SwitchRow
                    icon={Laugh}
                    label="沙雕漫模式（长条 9–12 格）"
                    description="仅创建时可设置"
                    checked={formState.sandiaoMode}
                    onCheckedChange={() => { }}
                    disabled
                />
            </div>
        </div>
    );
}
