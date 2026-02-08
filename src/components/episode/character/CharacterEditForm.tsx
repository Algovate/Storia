import { Button, Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui";
import { Save, X } from "lucide-react";
import type { VoiceConfig } from "@/types/episode";
import { CharacterBasicInfoForm } from "./components/CharacterBasicInfoForm";
import { CharacterAppearanceForm } from "./components/CharacterAppearanceForm";
import { CharacterVoiceForm } from "./components/CharacterVoiceForm";
import { useCharacterEdit } from "./hooks/useCharacterEdit";
import { CharacterFormManager } from "../character/CharacterFormManager";
import { Textarea, Label } from "@/components/ui";

interface CharacterEditFormProps {
    editData: {
        name: string;
        description: string;
        appearance: string;
        clothing: string;
        colors: string;
        gender: string;
        ageRange: string;
        voiceConfig: VoiceConfig;
        // Added for full feature set
        personality?: string;
        background?: string;
        storyRole?: string;
        profession?: string;
    };
    onEditDataChange: (data: any) => void;
    onSave: () => void;
    onCancel: () => void;
    episodeId?: string;
    characterId?: string;
    ttsModel?: string;
}

export function CharacterEditForm({
    editData,
    onEditDataChange,
    onSave,
    onCancel,
    episodeId,
    characterId,
    ttsModel = "volcengine"
}: CharacterEditFormProps) {
    const {
        isPreviewLoading,
        previewError,
        isRecommending,
        recommendations,
        aiAnalysis,
        handleAIRecommend,
        handleVoicePreview,
    } = useCharacterEdit({
        editData,
        onEditDataChange,
        ttsModel,
    });

    const handleFieldChange = (field: string, value: string) => {
        onEditDataChange({ ...editData, [field]: value });
    };

    const handleVoiceConfigChange = (newVoiceConfig: VoiceConfig) => {
        onEditDataChange({ ...editData, voiceConfig: newVoiceConfig });
    };

    return (
        <div className="space-y-3">
            <Tabs defaultValue="basic" className="w-full">
                <TabsList className="grid w-full grid-cols-5 h-auto">
                    <TabsTrigger value="basic" className="text-xs py-1.5">基础</TabsTrigger>
                    <TabsTrigger value="visuals" className="text-xs py-1.5">外貌</TabsTrigger>
                    <TabsTrigger value="voice" className="text-xs py-1.5">配音</TabsTrigger>
                    <TabsTrigger value="details" className="text-xs py-1.5">设定</TabsTrigger>
                    <TabsTrigger value="forms" className="text-xs py-1.5">形态</TabsTrigger>
                </TabsList>

                <div className="pt-2">
                    <TabsContent value="basic" className="space-y-3 mt-0">
                        <CharacterBasicInfoForm
                            name={editData.name}
                            description={editData.description}
                            onNameChange={(val) => handleFieldChange("name", val)}
                            onDescriptionChange={(val) => handleFieldChange("description", val)}
                        />
                        {/* Additional fields that were missing? */}
                        {/* We can add Role/Profession if we update BasicInfoForm, or here directly */}
                    </TabsContent>

                    <TabsContent value="visuals" className="mt-0">
                        <CharacterAppearanceForm
                            appearance={editData.appearance}
                            clothing={editData.clothing}
                            colors={editData.colors}
                            gender={editData.gender}
                            ageRange={editData.ageRange}
                            onChange={handleFieldChange}
                        />
                    </TabsContent>

                    <TabsContent value="voice" className="mt-0">
                        <CharacterVoiceForm
                            voiceConfig={editData.voiceConfig}
                            onChange={handleVoiceConfigChange}
                            ttsModel={ttsModel}
                            onAIRecommend={handleAIRecommend}
                            onPreview={handleVoicePreview}
                            isRecommending={isRecommending}
                            isPreviewLoading={isPreviewLoading}
                            previewError={previewError}
                            recommendations={recommendations}
                            aiAnalysis={aiAnalysis}
                            onRecommendationSelect={(rec) => handleVoiceConfigChange({
                                ...editData.voiceConfig,
                                voiceId: rec.voiceId
                            })}
                        />
                    </TabsContent>

                    <TabsContent value="details" className="space-y-4 mt-0 pt-1">
                        <div className="space-y-2">
                            <Label htmlFor="char-personality" className="text-xs">性格特征</Label>
                            <Textarea
                                id="char-personality"
                                value={editData.personality || ""}
                                onChange={(e) => handleFieldChange("personality", e.target.value)}
                                placeholder="性格关键词或描述"
                                className="min-h-[80px] text-xs"
                            />
                        </div>
                        <div className="space-y-2">
                            <Label htmlFor="char-bg" className="text-xs">背景故事</Label>
                            <Textarea
                                id="char-bg"
                                value={editData.background || ""}
                                onChange={(e) => handleFieldChange("background", e.target.value)}
                                placeholder="角色的生平经历、背景设定"
                                className="min-h-[120px] text-xs"
                            />
                        </div>
                    </TabsContent>

                    <TabsContent value="forms" className="mt-0">
                        {episodeId && characterId ? (
                            <CharacterFormManager
                                character={{ id: characterId, ...editData } as any} // Mocking character object for prop
                                episodeId={episodeId}
                                // Note: CharacterFormManager might need a way to notify parent of form changes if they affect main character?
                                // Actually it manages its own state via API mostly.
                                onFormsChange={() => { }}
                            />
                        ) : (
                            <div className="text-center py-4 text-xs text-muted-foreground">
                                保存角色后可管理形态
                            </div>
                        )}
                    </TabsContent>
                </div>
            </Tabs>

            <div className="flex gap-2 pt-2 border-t mt-2">
                <Button size="sm" variant="outline" onClick={onCancel} className="flex-1 h-8">
                    <X className="h-3.5 w-3.5 mr-1" />
                    取消
                </Button>
                <Button size="sm" onClick={onSave} className="flex-1 h-8">
                    <Save className="h-3.5 w-3.5 mr-1" />
                    保存
                </Button>
            </div>
        </div>
    );
}
