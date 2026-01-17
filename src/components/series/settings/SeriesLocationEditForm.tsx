import { useState, useRef } from "react";
import { Save, MapPin, Image as ImageIcon, Loader2, Home, Trees, Building2, Ticket, Tent, Globe, Zap, Box, Upload, X } from "lucide-react";
import { Badge, Button, Card, CardContent, ScrollArea } from "@/components/ui";
import { Input } from "@/components/ui/Input";
import Image from "next/image";
import type { SeriesLocation } from "@/types/episode";
import { cn } from "@/lib/infra/utils";
import { useToast } from "@/components/ui";

interface SeriesLocationEditFormProps {
    location: SeriesLocation;
    seriesId: string;
    onSave: (data: Partial<SeriesLocation>) => void;
    onCancel: () => void;
    isSaving: boolean;
}

const SETTING_OPTIONS = [
    { value: "indoor", label: "室内", icon: Home, desc: "Indoor" },
    { value: "outdoor", label: "室外", icon: Trees, desc: "Outdoor" },
    { value: "urban", label: "城市", icon: Building2, desc: "Urban" },
    { value: "nature", label: "自然", icon: Tent, desc: "Nature" },
    { value: "fantasy", label: "奇幻", icon: Ticket, desc: "Fantasy" }, // Ticket as placeholder for magical/fantasy
    { value: "scifi", label: "科幻", icon: Zap, desc: "Sci-Fi" },
    { value: "space", label: "太空", icon: Globe, desc: "Space" },
    { value: "other", label: "其他", icon: Box, desc: "Other" },
];

const MOOD_OPTIONS = [
    { value: "bright", label: "明亮", color: "bg-amber-400" },
    { value: "dark", label: "黑暗", color: "bg-slate-700" },
    { value: "warm", label: "温暖", color: "bg-orange-500" },
    { value: "cold", label: "冷清", color: "bg-cyan-500" },
    { value: "mysterious", label: "神秘", color: "bg-purple-600" },
    { value: "tense", label: "紧张", color: "bg-red-600" },
    { value: "peaceful", label: "宁静", color: "bg-emerald-500" },
    { value: "chaotic", label: "混乱", color: "bg-pink-600" },
];

export function SeriesLocationEditForm({
    location,
    seriesId,
    onSave,
    onCancel,
    isSaving
}: SeriesLocationEditFormProps) {
    const toast = useToast();
    const [formData, setFormData] = useState({
        name: location.name,
        description: location.description || "",
        setting: location.setting || "other",
        mood: location.mood || "peaceful",
        imageUrl: location.imageUrl || "",
    });

    // Image validation state
    const [isValidImage, setIsValidImage] = useState(true);
    const [isUploadingImage, setIsUploadingImage] = useState(false);
    const [isDeletingImage, setIsDeletingImage] = useState(false);
    const fileInputRef = useRef<HTMLInputElement>(null);

    const handleChange = (field: string, value: string) => {
        setFormData(prev => ({ ...prev, [field]: value }));
    };

    const handleSave = () => {
        onSave(formData);
    };

    const handleImageUpload = async (event: React.ChangeEvent<HTMLInputElement>) => {
        const file = event.target.files?.[0];
        if (!file) return;

        if (!file.type.startsWith("image/")) {
            toast.error("请选择图片文件");
            return;
        }

        setIsUploadingImage(true);
        try {
            const formDataToUpload = new FormData();
            formDataToUpload.append("file", file);

            const res = await fetch(`/api/series/${seriesId}/locations/${location.id}/image`, {
                method: "POST",
                body: formDataToUpload,
            });

            if (!res.ok) {
                const data = await res.json();
                throw new Error(data.error || "上传失败");
            }

            const result = await res.json();
            setFormData(prev => ({ ...prev, imageUrl: result.imageUrl || "" }));
            setIsValidImage(true);
            toast.success("图片上传成功");
        } catch (err) {
            toast.error(err instanceof Error ? err.message : "上传失败");
        } finally {
            setIsUploadingImage(false);
            if (fileInputRef.current) {
                fileInputRef.current.value = "";
            }
        }
    };

    const handleImageUrlChange = async (imageUrl: string) => {
        setFormData(prev => ({ ...prev, imageUrl }));

        // If URL is empty, it means user is clearing it, but we don't auto-delete
        // User needs to explicitly click delete button or clear the field and save
        if (!imageUrl.trim()) {
            return;
        }

        // Auto-save URL if it's different from current
        if (imageUrl !== location.imageUrl) {
            try {
                const res = await fetch(`/api/series/${seriesId}/locations/${location.id}/image`, {
                    method: "PATCH",
                    headers: { "Content-Type": "application/json" },
                    body: JSON.stringify({ imageUrl }),
                });

                if (!res.ok) {
                    const data = await res.json();
                    throw new Error(data.error || "更新失败");
                }

                const result = await res.json();
                setFormData(prev => ({ ...prev, imageUrl: result.imageUrl || "" }));
                setIsValidImage(true);
                toast.success("图片 URL 已更新");
            } catch (err) {
                toast.error(err instanceof Error ? err.message : "更新失败");
                // Revert on error
                setFormData(prev => ({ ...prev, imageUrl: location.imageUrl || "" }));
            }
        }
    };

    const handleDeleteImage = async () => {
        if (!location.imageUrl) return;

        if (!confirm("确定要删除这张图片吗？")) return;

        setIsDeletingImage(true);
        try {
            const res = await fetch(`/api/series/${seriesId}/locations/${location.id}/image`, {
                method: "DELETE",
            });

            if (!res.ok) {
                const data = await res.json();
                throw new Error(data.error || "删除失败");
            }

            setFormData(prev => ({ ...prev, imageUrl: "" }));
            toast.success("图片已删除");
        } catch (err) {
            toast.error(err instanceof Error ? err.message : "删除失败");
        } finally {
            setIsDeletingImage(false);
        }
    };

    return (
        <div className="flex flex-col h-full overflow-hidden">
            {/* Header */}
            <div className="flex items-center justify-between px-6 py-4 border-b bg-muted/10 shrink-0">
                <div className="flex items-center gap-3">
                    <div className="h-10 w-10 rounded-xl bg-orange-500/10 flex items-center justify-center text-orange-600 border border-orange-200/50">
                        <MapPin className="h-5 w-5" />
                    </div>
                    <div>
                        <h3 className="text-lg font-semibold tracking-tight">编辑地点</h3>
                        <p className="text-xs text-muted-foreground">配置地点详情，这会影响故事的一致性</p>
                    </div>
                </div>
                <div className="flex gap-2">
                    <Button variant="ghost" size="sm" onClick={onCancel} className="h-8">
                        取消
                    </Button>
                    <Button
                        size="sm"
                        onClick={handleSave}
                        disabled={isSaving || !formData.name.trim()}
                        className="h-8 bg-orange-600 hover:bg-orange-700"
                    >
                        {isSaving ? (
                            <>
                                <Loader2 className="h-3.5 w-3.5 mr-1.5 animate-spin" />
                                保存中
                            </>
                        ) : (
                            <>
                                <Save className="h-3.5 w-3.5 mr-1.5" />
                                保存更改
                            </>
                        )}
                    </Button>
                </div>
            </div>

            {/* Scrollable Content */}
            <ScrollArea className="flex-1">
                <div className="p-6 lg:p-8 max-w-7xl mx-auto space-y-6">
                    <div className="grid grid-cols-12 gap-6">
                        <div className="col-span-12 lg:col-span-7 space-y-6">
                            <Card className="bg-card/70 border-border/70 shadow-sm">
                                <CardContent className="p-5 space-y-4">
                                    <div className="space-y-2">
                                        <label className="text-sm font-medium flex items-center gap-1.5">
                                            地点名称 <span className="text-destructive">*</span>
                                        </label>
                                        <Input
                                            value={formData.name}
                                            onChange={(e) => handleChange("name", e.target.value)}
                                            placeholder="例如：主角公寓、中央公园、星际飞船驾驶舱..."
                                            className="h-11 text-base bg-muted/20 border-input/50 focus:bg-background transition-colors"
                                        />
                                    </div>
                                    <div className="space-y-2">
                                        <div className="flex items-center justify-between">
                                            <label className="text-sm font-medium">一句话描述</label>
                                            <span className="text-[11px] text-muted-foreground">用于列表与搜索</span>
                                        </div>
                                        <textarea
                                            value={formData.description}
                                            onChange={(e) => handleChange("description", e.target.value)}
                                            placeholder="地点视觉特征、布局、光照、色彩等..."
                                            className="w-full min-h-[90px] p-4 rounded-xl border border-input/50 bg-muted/20 text-sm focus:ring-1 focus:ring-orange-500 focus:border-orange-500 resize-y leading-relaxed"
                                        />
                                    </div>
                                </CardContent>
                            </Card>

                            <Card className="bg-card/70 border-border/70 shadow-sm">
                                <CardContent className="p-5 space-y-4">
                                    <div className="flex items-center justify-between">
                                        <label className="text-sm font-medium">地点类型 (Setting)</label>
                                        <Badge variant="secondary" className="h-6 px-2 text-[11px]">桌面优先</Badge>
                                    </div>
                                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                                        {SETTING_OPTIONS.map((opt) => {
                                            const Icon = opt.icon;
                                            const isSelected = formData.setting === opt.value;
                                            return (
                                                <button
                                                    key={opt.value}
                                                    type="button"
                                                    onClick={() => handleChange("setting", opt.value)}
                                                    className={cn(
                                                        "flex items-start gap-3 p-3 rounded-xl border text-left transition-all duration-150 hover:-translate-y-[1px]",
                                                        isSelected
                                                            ? "shadow-md ring-2 ring-orange-500/20 border-orange-300 bg-orange-50/70 text-orange-800"
                                                            : "border-border/60 hover:border-border/80 text-muted-foreground"
                                                    )}
                                                >
                                                    <Icon className={cn("h-6 w-6", isSelected ? "text-orange-500" : "opacity-70")} />
                                                    <div className="leading-tight">
                                                        <div className="text-xs font-semibold">{opt.label}</div>
                                                        <div className="text-[10px] opacity-70 mt-0.5">{opt.desc}</div>
                                                    </div>
                                                </button>
                                            );
                                        })}
                                    </div>

                                    <div className="space-y-3 pt-1">
                                        <label className="text-sm font-medium">氛围基调 (Mood)</label>
                                        <div className="flex flex-wrap gap-2">
                                            {MOOD_OPTIONS.map((opt) => {
                                                const isSelected = formData.mood === opt.value;
                                                return (
                                                    <button
                                                        key={opt.value}
                                                        type="button"
                                                        onClick={() => handleChange("mood", opt.value)}
                                                        className={cn(
                                                            "flex items-center gap-2 px-3 py-1.5 rounded-full border text-xs font-medium transition-all duration-150",
                                                            isSelected
                                                                ? "border-primary/50 bg-primary/5 text-primary ring-1 ring-primary/20"
                                                                : "border-transparent bg-muted text-muted-foreground hover:bg-muted/80"
                                                        )}
                                                    >
                                                        <span className={cn("w-2 h-2 rounded-full", opt.color)} />
                                                        {opt.label}
                                                    </button>
                                                );
                                            })}
                                        </div>
                                    </div>
                                </CardContent>
                            </Card>

                            <Card className="bg-card/70 border-border/70 shadow-sm">
                                <CardContent className="p-5 space-y-3">
                                    <div className="flex items-center justify-between">
                                        <label className="text-sm font-medium">视觉细节</label>
                                        <span className="text-[11px] text-muted-foreground">桌面补全要点</span>
                                    </div>
                                    <textarea
                                        value={formData.description}
                                        onChange={(e) => handleChange("description", e.target.value)}
                                        placeholder="空间布局（前/中/后景）、材质、光源方向、色彩基调、标志性道具。"
                                        className="w-full min-h-[160px] p-4 rounded-xl border border-input/50 bg-muted/20 text-sm focus:ring-1 focus:ring-orange-500 focus:border-orange-500 resize-y leading-relaxed"
                                    />
                                    <ul className="text-xs text-muted-foreground space-y-1.5">
                                        <li>• 标明可重复的锚点：窗台、海报、霓虹牌</li>
                                        <li>• 写清光照与时间：傍晚暖光 / 夜间霓虹</li>
                                        <li>• 色板提示：橙青对比、灰蓝低饱和</li>
                                    </ul>
                                </CardContent>
                            </Card>
                        </div>

                        <div className="col-span-12 lg:col-span-5 space-y-5 lg:sticky lg:top-6 self-start">
                            <Card className="border-border/70 bg-card/80 shadow-md">
                                <CardContent className="p-5 space-y-3">
                                    <div className="flex items-center justify-between">
                                        <span className="flex items-center gap-1.5 text-sm font-medium">
                                            <ImageIcon className="h-4 w-4 text-muted-foreground" />
                                            参考图 (Image)
                                        </span>
                                        {formData.imageUrl && (
                                            <Badge variant={isValidImage ? "outline" : "error"} className="text-[10px] h-5 px-1.5">
                                                {isValidImage ? "有效链接" : "无效链接"}
                                            </Badge>
                                        )}
                                    </div>

                                    <div className="aspect-[3/4] w-full rounded-xl border-2 border-dashed border-muted-foreground/20 bg-muted/10 overflow-hidden relative group">
                                        {formData.imageUrl ? (
                                            <>
                                                <Image
                                                    src={formData.imageUrl}
                                                    alt="Preview"
                                                    fill
                                                    className="object-cover transition-opacity duration-300"
                                                    onLoad={() => setIsValidImage(true)}
                                                    onError={() => setIsValidImage(false)}
                                                    sizes="(max-width: 768px) 100vw, 50vw"
                                                    unoptimized
                                                />
                                                <div className="absolute inset-x-0 bottom-0 p-3 bg-gradient-to-t from-black/60 to-transparent">
                                                    <p className="text-white text-xs truncate opacity-80">{formData.name}</p>
                                                </div>
                                                {location.imageUrl && (
                                                    <div className="absolute top-2 right-2">
                                                        <Button
                                                            size="icon"
                                                            variant="destructive"
                                                            className="h-8 w-8"
                                                            onClick={handleDeleteImage}
                                                            disabled={isDeletingImage}
                                                            title="删除图片"
                                                        >
                                                            {isDeletingImage ? (
                                                                <Loader2 className="h-4 w-4 animate-spin" />
                                                            ) : (
                                                                <X className="h-4 w-4" />
                                                            )}
                                                        </Button>
                                                    </div>
                                                )}
                                            </>
                                        ) : (
                                            <div className="absolute inset-0 flex flex-col items-center justify-center text-muted-foreground/50 gap-3">
                                                <ImageIcon className="h-12 w-12 opacity-50" />
                                                <span className="text-xs font-medium">上传图片或输入链接</span>
                                            </div>
                                        )}
                                    </div>

                                    {/* Upload Controls */}
                                    <div className="flex gap-2">
                                        <input
                                            ref={fileInputRef}
                                            type="file"
                                            accept="image/*"
                                            onChange={handleImageUpload}
                                            className="hidden"
                                        />
                                        <Button
                                            type="button"
                                            variant="outline"
                                            size="sm"
                                            onClick={() => fileInputRef.current?.click()}
                                            disabled={isUploadingImage || isDeletingImage}
                                            className="flex-1"
                                        >
                                            {isUploadingImage ? (
                                                <>
                                                    <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                                                    上传中...
                                                </>
                                            ) : (
                                                <>
                                                    <Upload className="h-4 w-4 mr-2" />
                                                    上传本地图片
                                                </>
                                            )}
                                        </Button>
                                    </div>

                                    {/* URL Input */}
                                    <div className="space-y-1">
                                        <label className="text-xs text-muted-foreground">或输入图片 URL</label>
                                        <Input
                                            value={formData.imageUrl}
                                            onChange={(e) => handleImageUrlChange(e.target.value)}
                                            placeholder="https://example.com/image.png"
                                            className="bg-muted/30 font-mono text-xs text-muted-foreground"
                                            disabled={isUploadingImage || isDeletingImage}
                                        />
                                    </div>

                                    <p className="text-[11px] text-muted-foreground leading-tight">
                                        桌面端建议用高清参考图，避免拉伸。可放透视/构图草图。
                                    </p>
                                </CardContent>
                            </Card>

                            <Card className="border-border/70 bg-card/60 shadow-sm">
                                <CardContent className="p-5 space-y-3">
                                    <div className="text-xs font-semibold text-muted-foreground uppercase flex items-center gap-2">
                                        快速检查
                                        <span className="h-px flex-1 bg-border" />
                                    </div>
                                    <div className="grid grid-cols-2 gap-3 text-sm">
                                        <div className="p-3 rounded-lg bg-muted/60 border border-border/60">
                                            <div className="text-[11px] text-muted-foreground">地点类型</div>
                                            <div className="font-medium">{formData.setting || "未选择"}</div>
                                        </div>
                                        <div className="p-3 rounded-lg bg-muted/60 border border-border/60">
                                            <div className="text-[11px] text-muted-foreground">氛围</div>
                                            <div className="font-medium">{formData.mood || "未选择"}</div>
                                        </div>
                                        <div className="p-3 rounded-lg bg-muted/60 border border-border/60">
                                            <div className="text-[11px] text-muted-foreground">关键色彩</div>
                                            <div className="font-medium truncate">{formData.description ? "已填写" : "未填写"}</div>
                                        </div>
                                        <div className="p-3 rounded-lg bg-muted/60 border border-border/60">
                                            <div className="text-[11px] text-muted-foreground">参考图</div>
                                            <div className="font-medium">{formData.imageUrl ? "已上传链接" : "未提供"}</div>
                                        </div>
                                    </div>
                                    <ul className="text-xs text-muted-foreground space-y-1.5">
                                        <li>• 优先写前景/中景/远景的可复用元素</li>
                                        <li>• 标记光源方向与时间，便于生成一致</li>
                                        <li>• 参考图保持同一比例，减少裁切误差</li>
                                    </ul>
                                </CardContent>
                            </Card>
                        </div>
                    </div>
                </div>
            </ScrollArea>
        </div>
    );
}
