"use client";

import React from "react";
import { Character, CharacterForm } from "@/types/episode";
import { Input, Textarea, Label, Tabs, TabsList, TabsTrigger, TabsContent, CompactSelect, Button } from "@/components/ui";
import { Loader2 } from "lucide-react";
import { CharacterFormManager } from "../character/CharacterFormManager";
import { CharacterReferenceManager } from "../character/components/CharacterReferenceManager";
import { cn } from "@/lib/infra/utils";
import { useResourceForm } from "@/hooks/resources/useResourceForm";

interface CharacterEditFormProps {
    character: Character;
    onUpdate: (id: string, updates: Partial<Character>) => Promise<any>;
    episodeId?: string; // Optional: needed for form management
}

export function CharacterEditForm({ character, onUpdate, episodeId }: CharacterEditFormProps) {
    const {
        formData,
        handleChange,
        handleSave,
        isSaving,
    } = useResourceForm<Character>({
        resourceId: character.id,
        resourceType: "episode-character",
        initialData: character,
        onUpdate,
        episodeId: episodeId || "",
        validate: (data) => !data.name ? "角色姓名不能为空" : null
    });

    // Local state for forms (synced from formData)
    const forms = formData.forms || [];

    const handleFormsChange = (newForms: CharacterForm[]) => {
        handleChange("forms", newForms);
    };

    return (
        <div className="flex flex-col h-full bg-background relative">
            {/* 1. Compact Header */}
            <div className="px-4 py-3 border-b flex items-center justify-between shrink-0 bg-muted/10">
                <div className="flex items-center gap-3 overflow-hidden">
                    <div className="flex-shrink-0">
                        <Input
                            value={formData.name}
                            onChange={(e) => handleChange("name", e.target.value)}
                            className="h-7 text-sm font-bold w-[200px] bg-transparent border-transparent hover:border-border focus:border-input px-1"
                        />
                    </div>
                </div>
                <Button
                    size="sm"
                    onClick={handleSave}
                    disabled={isSaving}
                    className="h-7 px-3 text-xs"
                >
                    {isSaving ? <Loader2 className="w-3 h-3 animate-spin mr-1" /> : null}
                    保存
                </Button>
            </div>

            {/* 2. Tabs and Content */}
            <Tabs defaultValue="general" className="w-full h-full flex flex-col overflow-hidden">
                <div className="px-4 pt-2 shrink-0">
                    <TabsList className={cn(
                        "grid w-full bg-muted/50 p-1",
                        episodeId ? "grid-cols-2" : "grid-cols-1"
                    )}>
                        <TabsTrigger value="general" className="text-xs">通用设定</TabsTrigger>
                        {episodeId && (
                            <TabsTrigger value="forms" className="text-xs">形态管理</TabsTrigger>
                        )}
                    </TabsList>
                </div>

                <TabsContent value="general" className="px-4 space-y-4 pt-4 flex-1 overflow-y-auto pb-24">
                    {/* 1. Reference Images (Prioritized) */}
                    {episodeId && (
                        <div className="space-y-3 pb-4 border-b">
                            <div className="flex items-center justify-between">
                                <Label className="text-xs font-semibold uppercase text-muted-foreground tracking-wider">形象参考图</Label>
                            </div>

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
                                                const res = await fetch(`/api/episodes/${episodeId}/characters/${character.id}/forms`, {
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
                                                    handleFormsChange([newForm]);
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
                                    episodeId={episodeId}
                                    characterId={character.id}
                                    formId={forms[0].id}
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
                                        handleFormsChange(newForms);
                                    }}
                                />
                            ) : (
                                <div className="p-3 border rounded-lg bg-muted/20 text-center">
                                    <p className="text-[11px] text-muted-foreground">
                                        该角色拥有多个形态，请前往「形态管理」标签页上传参考图
                                    </p>
                                </div>
                            )}
                        </div>
                    )}

                    {/* 2. Basic Info */}
                    <div className="grid grid-cols-2 gap-3">
                        <div className="space-y-1.5">
                            <Label className="text-[10px] font-semibold uppercase text-muted-foreground tracking-wider">剧中身份</Label>
                            <Input
                                value={formData.storyRole || ""}
                                onChange={(e) => handleChange("storyRole", e.target.value)}
                                placeholder="如：主角、反派"
                                className="bg-muted/10 h-8 text-sm"
                            />
                        </div>
                        <div className="space-y-1.5">
                            <Label className="text-[10px] font-semibold uppercase text-muted-foreground tracking-wider">性别</Label>
                            <CompactSelect
                                label="性别"
                                value={formData.gender || ""}
                                onChange={(val) => handleChange("gender", val)}
                                options={[
                                    { value: "male", label: "男" },
                                    { value: "female", label: "女" },
                                    { value: "other", label: "其他" }
                                ]}
                            />
                        </div>
                    </div>

                    <div className="grid grid-cols-1 gap-3">
                        <div className="space-y-1.5">
                            <Label className="text-[10px] font-semibold uppercase text-muted-foreground tracking-wider">年龄段</Label>
                            <CompactSelect
                                label="年龄段"
                                value={formData.ageRange || ""}
                                onChange={(val) => handleChange("ageRange", val)}
                                options={[
                                    { value: "child", label: "儿童" },
                                    { value: "teen", label: "青少年" },
                                    { value: "adult", label: "成年" },
                                    { value: "elder", label: "中老年" }
                                ]}
                            />
                        </div>
                    </div>

                    {/* 3. Visuals & Personality (Compact) */}
                    <div className="space-y-3 pt-2">
                        <div className="space-y-1.5">
                            <Label className="text-[10px] font-semibold uppercase text-muted-foreground tracking-wider">外貌描写</Label>
                            <Textarea
                                value={formData.appearance || ""}
                                onChange={(e) => handleChange("appearance", e.target.value)}
                                placeholder="五官、发型、体型等特征"
                                className="min-h-[60px] text-sm py-2 bg-muted/5 resize-none"
                            />
                        </div>
                        <div className="grid grid-cols-2 gap-3">
                            <div className="space-y-1.5">
                                <Label className="text-[10px] font-semibold uppercase text-muted-foreground tracking-wider">服装</Label>
                                <Textarea
                                    value={formData.clothing || ""}
                                    onChange={(e) => handleChange("clothing", e.target.value)}
                                    placeholder="常穿的衣服"
                                    className="min-h-[60px] text-sm py-2 bg-muted/5 resize-none"
                                />
                            </div>
                            <div className="space-y-1.5">
                                <Label className="text-[10px] font-semibold uppercase text-muted-foreground tracking-wider">性格特征</Label>
                                <Textarea
                                    value={formData.personality || ""}
                                    onChange={(e) => handleChange("personality", e.target.value)}
                                    placeholder="性格关键词"
                                    className="min-h-[60px] text-sm py-2 bg-muted/5 resize-none"
                                />
                            </div>
                        </div>
                        <div className="grid grid-cols-2 gap-3">
                            <div className="space-y-1.5">
                                <Label className="text-[10px] font-semibold uppercase text-muted-foreground tracking-wider">代表色</Label>
                                <Input
                                    value={formData.colors || ""}
                                    onChange={(e) => handleChange("colors", e.target.value)}
                                    placeholder="如：红色、黑白"
                                    className="h-8 text-sm bg-muted/10"
                                />
                            </div>
                            <div className="space-y-1.5">
                                <Label className="text-[10px] font-semibold uppercase text-muted-foreground tracking-wider">简要描述</Label>
                                <Input
                                    value={formData.description || ""}
                                    onChange={(e) => handleChange("description", e.target.value)}
                                    placeholder="角色一句话介绍"
                                    className="h-8 text-sm bg-muted/10"
                                />
                            </div>
                        </div>
                    </div>
                </TabsContent>

                {episodeId && (
                    <TabsContent value="forms" className="flex-1 overflow-y-auto px-4 pt-4 pb-24">
                        <CharacterFormManager
                            character={formData}
                            episodeId={episodeId}
                            onFormsChange={handleFormsChange}
                        />
                    </TabsContent>
                )}
            </Tabs>
        </div>
    );
}
