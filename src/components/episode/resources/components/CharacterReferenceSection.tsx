import React from "react";
import { Button, Label } from "@/components/ui";
import { CharacterReferenceManager } from "@/components/shared/resource/character/CharacterReferenceManager";
import { CharacterForm, Character } from "@/types/episode";

interface CharacterReferenceSectionProps {
    episodeId: string;
    characterId: string;
    forms: CharacterForm[];
    onFormsChange: (newForms: CharacterForm[]) => void;
    onCreateDefaultForm: () => void;
}

export function CharacterReferenceSection({
    episodeId,
    characterId,
    forms,
    onFormsChange,
    onCreateDefaultForm
}: CharacterReferenceSectionProps) {
    if (!episodeId) return null;

    return (
        <div className="space-y-3 pb-4 border-b">
            <div className="flex items-center justify-between">
                <Label className="text-xs font-semibold uppercase text-muted-foreground tracking-wider">
                    形象参考图
                </Label>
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
                        onClick={onCreateDefaultForm}
                    >
                        启用并上传
                    </Button>
                </div>
            ) : forms.length === 1 ? (
                <CharacterReferenceManager
                    baseApiUrl={`/api/episodes/${episodeId}/characters/${characterId}/forms/${forms[0].id}`}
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
                        onFormsChange(newForms);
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
    );
}
