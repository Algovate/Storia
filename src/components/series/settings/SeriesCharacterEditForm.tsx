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
        profession: character.profession || "",
        personality: character.personality || "",
        background: character.background || "",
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

            {/* Scrollable Content */}
            <ScrollArea className="flex-1">
                <div className="p-6 lg:p-8 max-w-7xl mx-auto space-y-6">
                    <div className="grid grid-cols-12 gap-6">
                        <div className="col-span-12 lg:col-span-7 space-y-6">
                            <Card className="bg-card/70 border-border/70 shadow-sm">
                                <CardContent className="p-5 space-y-4">
                                    <div className="space-y-2">
                                        <label className="text-sm font-medium flex items-center gap-1.5">
                                            角色姓名 <span className="text-destructive">*</span>
                                        </label>
                                        <Input
                                            value={formData.name}
                                            onChange={(e) => handleChange("name", e.target.value)}
                                            placeholder="例如：李逍遥、Harry Potter..."
                                            className="h-11 text-base bg-muted/20 border-input/50 focus:bg-background transition-colors"
                                        />
                                    </div>
                                    <div className="space-y-2">
                                        <div className="flex items-center justify-between">
                                            <label className="text-sm font-medium">一句话简介</label>
                                            <span className="text-[11px] text-muted-foreground">用于列表与搜索</span>
                                        </div>
                                        <Textarea
                                            value={formData.description}
                                            onChange={(e) => handleChange("description", e.target.value)}
                                            placeholder="简要概括角色核心特征..."
                                            className="min-h-[70px] resize-none bg-muted/20 border-input/50 text-sm"
                                        />
                                    </div>
                                </CardContent>
                            </Card>

                            <Card className="bg-card/70 border-border/70 shadow-sm">
                                <CardContent className="p-5 space-y-4">
                                    <div className="flex items-center justify-between">
                                        <label className="text-sm font-medium">剧情定位 (Story Role)</label>
                                        <Badge variant="secondary" className="h-6 px-2 text-[11px]">桌面视图</Badge>
                                    </div>
                                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                                        {ROLE_OPTIONS.map((opt) => {
                                            const Icon = opt.icon;
                                            const isSelected = formData.storyRole === opt.value;
                                            return (
                                                <button
                                                    key={opt.value}
                                                    type="button"
                                                    onClick={() => handleChange("storyRole", opt.value)}
                                                    className={cn(
                                                        "flex items-start gap-3 p-3 rounded-xl border text-left transition-all duration-150 hover:-translate-y-[1px]",
                                                        isSelected
                                                            ? cn("shadow-md ring-2 ring-primary/20", opt.bg, opt.border, opt.color)
                                                            : "border-border/60 hover:border-border/80 text-muted-foreground"
                                                    )}
                                                >
                                                    <Icon className={cn("h-6 w-6", isSelected ? "opacity-100" : "opacity-70")} />
                                                    <div className="leading-tight">
                                                        <div className="text-xs font-semibold">{opt.label}</div>
                                                        <div className="text-[10px] opacity-70 mt-0.5">{opt.desc}</div>
                                                    </div>
                                                </button>
                                            );
                                        })}
                                    </div>

                                    <div className="grid grid-cols-1 md:grid-cols-3 gap-4 pt-1">
                                        <div className="space-y-2">
                                            <label className="text-sm font-medium">性别</label>
                                            <Input
                                                value={formData.gender}
                                                onChange={(e) => handleChange("gender", e.target.value)}
                                                placeholder="男/女/未知"
                                                className="bg-muted/20"
                                            />
                                        </div>
                                        <div className="space-y-2">
                                            <label className="text-sm font-medium">年龄段</label>
                                            <Input
                                                value={formData.ageRange}
                                                onChange={(e) => handleChange("ageRange", e.target.value)}
                                                placeholder="少年/青年/老年"
                                                className="bg-muted/20"
                                            />
                                        </div>
                                        <div className="space-y-2">
                                            <label className="text-sm font-medium">职业/身份</label>
                                            <Input
                                                value={formData.profession}
                                                onChange={(e) => handleChange("profession", e.target.value)}
                                                placeholder="学生/战士..."
                                                className="bg-muted/20"
                                            />
                                        </div>
                                    </div>
                                </CardContent>
                            </Card>

                            <Card className="bg-card/70 border-border/70 shadow-sm">
                                <CardContent className="p-5 space-y-4">
                                    <div className="flex items-center justify-between">
                                        <label className="text-sm font-medium flex items-center gap-2 text-muted-foreground">
                                            <User className="h-4 w-4" />
                                            视觉 & 性格
                                        </label>
                                        <span className="text-[11px] text-muted-foreground">写满以保证一致性</span>
                                    </div>
                                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                                        <div className="space-y-2">
                                            <label className="text-sm font-medium">外貌特征 (Appearance)</label>
                                            <Textarea
                                                value={formData.appearance}
                                                onChange={(e) => handleChange("appearance", e.target.value)}
                                                placeholder="发型、五官、体型、伤疤等关键特征..."
                                                className="min-h-[110px] bg-muted/20 border-input/50"
                                            />
                                        </div>
                                        <div className="space-y-2">
                                            <label className="text-sm font-medium flex items-center gap-2 text-muted-foreground">
                                                <Briefcase className="h-4 w-4" />
                                                服饰穿着 (Clothing)
                                            </label>
                                            <Textarea
                                                value={formData.clothing}
                                                onChange={(e) => handleChange("clothing", e.target.value)}
                                                placeholder="日常装束、战斗装、局部道具..."
                                                className="min-h-[110px] bg-muted/20 border-input/50"
                                            />
                                        </div>
                                    </div>
                                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                                        <div className="space-y-2">
                                            <label className="text-sm font-medium flex items-center gap-2 text-muted-foreground">
                                                <BrainCircuit className="h-4 w-4" />
                                                性格特征 (Personality)
                                            </label>
                                            <Textarea
                                                value={formData.personality}
                                                onChange={(e) => handleChange("personality", e.target.value)}
                                                placeholder="冲动/理性、口头禅、情绪特点..."
                                                className="min-h-[100px] bg-muted/20 border-input/50"
                                            />
                                        </div>
                                        <div className="space-y-2">
                                            <label className="text-sm font-medium">色彩 / 标志元素</label>
                                            <Input
                                                value={formData.colors}
                                                onChange={(e) => handleChange("colors", e.target.value)}
                                                placeholder="示例：黑红配色、银色机械臂、蓝色围巾"
                                                className="bg-muted/20"
                                            />
                                            <p className="text-[11px] text-muted-foreground">描述道具或主色调，便于视觉一致</p>
                                        </div>
                                    </div>
                                </CardContent>
                            </Card>

                            <Card className="bg-card/70 border-border/70 shadow-sm">
                                <CardContent className="p-5 space-y-3">
                                    <label className="text-sm font-medium flex items-center gap-2 text-muted-foreground">
                                        <History className="h-4 w-4" />
                                        背景故事 (Background)
                                    </label>
                                    <Textarea
                                        value={formData.background}
                                        onChange={(e) => handleChange("background", e.target.value)}
                                        placeholder="关键事件、与其他角色的关系、悬念伏笔..."
                                        className="min-h-[120px] bg-muted/20 border-input/50"
                                    />
                                    <p className="text-[11px] text-muted-foreground leading-tight">
                                        桌面填写提示：用短句分段，突出设定钩子，便于后续剧本引用。
                                    </p>
                                </CardContent>
                            </Card>
                        </div>

                        <div className="col-span-12 lg:col-span-5 space-y-5 lg:sticky lg:top-6 self-start">
                            <Card className="border-border/70 bg-card/80 shadow-md">
                                <CardContent className="p-5 space-y-3">
                                    <div className="flex items-center justify-between">
                                        <span className="flex items-center gap-1.5 text-sm font-medium">
                                            <ImageIcon className="h-4 w-4 text-muted-foreground" />
                                            形象参考图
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
                                                    sizes="(max-width: 1024px) 100vw, 40vw"
                                                    className="object-cover transition-opacity duration-300"
                                                    onLoad={() => setIsValidImage(true)}
                                                    onError={() => setIsValidImage(false)}
                                                    unoptimized
                                                />
                                                <div className="absolute inset-x-0 bottom-0 p-3 bg-gradient-to-t from-black/60 to-transparent">
                                                    <p className="text-white text-xs truncate opacity-80">{formData.name}</p>
                                                </div>
                                            </>
                                        ) : (
                                            <div className="absolute inset-0 flex flex-col items-center justify-center text-muted-foreground/50 gap-3">
                                                <ImageIcon className="h-12 w-12 opacity-50" />
                                                <span className="text-xs font-medium">输入链接预览图片</span>
                                            </div>
                                        )}
                                    </div>

                                    <Input
                                        value={formData.imageUrl}
                                        onChange={(e) => handleChange("imageUrl", e.target.value)}
                                        placeholder="输入图片 URL..."
                                        className="bg-muted/30 font-mono text-xs text-muted-foreground"
                                    />
                                    <p className="text-[11px] text-muted-foreground leading-tight">
                                        桌面端建议使用长宽充足的清晰图片，避免压缩失真。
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
                                            <div className="text-[11px] text-muted-foreground">定位</div>
                                            <div className="font-medium">{formData.storyRole || "未选择"}</div>
                                        </div>
                                        <div className="p-3 rounded-lg bg-muted/60 border border-border/60">
                                            <div className="text-[11px] text-muted-foreground">职业</div>
                                            <div className="font-medium">{formData.profession || "未填写"}</div>
                                        </div>
                                        <div className="p-3 rounded-lg bg-muted/60 border border-border/60">
                                            <div className="text-[11px] text-muted-foreground">年龄段</div>
                                            <div className="font-medium">{formData.ageRange || "未填写"}</div>
                                        </div>
                                        <div className="p-3 rounded-lg bg-muted/60 border border-border/60">
                                            <div className="text-[11px] text-muted-foreground">色彩/道具</div>
                                            <div className="font-medium truncate">{formData.colors || "未填写"}</div>
                                        </div>
                                    </div>
                                    <ul className="text-xs text-muted-foreground space-y-1.5">
                                        <li>• 外貌/服饰使用短句，方便批量查看</li>
                                        <li>• 性格写 3-5 个关键词，保持输出一致</li>
                                        <li>• 背景可放钩子：秘密、动机、限制</li>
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
