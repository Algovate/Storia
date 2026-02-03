import { Image as ImageIcon, Loader2, Sparkles, Wand2 } from "lucide-react";
import { Button, Input, Textarea, Label, ScrollArea } from "@/components/ui";
import { CharacterReferenceManager } from "../../components/CharacterReferenceManager";
import type { CharacterForm } from "@/types/episode";
import type { FormReferenceImages } from "../hooks/useCharacterForms";

interface FormCardContentProps {
    form: CharacterForm;
    formData: {
        appearance: string;
        clothing: string;
        colors: string;
    };
    onFormDataChange: (updates: Partial<{ appearance: string; clothing: string; colors: string }>) => void;
    isEditing: boolean;
    isGenerating: boolean;
    generatedPrompt: string | null;
    onClearPrompt: () => void;
    onGenerate: (isDryRun: boolean) => void;
    episodeId: string;
    characterId: string;
    onImageUpdate: (images: FormReferenceImages) => void;
}

export function FormCardContent({
    form,
    formData,
    onFormDataChange,
    isEditing,
    isGenerating,
    generatedPrompt,
    onClearPrompt,
    onGenerate,
    episodeId,
    characterId,
    onImageUpdate
}: FormCardContentProps) {
    if (isEditing) {
        return (
            <div className="space-y-3 pt-2 border-t">
                <div className="space-y-2">
                    <Label className="text-xs">外貌描写</Label>
                    <Textarea
                        value={formData.appearance}
                        onChange={(e) => onFormDataChange({ appearance: e.target.value })}
                        placeholder="此形态的外貌特征"
                        className="text-xs min-h-[80px]"
                    />
                </div>
                <div className="space-y-2">
                    <Label className="text-xs">服装</Label>
                    <Textarea
                        value={formData.clothing}
                        onChange={(e) => onFormDataChange({ clothing: e.target.value })}
                        placeholder="此形态的服装"
                        className="text-xs min-h-[60px]"
                    />
                </div>
                <div className="space-y-2">
                    <Label className="text-xs">代表色</Label>
                    <Input
                        value={formData.colors}
                        onChange={(e) => onFormDataChange({ colors: e.target.value })}
                        placeholder="此形态的颜色"
                        className="text-xs"
                    />
                </div>

                <div className="pt-2 border-t space-y-3">
                    <div className="flex items-center justify-between">
                        <Label className="text-xs flex items-center gap-1.5">
                            <Sparkles className="h-3.5 w-3.5 text-orange-500" />
                            智能辅助生成
                        </Label>
                    </div>

                    {generatedPrompt && (
                        <div className="space-y-1.5 animate-in fade-in duration-300">
                            <div className="flex items-center justify-between">
                                <Label className="text-[10px] text-muted-foreground">生成的提示词 (Preview)</Label>
                                <Button
                                    variant="ghost"
                                    size="sm"
                                    className="h-5 text-[10px]"
                                    onClick={onClearPrompt}
                                >
                                    清除
                                </Button>
                            </div>
                            <div className="relative">
                                <ScrollArea className="h-24 w-full rounded-md border border-input bg-muted/30 p-2">
                                    <p className="text-[11px] text-muted-foreground leading-relaxed font-mono">
                                        {generatedPrompt}
                                    </p>
                                </ScrollArea>
                            </div>
                        </div>
                    )}

                    <div className="flex gap-2">
                        <Button
                            type="button"
                            variant="outline"
                            size="sm"
                            disabled={isGenerating}
                            onClick={() => onGenerate(true)}
                            className="flex-1 h-8 text-xs"
                        >
                            {isGenerating ? <Loader2 className="h-3.5 w-3.5 animate-spin mr-1.5" /> : <Wand2 className="h-3.5 w-3.5 mr-1.5" />}
                            预览提示词 (Dry Run)
                        </Button>
                        <Button
                            type="button"
                            variant="default"
                            size="sm"
                            disabled={isGenerating}
                            onClick={() => onGenerate(false)}
                            className="flex-1 h-8 text-xs bg-orange-600 hover:bg-orange-700"
                        >
                            {isGenerating ? <Loader2 className="h-3.5 w-3.5 animate-spin mr-1.5" /> : <ImageIcon className="h-3.5 w-3.5 mr-1.5" />}
                            生成参考图
                        </Button>
                    </div>
                </div>

                <div className="pt-2 border-t">
                    <Label className="text-xs mb-2 block">参考图 (分类管理)</Label>
                    <CharacterReferenceManager
                        episodeId={episodeId}
                        characterId={characterId}
                        formId={form.id}
                        images={{
                            three_view: form.threeViewImageUrl,
                            sheet: form.faceSheetImageUrl,
                            item_design: form.itemDesignImageUrl,
                            action_pose: form.actionPoseImageUrl,
                            outfit_design: form.outfitDesignImageUrl
                        }}
                        onImagesChange={(newImages) => onImageUpdate(newImages)}
                    />
                </div>
            </div>
        );
    }

    return (
        <div className="text-xs text-muted-foreground space-y-1 pt-2 border-t">
            <div><span className="font-medium">外貌：</span>{form.appearance}</div>
            <div><span className="font-medium">服装：</span>{form.clothing}</div>
            <div><span className="font-medium">颜色：</span>{form.colors}</div>
            {(() => {
                const count = [
                    form.faceSheetImageUrl,
                    form.threeViewImageUrl,
                    form.itemDesignImageUrl,
                    form.actionPoseImageUrl,
                    form.outfitDesignImageUrl
                ].filter(Boolean).length;

                return count > 0 && (
                    <div className="flex items-center gap-1 mt-2">
                        <ImageIcon className="h-3 w-3" />
                        <span>{count} 张参考图</span>
                    </div>
                );
            })()}
        </div>
    );
}
