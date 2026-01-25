
import React from "react";
import { Character, CharacterForm } from "@/types/episode";
import { Input, Textarea, Label, Tabs, TabsList, TabsTrigger, TabsContent, CompactSelect } from "@/components/ui";
import { CharacterFormManager } from "../character/CharacterFormManager";
import { cn } from "@/lib/infra/utils";

interface CharacterEditFormProps {
    character: Character;
    onChange: (updates: Partial<Character>) => void;
    episodeId?: string; // Optional: needed for form management
}

export function CharacterEditForm({ character, onChange, episodeId }: CharacterEditFormProps) {
    const handleChange = (key: keyof Character, value: string) => {
        onChange({ ...character, [key]: value });
    };

    const handleFormsChange = (forms: CharacterForm[]) => {
        onChange({ ...character, forms });
    };

    return (
        <Tabs defaultValue="basic" className="w-full">
            <TabsList className={cn(
                "grid w-full",
                episodeId ? "grid-cols-4" : "grid-cols-3"
            )}>
                <TabsTrigger value="basic">基础信息</TabsTrigger>
                <TabsTrigger value="visuals">外貌特征</TabsTrigger>
                <TabsTrigger value="details">详细设定</TabsTrigger>
                {episodeId && (
                    <TabsTrigger value="forms">形态管理</TabsTrigger>
                )}
            </TabsList>

            <TabsContent value="basic" className="space-y-4 pt-4">
                <div className="space-y-2">
                    <Label htmlFor="char-name">姓名</Label>
                    <Input
                        id="char-name"
                        value={character.name}
                        onChange={(e) => handleChange("name", e.target.value)}
                        placeholder="角色姓名"
                    />
                </div>

                <div className="grid grid-cols-2 gap-4">
                    <div className="space-y-2">
                        <Label htmlFor="char-role">剧中身份</Label>
                        <Input
                            id="char-role"
                            value={character.storyRole || ""}
                            onChange={(e) => handleChange("storyRole", e.target.value)}
                            placeholder="如：主角、反派"
                        />
                    </div>
                    <div className="space-y-2">
                        <Label htmlFor="char-profession">职业</Label>
                        <Input
                            id="char-profession"
                            value={character.profession || ""}
                            onChange={(e) => handleChange("profession", e.target.value)}
                            placeholder="如：学生、侦探"
                        />
                    </div>
                </div>

                <div className="grid grid-cols-2 gap-4">
                    <div className="space-y-2">
                        <Label>性别</Label>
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
                        <Label htmlFor="char-age">年龄</Label>
                        <Input
                            id="char-age"
                            value={character.age || ""}
                            onChange={(e) => handleChange("age", e.target.value)}
                            placeholder="如：17岁、中年"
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

            {episodeId && (
                <TabsContent value="forms" className="space-y-4 pt-4">
                    <CharacterFormManager
                        character={character}
                        episodeId={episodeId}
                        onFormsChange={handleFormsChange}
                    />
                </TabsContent>
            )}
        </Tabs>
    );
}
