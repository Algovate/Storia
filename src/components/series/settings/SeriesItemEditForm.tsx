import { useState, useRef } from "react";
import { Save, Package, Image as ImageIcon, Loader2, Sword, Wrench, Sparkles, Hammer, Heart, Upload, X } from "lucide-react";
import { Badge, Button, Card, CardContent, ScrollArea } from "@/components/ui";
import { Input } from "@/components/ui/Input";
import Image from "next/image";
import type { SeriesItem } from "@/types/episode";
import { cn } from "@/lib/infra/utils";
import { useToast } from "@/components/ui";

interface SeriesItemEditFormProps {
    item: SeriesItem;
    seriesId: string;
    onSave: (data: Partial<SeriesItem>) => void;
    onCancel: () => void;
    isSaving: boolean;
}

const CATEGORY_OPTIONS = [
    { value: "weapon", label: "武器", icon: Sword, desc: "Weapon" },
    { value: "prop", label: "道具", icon: Package, desc: "Prop" },
    { value: "decoration", label: "装饰", icon: Sparkles, desc: "Decoration" },
    { value: "tool", label: "工具", icon: Wrench, desc: "Tool" },
    { value: "creature", label: "生物", icon: Heart, desc: "Creature" },
    { value: "other", label: "其他", icon: Hammer, desc: "Other" },
];

export function SeriesItemEditForm({
    item,
    seriesId,
    onSave,
    onCancel,
    isSaving
}: SeriesItemEditFormProps) {
    const toast = useToast();
    const [formData, setFormData] = useState({
        name: item.name,
        description: item.description || "",
        category: item.category || "other",
        imageUrl: item.imageUrl || "",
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

            const res = await fetch(`/api/series/${seriesId}/items/${item.id}/image`, {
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

        if (!imageUrl.trim()) {
            return;
        }

        if (imageUrl !== item.imageUrl) {
            try {
                const res = await fetch(`/api/series/${seriesId}/items/${item.id}/image`, {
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
                setFormData(prev => ({ ...prev, imageUrl: item.imageUrl || "" }));
            }
        }
    };

    const handleDeleteImage = async () => {
        if (!item.imageUrl) return;

        if (!confirm("确定要删除这张图片吗？")) return;

        setIsDeletingImage(true);
        try {
            const res = await fetch(`/api/series/${seriesId}/items/${item.id}/image`, {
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
                    <div className="h-10 w-10 rounded-xl bg-blue-500/10 flex items-center justify-center text-blue-600 border border-blue-200/50">
                        <Package className="h-5 w-5" />
                    </div>
                    <div>
                        <h3 className="text-lg font-semibold tracking-tight">编辑物品</h3>
                        <p className="text-xs text-muted-foreground">配置物品详情，这会影响故事的一致性</p>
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
                        className="h-8 bg-blue-600 hover:bg-blue-700"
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
                                            物品名称 <span className="text-destructive">*</span>
                                        </label>
                                        <Input
                                            value={formData.name}
                                            onChange={(e) => handleChange("name", e.target.value)}
                                            placeholder="例如：魔法剑、时光机器、神秘护符..."
                                            className="h-11 text-base bg-muted/20 border-input/50 focus:bg-background transition-colors"
                                        />
                                    </div>
                                    <div className="space-y-2">
                                        <div className="flex items-center justify-between">
                                            <label className="text-sm font-medium">物品描述</label>
                                            <span className="text-[11px] text-muted-foreground">用于列表与搜索</span>
                                        </div>
                                        <textarea
                                            value={formData.description}
                                            onChange={(e) => handleChange("description", e.target.value)}
                                            placeholder="物品的外观、用途、特殊属性等..."
                                            className="w-full min-h-[90px] p-4 rounded-xl border border-input/50 bg-muted/20 text-sm focus:ring-1 focus:ring-blue-500 focus:border-blue-500 resize-y leading-relaxed"
                                        />
                                    </div>
                                </CardContent>
                            </Card>

                            <Card className="bg-card/70 border-border/70 shadow-sm">
                                <CardContent className="p-5 space-y-4">
                                    <div className="flex items-center justify-between">
                                        <label className="text-sm font-medium">物品类别 (Category)</label>
                                        <Badge variant="secondary" className="h-6 px-2 text-[11px]">可选</Badge>
                                    </div>
                                    <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
                                        {CATEGORY_OPTIONS.map((opt) => {
                                            const Icon = opt.icon;
                                            const isSelected = formData.category === opt.value;
                                            return (
                                                <button
                                                    key={opt.value}
                                                    type="button"
                                                    onClick={() => handleChange("category", opt.value)}
                                                    className={cn(
                                                        "flex items-start gap-3 p-3 rounded-xl border text-left transition-all duration-150 hover:-translate-y-[1px]",
                                                        isSelected
                                                            ? "shadow-md ring-2 ring-blue-500/20 border-blue-300 bg-blue-50/70 text-blue-800"
                                                            : "border-border/60 hover:border-border/80 text-muted-foreground"
                                                    )}
                                                >
                                                    <Icon className={cn("h-6 w-6", isSelected ? "text-blue-500" : "opacity-70")} />
                                                    <div className="leading-tight">
                                                        <div className="text-xs font-semibold">{opt.label}</div>
                                                        <div className="text-[10px] opacity-70 mt-0.5">{opt.desc}</div>
                                                    </div>
                                                </button>
                                            );
                                        })}
                                    </div>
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
                                                {item.imageUrl && (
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
                                        上传物品的参考图片，有助于保持视觉一致性。
                                    </p>
                                </CardContent>
                            </Card>
                        </div>
                    </div>
                </div>
            </ScrollArea>
        </div>
    );
}
