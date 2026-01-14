import { Laugh, Wand2 } from "lucide-react";
import { ChipSelector, Separator, SwitchRow } from "@/components/ui";
import { REPRESENTATION_TYPES, STYLE_PRESET_CATALOG, type RepresentationType } from "@/lib/style/profiles";
import { SORA_STYLES } from "@/lib/video/soraStyles";

import type { SeriesFormState } from "@/types/series";

interface SeriesStyleSettingsProps {
    formState: SeriesFormState;
    updateField: <K extends keyof SeriesFormState>(key: K, value: SeriesFormState[K]) => void;
}

export function SeriesStyleSettings({ formState, updateField }: SeriesStyleSettingsProps) {
    return (
        <div className="space-y-6">
            <div>
                <h3 className="text-lg font-semibold">美术风格</h3>
                <p className="text-sm text-muted-foreground">定义系列的整体视觉基调</p>
            </div>

            <div className="p-6 rounded-xl border bg-card shadow-sm space-y-6">
                <ChipSelector
                    label="默认表现类型"
                    options={REPRESENTATION_TYPES.map(t => ({ value: t.value, label: t.label }))}
                    value={formState.representationType}
                    onChange={(v) => { updateField("representationType", v as RepresentationType); updateField("stylePreset", null); }}
                    note="系列下所有新项目的默认设置"
                />

                {/* Dynamic Style Presets based on Type */}
                {formState.representationType && (
                    <ChipSelector
                        label="默认风格预设"
                        options={STYLE_PRESET_CATALOG[formState.representationType].map(p => ({ value: p.id, label: p.label }))}
                        value={formState.stylePreset}
                        onChange={(v) => updateField("stylePreset", v)}
                        allowNull
                        note="该表现类型下的具体流派"
                    />
                )}

                <SwitchRow
                    icon={Laugh}
                    label="沙雕漫模式（长条 9–12 格）"
                    description="开启后，默认按长条节奏生成分镜（仅漫画生效）"
                    checked={formState.sandiaoMode}
                    onCheckedChange={(checked) => updateField("sandiaoMode", checked)}
                />

                <div className="space-y-3">
                    <div className="flex items-center gap-2">
                        <Wand2 className="h-4 w-4 text-primary" />
                        <label className="text-sm font-medium">风格细节 (Prompt Detail)</label>
                    </div>
                    <textarea
                        placeholder="例如：noir lighting, gritty texture, cinematic composition..."
                        value={formState.styleDetail}
                        onChange={(e) => updateField("styleDetail", e.target.value)}
                        className="w-full min-h-[100px] p-4 rounded-lg border border-input bg-background/50 focus:bg-background text-sm leading-relaxed focus:ring-2 focus:ring-primary/20 focus:border-primary transition-all resize-y"
                    />
                </div>

                <ChipSelector
                    label="拍摄风格 (Cinematic Style)"
                    options={[
                        { value: '', label: '默认' },
                        { value: 'cinematic', label: '🎬 电影化' },
                        { value: 'documentary', label: '📹 纪录片' },
                        { value: 'music_video', label: '🎵 MV风格' },
                        { value: 'vlog', label: '📱 Vlog' },
                        { value: 'surveillance', label: '📷 监控' },
                    ]}
                    value={formState.cinematicStyle || ''}
                    onChange={(v) => updateField("cinematicStyle", v || null)}
                    allowNull
                    note="全局摄影语言，影响所有镜头的拍摄风格"
                />

                <ChipSelector
                    label="Sora 导演风格 (Sora Director Style)"
                    options={Object.entries(SORA_STYLES).map(([k, v]) => ({ value: k, label: v }))}
                    value={formState.soraGenerationStyle || null}
                    onChange={(v) => updateField("soraGenerationStyle", v || null)}
                    allowNull
                    note="强制指定 Sora 生成视频时的导演风格，覆盖 AI 自动选择"
                />

                <Separator />

                <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                    <div className="space-y-3">
                        <label className="text-sm font-medium text-muted-foreground">调色板 (Color Palette)</label>
                        <input
                            type="text"
                            placeholder="#FF6B6B, #FFC09F..."
                            value={formState.colorPalette}
                            onChange={(e) => updateField("colorPalette", e.target.value)}
                            className="w-full h-11 px-4 rounded-lg border border-input bg-background text-sm focus:ring-2 focus:ring-primary/20 focus:border-primary transition-all"
                        />
                    </div>
                    <div className="space-y-3">
                        <label className="text-sm font-medium text-muted-foreground">光照风格 (Lighting)</label>
                        <input
                            type="text"
                            placeholder="soft warm lighting..."
                            value={formState.lightingStyle}
                            onChange={(e) => updateField("lightingStyle", e.target.value)}
                            className="w-full h-11 px-4 rounded-lg border border-input bg-background text-sm focus:ring-2 focus:ring-primary/20 focus:border-primary transition-all"
                        />
                    </div>
                    <div className="space-y-3">
                        <label className="text-sm font-medium text-muted-foreground">纹理质感 (Texture)</label>
                        <input
                            type="text"
                            placeholder="grainy film texture..."
                            value={formState.textureStyle}
                            onChange={(e) => updateField("textureStyle", e.target.value)}
                            className="w-full h-11 px-4 rounded-lg border border-input bg-background text-sm focus:ring-2 focus:ring-primary/20 focus:border-primary transition-all"
                        />
                    </div>
                </div>

                <div className="space-y-3 pt-2">
                    <label className="text-sm font-medium text-muted-foreground">全局负向提示词 (Negative Prompt)</label>
                    <textarea
                        placeholder="text, watermark, blurry..."
                        value={formState.globalNegativePrompt}
                        onChange={(e) => updateField("globalNegativePrompt", e.target.value)}
                        className="w-full min-h-[100px] p-4 rounded-lg border border-input bg-background text-sm leading-relaxed resize-y focus:ring-2 focus:ring-primary/20 focus:border-primary transition-all"
                    />
                </div>
            </div>
        </div>
    );
}
