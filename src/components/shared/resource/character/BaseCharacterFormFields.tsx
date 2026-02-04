import React from "react";
import { Input, Textarea, Label, CompactSelect } from "@/components/ui";
import { Star, Swords, Users, UserCircle2 } from "lucide-react";
import { cn } from "@/lib/infra/utils";

export interface CharacterFormData {
    name: string;
    description?: string | null;
    gender?: string | null;
    ageRange?: string | null;
    storyRole?: string | null;
    appearance?: string | null;
    clothing?: string | null;
    personality?: string | null;
    colors?: string | null;
}

interface BaseCharacterFormFieldsProps {
    formData: CharacterFormData;
    onChange: (field: keyof CharacterFormData, value: string) => void;
    mode?: 'episode' | 'series';
    className?: string;
}

const ROLE_OPTIONS = [
    { value: "protagonist", label: "主角", icon: Star, desc: "Protagonist", color: "text-amber-500", bg: "bg-amber-500/10", border: "border-amber-200" },
    { value: "antagonist", label: "反派", icon: Swords, desc: "Antagonist", color: "text-red-500", bg: "bg-red-500/10", border: "border-red-200" },
    { value: "supporting", label: "配角", icon: Users, desc: "Supporting", color: "text-blue-500", bg: "bg-blue-500/10", border: "border-blue-200" },
    { value: "other", label: "其他", icon: UserCircle2, desc: "Other", color: "text-slate-500", bg: "bg-slate-500/10", border: "border-slate-200" },
];

/**
 * Shared character form fields used by both Episode and Series edit forms
 */
export function BaseCharacterFormFields({
    formData,
    onChange,
    mode = 'episode',
    className
}: BaseCharacterFormFieldsProps) {
    const isSeries = mode === 'series';

    return (
        <div className={cn("space-y-4", className)}>
            {/* Name Field */}
            <div className="space-y-1.5">
                <Label className={cn(
                    "font-semibold uppercase tracking-wider",
                    isSeries ? "text-xs font-medium" : "text-[10px] text-muted-foreground"
                )}>
                    {isSeries ? "角色姓名" : "角色姓名"}
                </Label>
                <Input
                    value={formData.name}
                    onChange={(e) => onChange("name", e.target.value)}
                    placeholder="角色姓名"
                    className={cn(
                        "bg-muted/10",
                        isSeries ? "h-9 border-input/50" : "h-8 text-sm"
                    )}
                />
            </div>

            {/* Gender & Age Range */}
            <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1.5">
                    <Label className={cn(
                        "font-semibold uppercase tracking-wider",
                        isSeries ? "text-xs font-medium" : "text-[10px] text-muted-foreground"
                    )}>性别</Label>
                    {isSeries ? (
                        <Input
                            value={formData.gender || ""}
                            onChange={(e) => onChange("gender", e.target.value)}
                            className="h-9 bg-muted/10 border-input/50"
                        />
                    ) : (
                        <CompactSelect
                            label="性别"
                            value={formData.gender || ""}
                            onChange={(val) => onChange("gender", val)}
                            options={[
                                { value: "male", label: "男" },
                                { value: "female", label: "女" },
                                { value: "other", label: "其他" }
                            ]}
                        />
                    )}
                </div>
                <div className="space-y-1.5">
                    <Label className={cn(
                        "font-semibold uppercase tracking-wider",
                        isSeries ? "text-xs font-medium" : "text-[10px] text-muted-foreground"
                    )}>年龄段</Label>
                    {isSeries ? (
                        <Input
                            value={formData.ageRange || ""}
                            onChange={(e) => onChange("ageRange", e.target.value)}
                            className="h-9 bg-muted/10 border-input/50"
                        />
                    ) : (
                        <CompactSelect
                            label="年龄段"
                            value={formData.ageRange || ""}
                            onChange={(val) => onChange("ageRange", val)}
                            options={[
                                { value: "child", label: "儿童" },
                                { value: "teen", label: "青少年" },
                                { value: "adult", label: "成年" },
                                { value: "elder", label: "中老年" }
                            ]}
                        />
                    )}
                </div>
            </div>

            {/* Story Role */}
            <div className="space-y-1.5">
                <Label className={cn(
                    "font-semibold uppercase tracking-wider",
                    isSeries ? "text-xs font-medium" : "text-[10px] text-muted-foreground"
                )}>{isSeries ? "剧情定位" : "剧中身份"}</Label>
                {isSeries ? (
                    <div className="grid grid-cols-4 gap-2">
                        {ROLE_OPTIONS.map((opt) => {
                            const isSelected = formData.storyRole === opt.value;
                            return (
                                <button
                                    key={opt.value}
                                    type="button"
                                    onClick={() => onChange("storyRole", opt.value)}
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
                ) : (
                    <Input
                        value={formData.storyRole || ""}
                        onChange={(e) => onChange("storyRole", e.target.value)}
                        placeholder="如：主角、反派"
                        className="bg-muted/10 h-8 text-sm"
                    />
                )}
            </div>

            {/* Visual Appearance */}
            <div className="space-y-1.5">
                <Label className={cn(
                    "font-semibold uppercase tracking-wider",
                    isSeries ? "text-xs font-medium" : "text-[10px] text-muted-foreground"
                )}>{isSeries ? "视觉外貌" : "外貌描写"}</Label>
                <Textarea
                    value={formData.appearance || ""}
                    onChange={(e) => onChange("appearance", e.target.value)}
                    placeholder="五官、发型、体型等特征"
                    className={cn(
                        "text-sm py-2 resize-none",
                        isSeries ? "min-h-[80px] bg-muted/10" : "min-h-[60px] bg-muted/5"
                    )}
                />
            </div>

            {/* Clothing & Personality */}
            <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1.5">
                    <Label className={cn(
                        "font-semibold uppercase tracking-wider",
                        isSeries ? "text-xs font-medium" : "text-[10px] text-muted-foreground"
                    )}>{isSeries ? "服饰穿着" : "服装"}</Label>
                    <Textarea
                        value={formData.clothing || ""}
                        onChange={(e) => onChange("clothing", e.target.value)}
                        placeholder="常穿的衣服"
                        className={cn(
                            "text-sm py-2 resize-none",
                            isSeries ? "min-h-[80px] bg-muted/10" : "min-h-[60px] bg-muted/5"
                        )}
                    />
                </div>
                <div className="space-y-1.5">
                    <Label className={cn(
                        "font-semibold uppercase tracking-wider",
                        isSeries ? "text-xs font-medium" : "text-[10px] text-muted-foreground"
                    )}>性格特征</Label>
                    <Textarea
                        value={formData.personality || ""}
                        onChange={(e) => onChange("personality", e.target.value)}
                        placeholder="性格关键词"
                        className={cn(
                            "text-sm py-2 resize-none",
                            isSeries ? "min-h-[80px] bg-muted/10" : "min-h-[60px] bg-muted/5"
                        )}
                    />
                </div>
            </div>

            {/* Colors & Description */}
            <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1.5">
                    <Label className={cn(
                        "font-semibold uppercase tracking-wider",
                        isSeries ? "text-xs font-medium" : "text-[10px] text-muted-foreground"
                    )}>{isSeries ? "色彩/标志" : "代表色"}</Label>
                    <Input
                        value={formData.colors || ""}
                        onChange={(e) => onChange("colors", e.target.value)}
                        placeholder="如：红色、黑白"
                        className={cn(
                            "text-sm bg-muted/10",
                            isSeries ? "h-9" : "h-8"
                        )}
                    />
                </div>
                <div className="space-y-1.5">
                    <Label className={cn(
                        "font-semibold uppercase tracking-wider",
                        isSeries ? "text-xs font-medium" : "text-[10px] text-muted-foreground"
                    )}>{isSeries ? "简介" : "简要描述"}</Label>
                    <Input
                        value={formData.description || ""}
                        onChange={(e) => onChange("description", e.target.value)}
                        placeholder="角色一句话介绍"
                        className={cn(
                            "text-sm bg-muted/10",
                            isSeries ? "h-9" : "h-8"
                        )}
                    />
                </div>
            </div>
        </div>
    );
}
