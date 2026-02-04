import { useState } from "react";
import Image from "next/image";
import { Badge, Button, Card, CardContent, Input, ScrollArea, Textarea, useToast } from "@/components/ui";
import { Save, User, Image as ImageIcon, Loader2, Star, Swords, Users, Briefcase, UserCircle2, BrainCircuit, History, Wand2, Sparkles, X } from "lucide-react";
import type { SeriesCharacter } from "@/types/episode";
import { cn } from "@/lib/infra/utils";
import { BaseCharacterFormFields } from "@/components/shared/resource/character";
import { SeriesCharacterFormManager } from "@/components/series/character/SeriesCharacterFormManager";
import { CharacterReferenceManager } from "@/components/shared/resource/character/CharacterReferenceManager";
import type { SeriesCharacterForm } from "@/types/episode";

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
    const toast = useToast();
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

    const [forms, setForms] = useState<SeriesCharacterForm[]>(character.forms || []);

    const [isValidImage, setIsValidImage] = useState(true);
    const [isGenerating, setIsGenerating] = useState(false);
    const [generatedPrompt, setGeneratedPrompt] = useState<string | null>(null);

    const handleGenerate = async (isDryRun: boolean) => {
        if (!character.id || !character.seriesId) return;

        setIsGenerating(true);
        setGeneratedPrompt(null);
        try {
            const response = await fetch(`/api/series/${character.seriesId}/characters/${character.id}/reference`, {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({
                    dryRun: isDryRun,
                    appearance: formData.appearance,
                    clothing: formData.clothing,
                    colors: formData.colors,
                    characterName: formData.name,
                }),
            });

            if (!response.ok) {
                const err = await response.json();
                throw new Error(err.error || "Generation failed");
            }

            const result = await response.json();
            const prompt = result.prompt || result.data?.prompt;

            if (isDryRun && prompt) {
                setGeneratedPrompt(prompt);
                toast.success("Dry Run 提示词已生成");
            } else if (!isDryRun) {
                // Update local state with generated image
                // API uses successResponse which returns data directly, but handle potential .data wrapper too
                const newImageUrl = result.imageUrl || result.data?.imageUrl;

                if (newImageUrl) {
                    const newData = { ...formData, imageUrl: newImageUrl };
                    setFormData(newData);

                    // Update forms state if using default form
                    if (forms.length > 0) {
                        const newForms = [...forms];
                        // Assume first form or find default
                        const defaultFormIndex = newForms.findIndex(f => f.isDefault);
                        const targetIndex = defaultFormIndex >= 0 ? defaultFormIndex : 0;

                        newForms[targetIndex] = {
                            ...newForms[targetIndex],
                            threeViewImageUrl: newImageUrl
                        };
                        setForms(newForms);
                    }
                    // Save with the new image URL
                    onSave({
                        ...newData,
                        imageUrl: newImageUrl
                    });
                    toast.success("参考图已生成并保存");
                } else {
                    // Fallback if no image returned (shouldn't happen with 200 OK)
                    // Sanitize empty string to null for Zod validation
                    const cleanData = {
                        ...formData,
                        imageUrl: formData.imageUrl || null
                    };
                    onSave(cleanData);
                    toast.success("生成任务已提交，请稍后查看结果");
                }
            }
        } catch (error) {
            console.error("Generation error:", error);
            toast.error(error instanceof Error ? error.message : "未知错误");
        } finally {
            setIsGenerating(false);
        }
    };

    const handleChange = (field: string, value: string) => {
        setFormData(prev => ({ ...prev, [field]: value }));
    };

    const handleSave = () => {
        // Sanitize empty string to null for Zod validation
        const cleanData = {
            ...formData,
            imageUrl: formData.imageUrl || null
        };
        onSave(cleanData);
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
                        {/* Left: Form Fields */}
                        <div className="md:col-span-7 space-y-5">
                            <Card className="bg-card/70 border-border/70 shadow-sm overflow-hidden">
                                <CardContent className="p-0">
                                    <div className="px-4 py-2 bg-muted/30 border-b flex items-center justify-between">
                                        <span className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground">基础档案</span>
                                    </div>
                                    <div className="p-4">
                                        <BaseCharacterFormFields
                                            formData={formData}
                                            onChange={handleChange}
                                            mode="series"
                                        />
                                    </div>
                                </CardContent>
                            </Card>

                            {/* Character Forms Management */}
                            <Card className="bg-card/70 border-border/70 shadow-sm overflow-hidden">
                                <CardContent className="p-0">
                                    <div className="px-4 py-2 bg-muted/30 border-b flex items-center justify-between">
                                        <span className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground">多形态管理</span>
                                        <Badge variant="secondary" className="text-[9px] h-4 px-1.5">NEW</Badge>
                                    </div>
                                    <div className="p-4">
                                        <SeriesCharacterFormManager
                                            character={character}
                                            onFormsChange={(newForms) => setForms(newForms)}
                                        />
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
                                    <div className="p-4">
                                        {(!forms || forms.length === 0) ? (
                                            <div className="p-3 border border-dashed rounded-lg bg-muted/30 text-center space-y-2">
                                                <p className="text-[11px] text-muted-foreground">
                                                    上传参考图需要启用高级视觉设定
                                                </p>
                                                <Button
                                                    size="sm"
                                                    variant="secondary"
                                                    className="h-7 text-[11px] px-3"
                                                    onClick={async () => {
                                                        try {
                                                            const res = await fetch(`/api/series/${character.seriesId}/characters/${character.id}/forms`, {
                                                                method: "POST",
                                                                headers: { "Content-Type": "application/json" },
                                                                body: JSON.stringify({
                                                                    name: "默认形态",
                                                                    isDefault: true,
                                                                    appearance: formData.appearance || "",
                                                                    clothing: formData.clothing || "",
                                                                    colors: formData.colors || ""
                                                                })
                                                            });
                                                            if (res.ok) {
                                                                const newForm = await res.json();
                                                                setForms([newForm]);
                                                                // Also reload to sync parent state if needed, or rely on local state
                                                                // window.location.reload(); 
                                                            }
                                                        } catch (e) {
                                                            console.error("Failed to create default form", e);
                                                        }
                                                    }}
                                                >
                                                    启用并上传
                                                </Button>
                                            </div>
                                        ) : forms.length === 1 ? (
                                            <CharacterReferenceManager
                                                baseApiUrl={`/api/series/${character.seriesId}/characters/${character.id}/forms/${forms[0].id}`}
                                                images={{
                                                    three_view: forms[0].threeViewImageUrl || null,
                                                    sheet: forms[0].faceSheetImageUrl || null,
                                                    item_design: forms[0].itemDesignImageUrl || null,
                                                    action_pose: forms[0].actionPoseImageUrl || null,
                                                    outfit_design: forms[0].outfitDesignImageUrl || null,
                                                }}
                                                onImagesChange={(newImages) => {
                                                    const updatedForm = {
                                                        ...forms[0],
                                                        threeViewImageUrl: newImages.three_view,
                                                        faceSheetImageUrl: newImages.sheet,
                                                        itemDesignImageUrl: newImages.item_design,
                                                        actionPoseImageUrl: newImages.action_pose,
                                                        outfitDesignImageUrl: newImages.outfit_design,
                                                    };
                                                    const newForms = [...forms];
                                                    newForms[0] = updatedForm;
                                                    setForms(newForms);

                                                    // Sync to main image URL
                                                    if (newImages.three_view) {
                                                        handleChange("imageUrl", newImages.three_view);
                                                    }
                                                }}
                                            />
                                        ) : (
                                            <div className="p-3 border rounded-lg bg-muted/20 text-center">
                                                <p className="text-[11px] text-muted-foreground">
                                                    该角色拥有多个形态，请前往「多形态管理」卡片管理
                                                </p>
                                            </div>
                                        )}
                                    </div>
                                </CardContent>
                            </Card>

                            {/* Generation Tools */}
                            <Card className="border-border/70 bg-card/80 shadow-md">
                                <CardContent className="p-4 space-y-3">
                                    <div className="flex items-center justify-between">
                                        <h4 className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground flex items-center gap-1.5">
                                            <Wand2 className="h-3 w-3" />
                                            智能辅助生成
                                        </h4>
                                    </div>

                                    <div className="flex gap-2">
                                        <Button
                                            variant="outline"
                                            size="sm"
                                            className="flex-1 h-8 text-xs"
                                            onClick={() => handleGenerate(true)}
                                            disabled={isGenerating || !formData.appearance}
                                        >
                                            {isGenerating ? <Loader2 className="h-3 w-3 animate-spin mr-1.5" /> : <Sparkles className="h-3 w-3 mr-1.5 text-amber-500" />}
                                            预览提示词 (Dry Run)
                                        </Button>
                                        <Button
                                            variant="default"
                                            size="sm"
                                            className="flex-1 h-8 text-xs bg-indigo-600 hover:bg-indigo-700"
                                            onClick={() => handleGenerate(false)}
                                            disabled={isGenerating || !formData.appearance}
                                        >
                                            {isGenerating ? <Loader2 className="h-3 w-3 animate-spin mr-1.5" /> : <ImageIcon className="h-3 w-3 mr-1.5" />}
                                            生成参考图
                                        </Button>
                                    </div>

                                    {generatedPrompt && (
                                        <div className="relative mt-2 p-3 bg-muted/40 rounded-lg border border-border/60">
                                            <button
                                                onClick={() => setGeneratedPrompt(null)}
                                                className="absolute top-2 right-2 text-muted-foreground hover:text-foreground"
                                            >
                                                <X className="h-3 w-3" />
                                            </button>
                                            <div className="text-[10px] font-bold text-muted-foreground mb-1">PROMPT PREVIEW</div>
                                            <p className="text-[11px] font-mono text-muted-foreground leading-relaxed whitespace-pre-wrap max-h-40 overflow-y-auto">
                                                {generatedPrompt}
                                            </p>
                                        </div>
                                    )}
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
