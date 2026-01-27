import { useState } from "react";
import Image from "next/image";
import { Badge, Button, Card, CardContent, Input, ScrollArea, Textarea } from "@/components/ui";
import { Save, User, Image as ImageIcon, Loader2, Star, Swords, Users, Briefcase, UserCircle2, BrainCircuit, History } from "lucide-react";
import type { SeriesCharacter } from "@/types/episode";
import { cn } from "@/lib/infra/utils";

interface SeriesCharacterEditFormProps {
    character: SeriesCharacter;
    onSave: (data: Partial<SeriesCharacter>) => void;
    onCancel: () => void;
    isSaving: boolean;
}

const ROLE_OPTIONS = [
    { value: "protagonist", label: "主角", icon: Star, desc: "Protagonist", color: "text-amber-500", bg: "bg-amber-500/10", border: "border-amber-200" },
    { value: "antagonist", label: "反派", icon: Swords, desc: "Antagonist", color: "text-red-500", bg: "bg-red-500/10", border: "border-red-200" },
    { value: "supporting", label: "配角", icon: Users, desc: "Supporting", color: "text-blue-500", bg: "bg-blue-500/10", border: "border-blue-200" },
    { value: "other", label: "其他", icon: UserCircle2, desc: "Other", color: "text-slate-500", bg: "bg-slate-500/10", border: "border-slate-200" },
];

export function SeriesCharacterEditForm({
    character,
    onSave,
    onCancel,
    isSaving
}: SeriesCharacterEditFormProps) {
    const [formData, setFormData] = useState({
        name: character.name,
        description: character.description || "",
        appearance: character.appearance || "",
        clothing: character.clothing || "",
        colors: character.colors || "",
        gender: character.gender || "",
        ageRange: character.ageRange || "",
        storyRole: character.storyRole || "",
        personality: character.personality || "",
        imageUrl: character.imageUrl || "",
    });

    const [isValidImage, setIsValidImage] = useState(true);

    const handleChange = (field: string, value: string) => {
        setFormData(prev => ({ ...prev, [field]: value }));
    };

    const handleSave = () => {
        onSave(formData);
    };

    return (
        <div className="flex flex-col h-full overflow-hidden">
            {/* Header */}
            <div className="flex items-center justify-between px-6 py-4 border-b bg-muted/10 shrink-0">
                <div className="flex items-center gap-3">
                    <div className="h-10 w-10 rounded-xl bg-blue-500/10 flex items-center justify-center text-blue-600 border border-blue-200/50">
                        <User className="h-5 w-5" />
                    </div>
                    <div>
                        <h3 className="text-lg font-semibold tracking-tight">编辑角色</h3>
                        <p className="text-xs text-muted-foreground">配置角色档案，确立核心设定</p>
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

            {/* Compact Content */}
            <ScrollArea className="flex-1">
                <div className="px-6 py-6 lg:px-8 max-w-6xl mx-auto">
                    <div className="grid grid-cols-1 md:grid-cols-12 gap-6">
                        {/* Left: Metadata & Descriptions */}
                        <div className="md:col-span-7 space-y-5">
                            <Card className="bg-card/70 border-border/70 shadow-sm overflow-hidden">
                                <CardContent className="p-0">
                                    <div className="px-4 py-2 bg-muted/30 border-b flex items-center justify-between">
                                        <span className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground">基础档案</span>
                                    </div>
                                    <div className="p-4 space-y-4">
                                        <div className="space-y-1.5">
                                            <label className="text-xs font-medium">角色姓名</label>
                                            <Input
                                                value={formData.name}
                                                onChange={(e) => handleChange("name", e.target.value)}
                                                placeholder="角色姓名"
                                                className="h-9 bg-muted/10 border-input/50"
                                            />
                                        </div>
                                        <div className="grid grid-cols-2 gap-3">
                                            <div className="space-y-1.5">
                                                <label className="text-xs font-medium">性别</label>
                                                <Input
                                                    value={formData.gender}
                                                    onChange={(e) => handleChange("gender", e.target.value)}
                                                    className="h-9 bg-muted/10 border-input/50"
                                                />
                                            </div>
                                            <div className="space-y-1.5">
                                                <label className="text-xs font-medium">年龄段</label>
                                                <Input
                                                    value={formData.ageRange}
                                                    onChange={(e) => handleChange("ageRange", e.target.value)}
                                                    className="h-9 bg-muted/10 border-input/50"
                                                />
                                            </div>
                                        </div>
                                        <div className="space-y-1.5">
                                            <label className="text-xs font-medium">剧情定位</label>
                                            <div className="grid grid-cols-4 gap-2">
                                                {ROLE_OPTIONS.map((opt) => {
                                                    const isSelected = formData.storyRole === opt.value;
                                                    return (
                                                        <button
                                                            key={opt.value}
                                                            type="button"
                                                            onClick={() => handleChange("storyRole", opt.value)}
                                                            className={cn(
                                                                "flex flex-col items-center justify-center p-2 rounded-lg border text-center transition-all",
                                                                isSelected
                                                                    ? cn("shadow-sm ring-1 ring-primary/20", opt.bg, opt.border, opt.color)
                                                                    : "border-border/60 text-muted-foreground hover:bg-muted/30"
                                                            )}
                                                        >
                                                            <opt.icon className="h-4 w-4 mb-1" />
                                                            <span className="text-[10px] font-medium">{opt.label}</span>
                                                        </button>
                                                    );
                                                })}
                                            </div>
                                        </div>
                                    </div>
                                </CardContent>
                            </Card>

                            <Card className="bg-card/70 border-border/70 shadow-sm overflow-hidden">
                                <CardContent className="p-0">
                                    <div className="px-4 py-2 bg-muted/30 border-b flex items-center justify-between">
                                        <span className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground">设定细节</span>
                                    </div>
                                    <div className="p-4 space-y-4">
                                        <div className="space-y-1.5">
                                            <label className="text-xs font-medium">视觉外貌</label>
                                            <Textarea
                                                value={formData.appearance}
                                                onChange={(e) => handleChange("appearance", e.target.value)}
                                                className="min-h-[80px] text-sm bg-muted/10"
                                            />
                                        </div>
                                        <div className="grid grid-cols-2 gap-3">
                                            <div className="space-y-1.5">
                                                <label className="text-xs font-medium">服饰穿着</label>
                                                <Textarea
                                                    value={formData.clothing}
                                                    onChange={(e) => handleChange("clothing", e.target.value)}
                                                    className="min-h-[80px] text-sm bg-muted/10"
                                                />
                                            </div>
                                            <div className="space-y-1.5">
                                                <label className="text-xs font-medium">性格特征</label>
                                                <Textarea
                                                    value={formData.personality}
                                                    onChange={(e) => handleChange("personality", e.target.value)}
                                                    className="min-h-[80px] text-sm bg-muted/10"
                                                />
                                            </div>
                                        </div>
                                        <div className="grid grid-cols-2 gap-3">
                                            <div className="space-y-1.5">
                                                <label className="text-xs font-medium">色彩/标志</label>
                                                <Input
                                                    value={formData.colors}
                                                    onChange={(e) => handleChange("colors", e.target.value)}
                                                    className="h-9 bg-muted/10"
                                                />
                                            </div>
                                            <div className="space-y-1.5">
                                                <label className="text-xs font-medium">简介</label>
                                                <Input
                                                    value={formData.description}
                                                    onChange={(e) => handleChange("description", e.target.value)}
                                                    className="h-9 bg-muted/10"
                                                />
                                            </div>
                                        </div>
                                    </div>
                                </CardContent>
                            </Card>
                        </div>

                        {/* Right: Reference Image (Priority) */}
                        <div className="md:col-span-5 space-y-5">
                            <Card className="border-border/70 bg-card/80 shadow-md overflow-hidden">
                                <CardContent className="p-0">
                                    <div className="px-4 py-2 bg-muted/30 border-b flex items-center justify-between">
                                        <span className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground flex items-center gap-1.5">
                                            <ImageIcon className="h-3 w-3" />
                                            形象参考图
                                        </span>
                                    </div>
                                    <div className="p-4 space-y-4">
                                        <div className="aspect-[3/4] w-full rounded-xl border border-border/60 bg-muted/20 overflow-hidden relative group">
                                            {formData.imageUrl ? (
                                                <Image
                                                    src={formData.imageUrl}
                                                    alt="Preview"
                                                    fill
                                                    sizes="(max-width: 1024px) 100vw, 40vw"
                                                    className="object-cover"
                                                    onLoad={() => setIsValidImage(true)}
                                                    onError={() => setIsValidImage(false)}
                                                    unoptimized
                                                />
                                            ) : (
                                                <div className="absolute inset-0 flex flex-col items-center justify-center text-muted-foreground/40 gap-2">
                                                    <ImageIcon className="h-10 w-10 opacity-30" />
                                                    <span className="text-[11px]">暂无参考图预览</span>
                                                </div>
                                            )}
                                        </div>
                                        <div className="space-y-1.5">
                                            <label className="text-xs font-medium">图片 URL</label>
                                            <Input
                                                value={formData.imageUrl}
                                                onChange={(e) => handleChange("imageUrl", e.target.value)}
                                                placeholder="输入图片 URL..."
                                                className="bg-muted/10 font-mono text-[11px]"
                                            />
                                        </div>
                                    </div>
                                </CardContent>
                            </Card>

                            <div className="p-4 rounded-xl border border-dashed border-border/60 bg-muted/10">
                                <h4 className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground mb-2 flex items-center gap-1.5">
                                    <BrainCircuit className="h-3 w-3" />
                                    填写建议
                                </h4>
                                <ul className="text-[11px] text-muted-foreground space-y-2">
                                    <li className="flex gap-2">
                                        <div className="h-1.5 w-1.5 rounded-full bg-blue-500/40 shrink-0 mt-1" />
                                        <span>外貌描述建议包含发型、关键五官和体型。</span>
                                    </li>
                                    <li className="flex gap-2">
                                        <div className="h-1.5 w-1.5 rounded-full bg-blue-500/40 shrink-0 mt-1" />
                                        <span>性格特征将直接影响 AI 对台词语气和神态的推荐。</span>
                                    </li>
                                    <li className="flex gap-2">
                                        <div className="h-1.5 w-1.5 rounded-full bg-blue-500/40 shrink-0 mt-1" />
                                        <span>上传清晰的三视图或面部特写作为视觉基准。</span>
                                    </li>
                                </ul>
                            </div>
                        </div>
                    </div>
                </div>
            </ScrollArea>
        </div>
    );
}
