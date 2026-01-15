import { useState, useRef, useEffect } from "react";
import { Laugh, Wand2, Image as ImageIcon, Upload, X, Loader2 } from "lucide-react";
import Image from "next/image";
import { ChipSelector, Separator, SwitchRow, Button, useToast } from "@/components/ui";
import { REPRESENTATION_TYPES, STYLE_PRESET_CATALOG, type RepresentationType } from "@/lib/style/profiles";
import { SORA_STYLES } from "@/lib/video/soraStyles";

import type { SeriesFormState } from "@/types/series";

interface SeriesStyleSettingsProps {
    formState: SeriesFormState;
    updateField: <K extends keyof SeriesFormState>(key: K, value: SeriesFormState[K]) => void;
    seriesId: string;
    onRefreshSeries?: () => void;
}

interface StyleReferenceImage {
    imageUrl: string;
    thumbnailUrl?: string | null;
}

export function SeriesStyleSettings({ formState, updateField, seriesId, onRefreshSeries }: SeriesStyleSettingsProps) {
    const toast = useToast();
    const fileInputRef = useRef<HTMLInputElement>(null);
    const [styleReferenceImages, setStyleReferenceImages] = useState<StyleReferenceImage[]>([]);
    const [isLoadingImages, setIsLoadingImages] = useState(true);
    const [isUploading, setIsUploading] = useState(false);
    const [deletingIndex, setDeletingIndex] = useState<number | null>(null);

    // Load style reference images
    useEffect(() => {
        const loadImages = async () => {
            try {
                const res = await fetch(`/api/series/${seriesId}/style-reference/image`);
                if (!res.ok) throw new Error("Failed to load images");
                const data = await res.json();
                setStyleReferenceImages(data.images || []);
            } catch (err) {
                console.error("Failed to load style reference images:", err);
            } finally {
                setIsLoadingImages(false);
            }
        };
        loadImages();
    }, [seriesId]);

    const handleImageUpload = async (event: React.ChangeEvent<HTMLInputElement>) => {
        const file = event.target.files?.[0];
        if (!file) return;

        if (!file.type.startsWith("image/")) {
            toast.error("请选择图片文件");
            return;
        }

        setIsUploading(true);
        try {
            const formDataToUpload = new FormData();
            formDataToUpload.append("file", file);

            const res = await fetch(`/api/series/${seriesId}/style-reference/image`, {
                method: "POST",
                body: formDataToUpload,
            });

            if (!res.ok) {
                const data = await res.json();
                throw new Error(data.error || "上传失败");
            }

            const result = await res.json();
            setStyleReferenceImages(result.images || []);
            toast.success("风格参考图上传成功");
            onRefreshSeries?.();
        } catch (err) {
            toast.error(err instanceof Error ? err.message : "上传失败");
        } finally {
            setIsUploading(false);
            if (fileInputRef.current) {
                fileInputRef.current.value = "";
            }
        }
    };

    const handleDeleteImage = async (index: number) => {
        if (!confirm("确定要删除这张风格参考图吗？")) return;

        setDeletingIndex(index);
        try {
            const image = styleReferenceImages[index];
            const res = await fetch(`/api/series/${seriesId}/style-reference/image?imageUrl=${encodeURIComponent(image.imageUrl)}`, {
                method: "DELETE",
            });

            if (!res.ok) {
                const data = await res.json();
                throw new Error(data.error || "删除失败");
            }

            const result = await res.json();
            setStyleReferenceImages(result.images || []);
            toast.success("风格参考图已删除");
            onRefreshSeries?.();
        } catch (err) {
            toast.error(err instanceof Error ? err.message : "删除失败");
        } finally {
            setDeletingIndex(null);
        }
    };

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

            {/* Style Reference Images Section */}
            <div>
                <div className="mb-4">
                    <h3 className="text-lg font-semibold">风格参考图</h3>
                    <p className="text-sm text-muted-foreground">上传参考图用于统一角色、场景、物品的生成风格（画风、线条、着色方式等）</p>
                </div>

                <div className="p-6 rounded-xl border bg-card shadow-sm space-y-4">
                    {/* Upload Button */}
                    <div className="flex items-center gap-4">
                        <input
                            ref={fileInputRef}
                            type="file"
                            accept="image/*"
                            onChange={handleImageUpload}
                            className="hidden"
                        />
                        <Button
                            onClick={() => fileInputRef.current?.click()}
                            disabled={isUploading}
                            variant="outline"
                            className="flex items-center gap-2"
                        >
                            {isUploading ? (
                                <>
                                    <Loader2 className="h-4 w-4 animate-spin" />
                                    上传中...
                                </>
                            ) : (
                                <>
                                    <Upload className="h-4 w-4" />
                                    上传参考图
                                </>
                            )}
                        </Button>
                        <span className="text-sm text-muted-foreground">
                            支持多张参考图，用于更好地定义风格
                        </span>
                    </div>

                    {/* Images Grid */}
                    {isLoadingImages ? (
                        <div className="flex items-center justify-center py-8">
                            <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
                        </div>
                    ) : styleReferenceImages.length > 0 ? (
                        <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4">
                            {styleReferenceImages.map((img, index) => (
                                <div
                                    key={index}
                                    className="relative group aspect-square rounded-lg border border-input bg-muted overflow-hidden"
                                >
                                    <Image
                                        src={img.thumbnailUrl || img.imageUrl}
                                        alt={`风格参考图 ${index + 1}`}
                                        fill
                                        sizes="(max-width: 768px) 50vw, (max-width: 1200px) 33vw, 25vw"
                                        className="object-cover"
                                    />
                                    <div className="absolute inset-0 bg-black/0 group-hover:bg-black/40 transition-colors flex items-center justify-center opacity-0 group-hover:opacity-100">
                                        <Button
                                            variant="destructive"
                                            size="sm"
                                            onClick={() => handleDeleteImage(index)}
                                            disabled={deletingIndex === index}
                                            className="flex items-center gap-2"
                                        >
                                            {deletingIndex === index ? (
                                                <Loader2 className="h-3 w-3 animate-spin" />
                                            ) : (
                                                <X className="h-3 w-3" />
                                            )}
                                            删除
                                        </Button>
                                    </div>
                                </div>
                            ))}
                        </div>
                    ) : (
                        <div className="flex flex-col items-center justify-center py-12 text-center border-2 border-dashed border-muted rounded-lg">
                            <ImageIcon className="h-12 w-12 text-muted-foreground mb-4" />
                            <p className="text-sm text-muted-foreground mb-2">暂无风格参考图</p>
                            <p className="text-xs text-muted-foreground">上传参考图以统一生成风格</p>
                        </div>
                    )}
                </div>
            </div>
        </div>
    );
}
