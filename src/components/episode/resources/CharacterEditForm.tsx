"use client";

import React from "react";
import { Character, CharacterForm } from "@/types/episode";
import { Input, Textarea, Label, Tabs, TabsList, TabsTrigger, TabsContent, CompactSelect, Button } from "@/components/ui";
import { Loader2 } from "lucide-react";
import { CharacterFormManager } from "../character/CharacterFormManager";
import { cn } from "@/lib/infra/utils";
import { useResourceForm } from "@/hooks/resources/useResourceForm";
import { BaseCharacterFormFields } from "@/components/shared/resource/character";
import { useCharacterActions } from "@/components/shared/resource/character/useCharacterActions";
import { CharacterVoiceForm } from "@/components/episode/character/components/CharacterVoiceForm";
import { useCharacterEdit } from "@/components/episode/character/hooks/useCharacterEdit";
import { CharacterReferenceSection } from "./components/CharacterReferenceSection";

interface CharacterEditFormProps {
    character: Character;
    onUpdate: (id: string, updates: Partial<Character>) => Promise<any>;
    episodeId?: string; // Optional: needed for form management
    ttsModel?: string;
}

export function CharacterEditForm({ character, onUpdate, episodeId, ttsModel }: CharacterEditFormProps) {
    if (!ttsModel) {
        throw new Error("TTS Model is required for character editing");
    }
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

    const { createDefaultForm } = useCharacterActions({
        baseUrl: `/api/episodes/${episodeId}/characters/${character.id}`,
        setFormData: (data) => { /* Not used for simple default form creation here */ },
        setForms: handleFormsChange,
        onSave: () => { /* Not used */ }
    });

    // Voice & Preview Logic
    const {
        isPreviewLoading,
        previewError,
        isRecommending,
        recommendations,
        aiAnalysis,
        handleAIRecommend,
        handleVoicePreview,
    } = useCharacterEdit({
        editData: formData as any, // Cast to any to avoid strict type checks on optional fields
        onEditDataChange: (newData) => {
            // Only update voice config if changed
            if (JSON.stringify(newData.voiceConfig) !== JSON.stringify(formData.voiceConfig)) {
                handleChange("voiceConfig", newData.voiceConfig);
            }
        },
        ttsModel,
    });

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
                    <TabsList className="flex w-full bg-muted/50 p-1 h-8">
                        <TabsTrigger value="general" className="flex-1 text-[10px] h-6 px-2">通用设定</TabsTrigger>
                        <TabsTrigger value="voice" className="flex-1 text-[10px] h-6 px-2">配音设置</TabsTrigger>
                        {episodeId && (
                            <TabsTrigger value="forms" className="flex-1 text-[10px] h-6 px-2">形态管理</TabsTrigger>
                        )}
                    </TabsList>
                </div>

                <TabsContent value="general" className="px-4 space-y-4 pt-4 flex-1 overflow-y-auto pb-24">
                    {/* 1. Reference Images (Prioritized) */}
                    {episodeId && (
                        <CharacterReferenceSection
                            episodeId={episodeId}
                            characterId={character.id}
                            forms={forms}
                            onFormsChange={handleFormsChange}
                            onCreateDefaultForm={() => createDefaultForm(formData)}
                        />
                    )}

                    {/* 2. Shared Form Fields */}
                    <BaseCharacterFormFields
                        formData={formData}
                        onChange={handleChange}
                        mode="episode"
                    />
                </TabsContent>

                <TabsContent value="voice" className="px-4 pt-4 flex-1 overflow-y-auto pb-24">
                    <CharacterVoiceForm
                        voiceConfig={formData.voiceConfig || { voiceId: "", speed: "normal" }}
                        onChange={(newConfig) => handleChange("voiceConfig", newConfig)}
                        ttsModel={ttsModel}
                        onAIRecommend={handleAIRecommend}
                        onPreview={handleVoicePreview}
                        isRecommending={isRecommending}
                        isPreviewLoading={isPreviewLoading}
                        previewError={previewError}
                        recommendations={recommendations}
                        aiAnalysis={aiAnalysis}
                        onRecommendationSelect={(rec) => handleChange("voiceConfig", {
                            ...formData.voiceConfig,
                            voiceId: rec.voiceId
                        })}
                    />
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
