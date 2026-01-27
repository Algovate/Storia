
import React from "react";
import { Character, CharacterForm } from "@/types/episode";
import { Input, Textarea, Label, Tabs, TabsList, TabsTrigger, TabsContent, CompactSelect, Button } from "@/components/ui"; // Added Button
import { CharacterFormManager } from "../character/CharacterFormManager";
import { CharacterReferenceManager } from "../character/components/CharacterReferenceManager"; // Added import
import { cn } from "@/lib/infra/utils";

interface CharacterEditFormProps {
    character: Character;
    onChange: (updates: Partial<Character>) => void;
    episodeId?: string; // Optional: needed for form management
}

export function CharacterEditForm({ character, onChange, episodeId }: CharacterEditFormProps) {
    // Local state for optimistic updates
    const [localForms, setLocalForms] = React.useState<CharacterForm[]>(character.forms || []);

    // Sync from props
    React.useEffect(() => {
        if (character.forms !== undefined) {
            setLocalForms(character.forms);
        }
    }, [character.forms]);

    const handleChange = (key: keyof Character, value: string) => {
        onChange({ ...character, [key]: value });
    };

    const handleFormsChange = (forms: CharacterForm[]) => {
        setLocalForms(forms); // Optimistic update
        onChange({ ...character, forms });
    };

    return (
        <Tabs defaultValue="basic" className="w-full h-full flex flex-col">
            <div className="px-4 pt-2 shrink-0">
                <TabsList className={cn(
                    "grid w-full bg-muted/50 p-1",
                    episodeId ? "grid-cols-4" : "grid-cols-3"
                )}>
                    <TabsTrigger value="basic" className="text-xs">基础信息</TabsTrigger>
                    <TabsTrigger value="visuals" className="text-xs">外貌特征</TabsTrigger>
                    <TabsTrigger value="details" className="text-xs">详细设定</TabsTrigger>
                    {episodeId && (
                        <TabsTrigger value="forms" className="text-xs">形态管理</TabsTrigger>
                    )}
                </TabsList>
            </div>

            <TabsContent value="basic" className="px-4 space-y-5 pt-4 flex-1 overflow-visible">
                <div className="space-y-2">
                    <Label htmlFor="char-name" className="text-xs font-semibold uppercase text-muted-foreground tracking-wider">姓名</Label>
                    <Input
                        id="char-name"
                        value={character.name}
                        onChange={(e) => handleChange("name", e.target.value)}
                        placeholder="角色名称"
                        className="bg-muted/10"
                    />
                </div>

                <div className="grid grid-cols-2 gap-4">
                    <div className="space-y-2">
                        <Label htmlFor="char-role" className="text-xs font-semibold uppercase text-muted-foreground tracking-wider">剧中身份</Label>
                        <Input
                            id="char-role"
                            value={character.storyRole || ""}
                            onChange={(e) => handleChange("storyRole", e.target.value)}
                            placeholder="如：主角、反派"
                            className="bg-muted/10"
                        />
                    </div>
                    <div className="space-y-2">
                        <Label htmlFor="char-profession" className="text-xs font-semibold uppercase text-muted-foreground tracking-wider">职业</Label>
                        <Input
                            id="char-profession"
                            value={character.profession || ""}
                            onChange={(e) => handleChange("profession", e.target.value)}
                            placeholder="如：学生、侦探"
                            className="bg-muted/10"
                        />
                    </div>
                </div>

                <div className="grid grid-cols-2 gap-4">
                    <div className="space-y-2">
                        <Label className="text-xs font-semibold uppercase text-muted-foreground tracking-wider">性别</Label>
                        <CompactSelect
                            label="性别"
                            value={character.gender || ""}
                            onChange={(val) => handleChange("gender", val)}
                            options={[
                                { value: "male", label: "男" },
                                { value: "female", label: "女" },
                                { value: "other", label: "其他" }
                            ]}
                        />
                    </div>
                    <div className="space-y-2">
                        <Label htmlFor="char-age" className="text-xs font-semibold uppercase text-muted-foreground tracking-wider">年龄</Label>
                        <Input
                            id="char-age"
                            value={character.age || ""}
                            onChange={(e) => handleChange("age", e.target.value)}
                            placeholder="如：17岁"
                            className="bg-muted/10"
                        />
                    </div>
                </div>
            </TabsContent>

            <TabsContent value="visuals" className="space-y-4 pt-4">
                <div className="space-y-2">
                    <Label htmlFor="char-appearance">外貌描写</Label>
                    <Textarea
                        id="char-appearance"
                        value={character.appearance}
                        onChange={(e) => handleChange("appearance", e.target.value)}
                        placeholder="五官、发型、体型等特征"
                        className="min-h-[100px]"
                    />
                </div>
                <div className="space-y-2">
                    <Label htmlFor="char-clothing">服装</Label>
                    <Textarea
                        id="char-clothing"
                        value={character.clothing}
                        onChange={(e) => handleChange("clothing", e.target.value)}
                        placeholder="常穿的衣服、配饰"
                        className="min-h-[80px]"
                    />
                </div>
                <div className="space-y-2">
                    <Label htmlFor="char-colors">代表色</Label>
                    <Input
                        id="char-colors"
                        value={character.colors}
                        onChange={(e) => handleChange("colors", e.target.value)}
                        placeholder="如：红色、黑白"
                    />
                </div>

                {/* Reference Images Integration for Single Form Workflow */}
                {episodeId && (
                    <div className="pt-4 border-t">
                        <Label className="block mb-2">参考图 (分类管理)</Label>

                        {(!localForms || localForms.length === 0) ? (
                            <div className="p-4 border border-dashed rounded-lg bg-muted/30 text-center space-y-3">
                                <p className="text-sm text-muted-foreground">
                                    上传随身物品或动作参考图需要启用高级视觉设定
                                </p>
                                <Button
                                    size="sm"
                                    variant="secondary"
                                    onClick={async () => {
                                        try {
                                            const res = await fetch(`/api/episodes/${episodeId}/characters/${character.id}/forms`, {
                                                method: "POST",
                                                headers: { "Content-Type": "application/json" },
                                                body: JSON.stringify({
                                                    name: "默认形态",
                                                    isDefault: true,
                                                    appearance: character.appearance || "",
                                                    clothing: character.clothing || "",
                                                    colors: character.colors || ""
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
                                    启用并上传图片
                                </Button>
                            </div>
                        ) : localForms.length === 1 ? (
                            <div className="mt-2">
                                <div className="flex items-center justify-between mb-2">
                                    <span className="text-xs text-muted-foreground">当前显示：{localForms[0].name}</span>
                                    <Button
                                        variant="link"
                                        size="sm"
                                        className="h-auto p-0 text-xs text-primary"
                                        onClick={() => document.querySelector<HTMLElement>('[value="forms"]')?.click()}
                                    >
                                        管理/重命名
                                    </Button>
                                </div>
                                <CharacterReferenceManager
                                    episodeId={episodeId}
                                    characterId={character.id}
                                    formId={localForms[0].id}
                                    images={{
                                        three_view: localForms[0].threeViewImageUrl || null,
                                        sheet: localForms[0].faceSheetImageUrl || null,
                                        item_design: localForms[0].itemDesignImageUrl || null,
                                        action_pose: localForms[0].actionPoseImageUrl || null,
                                        outfit_design: localForms[0].outfitDesignImageUrl || null,
                                    }}
                                    onImagesChange={(newImages) => {
                                        const updatedForm = {
                                            ...localForms[0],
                                            threeViewImageUrl: newImages.three_view,
                                            faceSheetImageUrl: newImages.sheet,
                                            itemDesignImageUrl: newImages.item_design,
                                            actionPoseImageUrl: newImages.action_pose,
                                            outfitDesignImageUrl: newImages.outfit_design,
                                        };
                                        const newForms = [...localForms];
                                        newForms[0] = updatedForm;
                                        handleFormsChange(newForms);
                                    }}
                                />
                            </div>
                        ) : (
                            <div className="p-3 bg-muted/30 rounded text-sm text-muted-foreground">
                                该角色拥有多个形态，请前往 <span className="font-medium text-foreground">形态管理</span> 标签页分别为不同形态设置参考图。
                            </div>
                        )}
                    </div>
                )}
            </TabsContent>

            <TabsContent value="details" className="space-y-4 pt-4">
                <div className="space-y-2">
                    <Label htmlFor="char-personality">性格特征</Label>
                    <Textarea
                        id="char-personality"
                        value={character.personality || ""}
                        onChange={(e) => handleChange("personality", e.target.value)}
                        placeholder="性格关键词或描述"
                        className="min-h-[80px]"
                    />
                </div>
                <div className="space-y-2">
                    <Label htmlFor="char-desc">简要描述</Label>
                    <Textarea
                        id="char-desc"
                        value={character.description || ""}
                        onChange={(e) => handleChange("description", e.target.value)}
                        placeholder="用于列表展示的简短描述"
                    />
                </div>
                <div className="space-y-2">
                    <Label htmlFor="char-bg">背景故事</Label>
                    <Textarea
                        id="char-bg"
                        value={character.background || ""}
                        onChange={(e) => handleChange("background", e.target.value)}
                        placeholder="角色的生平经历、背景设定"
                        className="min-h-[120px]"
                    />
                </div>
            </TabsContent>

            {
                episodeId && (
                    <TabsContent value="forms" className="space-y-4 pt-4">
                        <CharacterFormManager
                            character={character}
                            episodeId={episodeId}
                            onFormsChange={handleFormsChange}
                        />
                    </TabsContent>
                )
            }
        </Tabs >
    );
}
