import { Button } from "@/components/ui";
import { Save, X } from "lucide-react";
import type { VoiceConfig } from "@/types/episode";
import { CharacterBasicInfoForm } from "./components/CharacterBasicInfoForm";
import { CharacterAppearanceForm } from "./components/CharacterAppearanceForm";
import { CharacterVoiceForm } from "./components/CharacterVoiceForm";
import { useCharacterEdit } from "./hooks/useCharacterEdit";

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
    };
    onEditDataChange: (data: CharacterEditFormProps["editData"]) => void;
    onSave: () => void;
    onCancel: () => void;
    projectId?: string;
    ttsModel?: string; // 'volcengine' or 'gemini'
}

export function CharacterEditForm({
    editData,
    onEditDataChange,
    onSave,
    onCancel,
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
    });

    const handleFieldChange = (field: string, value: string) => {
        onEditDataChange({ ...editData, [field]: value });
    };

    const handleVoiceConfigChange = (newVoiceConfig: VoiceConfig) => {
        onEditDataChange({ ...editData, voiceConfig: newVoiceConfig });
    };

    return (
        <div className="space-y-3">
            <CharacterBasicInfoForm
                name={editData.name}
                description={editData.description}
                onNameChange={(val) => handleFieldChange("name", val)}
                onDescriptionChange={(val) => handleFieldChange("description", val)}
            />

            <CharacterAppearanceForm
                appearance={editData.appearance}
                clothing={editData.clothing}
                colors={editData.colors}
                gender={editData.gender}
                ageRange={editData.ageRange}
                onChange={handleFieldChange}
            />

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

            <div className="flex gap-2 pt-2">
                <Button size="sm" variant="outline" onClick={onCancel} className="flex-1">
                    <X className="h-3.5 w-3.5 mr-1" />
                    取消
                </Button>
                <Button size="sm" onClick={onSave} className="flex-1">
                    <Save className="h-3.5 w-3.5 mr-1" />
                    保存
                </Button>
            </div>
        </div>
    );
}
