import { Wand2 } from "lucide-react";
import { ChipSelector, Separator } from "@/components/ui";
import { REPRESENTATION_TYPES, STYLE_PRESET_CATALOG, type RepresentationType } from "@/lib/styleProfiles";

interface SeriesStyleSettingsProps {
    formState: {
        representationType: RepresentationType | null;
        stylePreset: string | null;
        styleDetail: string;
        colorPalette: string;
        lightingStyle: string;
        textureStyle: string;
        globalNegativePrompt: string;
    };
    updateField: (key: string, value: unknown) => void;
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

                <div className="space-y-2">
                    <div className="flex items-center gap-2">
                        <Wand2 className="h-3.5 w-3.5 text-primary" />
                        <label className="text-sm font-medium">风格细节 (Prompt Detail)</label>
                    </div>
                    <input
                        type="text"
                        placeholder="例如：noir lighting, gritty texture, cinematic composition..."
                        value={formState.styleDetail}
                        onChange={(e) => updateField("styleDetail", e.target.value)}
                        className="w-full h-10 px-3 rounded-lg border border-input bg-background/50 focus:bg-background text-sm focus:ring-2 focus:ring-primary/20 focus:border-primary transition-all"
                    />
                </div>

                <Separator />

                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                    <div className="space-y-2">
                        <label className="text-sm font-medium text-muted-foreground">调色板 (Color Palette)</label>
                        <input
                            type="text"
                            placeholder="#FF6B6B, #FFC09F..."
                            value={formState.colorPalette}
                            onChange={(e) => updateField("colorPalette", e.target.value)}
                            className="w-full h-9 px-3 rounded-lg border border-input bg-background text-sm"
                        />
                    </div>
                    <div className="space-y-2">
                        <label className="text-sm font-medium text-muted-foreground">光照风格 (Lighting)</label>
                        <input
                            type="text"
                            placeholder="soft warm lighting..."
                            value={formState.lightingStyle}
                            onChange={(e) => updateField("lightingStyle", e.target.value)}
                            className="w-full h-9 px-3 rounded-lg border border-input bg-background text-sm"
                        />
                    </div>
                    <div className="space-y-2">
                        <label className="text-sm font-medium text-muted-foreground">纹理质感 (Texture)</label>
                        <input
                            type="text"
                            placeholder="grainy film texture..."
                            value={formState.textureStyle}
                            onChange={(e) => updateField("textureStyle", e.target.value)}
                            className="w-full h-9 px-3 rounded-lg border border-input bg-background text-sm"
                        />
                    </div>
                </div>

                <div className="space-y-2 pt-2">
                    <label className="text-sm font-medium text-muted-foreground">全局负向提示词 (Negative Prompt)</label>
                    <textarea
                        placeholder="text, watermark, blurry..."
                        value={formState.globalNegativePrompt}
                        onChange={(e) => updateField("globalNegativePrompt", e.target.value)}
                        className="w-full min-h-[60px] p-3 rounded-lg border border-input bg-background text-sm resize-y"
                    />
                </div>
            </div>
        </div>
    );
}
