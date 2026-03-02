import { Image as ImageIcon, Loader2, Sparkles, Wand2, Video, RefreshCw } from "lucide-react";
import { useState } from "react";
import { cn } from "@/lib/infra/utils";
import { Button, Input, Textarea, Label, ScrollArea } from "@/components/ui";
import { CharacterReferenceManager } from "@/components/shared/resource/character/CharacterReferenceManager";
import { ColorDisplay } from "../ColorDisplay";
import type { BaseCharacterForm, FormReferenceImages } from "@/types/episode";

interface EditModeContentProps {
    form: BaseCharacterForm;
    formData: {
        appearance: string;
        clothing: string;
        colors: string;
        personality: string;
    };
    onFormDataChange: (updates: Partial<{ appearance: string; clothing: string; colors: string; personality: string }>) => void;
    isGenerating: boolean;
    generatedPrompt: string | null;
    onClearPrompt: () => void;
    onGenerate: (isDryRun: boolean) => void;
    baseApiUrl: string;
    onImageUpdate: (images: FormReferenceImages) => void;
    readOnly?: boolean;
}

export function EditModeContent({
    form,
    formData,
    onFormDataChange,
    isGenerating,
    generatedPrompt,
    onClearPrompt,
    onGenerate,
    baseApiUrl,
    onImageUpdate,
    readOnly
}: EditModeContentProps) {
    const [isVideoGenerating, setIsVideoGenerating] = useState(false);

    const handleGenerateVideo = async () => {
        if (!baseApiUrl || readOnly) return;
        setIsVideoGenerating(true);
        try {
            const res = await fetch(`${baseApiUrl}/generate-video`, { method: "POST" });
            if (!res.ok) {
                const err = await res.json();
                throw new Error(err.error || "Failed to start generation");
            }
            // Ideally we show a toast here
            // toast.success("视频生成任务已开始，请稍候...");
            alert("视频生成任务已开始，请稍候刷新查看结果。");
        } catch (e) {
            console.error(e);
            alert(e instanceof Error ? e.message : "生成失败");
        } finally {
            setIsVideoGenerating(false);
        }
    };

    return (
        <div className="space-y-3 pt-2 border-t">
            {!readOnly ? (
                <>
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
                        <div className="space-y-2">
                            {/* Color Preview */}
                            <div className="p-2 rounded-md bg-muted/20 border border-border/30">
                                <ColorDisplay colors={formData.colors} />
                            </div>
                            {/* JSON Editor */}
                            <Textarea
                                value={formData.colors}
                                onChange={(e) => onFormDataChange({ colors: e.target.value })}
                                placeholder='{"primary":"#6A4C93","secondary":"#C0C0C0"}'
                                className="text-xs font-mono min-h-[60px]"
                            />
                            <p className="text-[10px] text-muted-foreground">
                                JSON 格式，支持 primary, secondary, accent 等字段
                            </p>
                        </div>
                    </div>
                    <div className="space-y-2">
                        <Label className="text-xs">性格特征</Label>
                        <Textarea
                            value={formData.personality}
                            onChange={(e) => onFormDataChange({ personality: e.target.value })}
                            placeholder="此形态的性格特征"
                            className="text-xs min-h-[60px]"
                        />
                    </div>
                </>
            ) : (
                <div className="grid grid-cols-2 gap-4 text-xs">
                    <div className="col-span-2 space-y-1">
                        <span className="font-medium text-muted-foreground">外貌：</span>
                        <p className="leading-relaxed bg-muted/20 p-2 rounded">{formData.appearance || "未填写"}</p>
                    </div>
                    <div className="space-y-1">
                        <span className="font-medium text-muted-foreground">服装：</span>
                        <p className="leading-relaxed bg-muted/20 p-2 rounded">{formData.clothing || "未填写"}</p>
                    </div>
                    <div className="space-y-1">
                        <span className="font-medium text-muted-foreground">颜色：</span>
                        <div className="bg-muted/20 p-2 rounded">
                            <ColorDisplay colors={formData.colors} />
                        </div>
                    </div>
                    <div className="col-span-2 space-y-1">
                        <span className="font-medium text-muted-foreground">性格：</span>
                        <p className="leading-relaxed bg-muted/20 p-2 rounded">{formData.personality || "未填写"}</p>
                    </div>
                </div>
            )}

            {!readOnly && (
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
                                <Label className="text-[10px] text-muted-foreground">生成的提示词 (预览)</Label>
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
                            预览提示词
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
            )}

            <div className="pt-2 border-t">
                <Label className="text-xs mb-2 block">参考图 (分类管理)</Label>
                <CharacterReferenceManager
                    baseApiUrl={baseApiUrl}
                    images={{
                        three_view: form.threeViewImageUrl,
                        sheet: form.faceSheetImageUrl,
                    }}
                    onImagesChange={(newImages) => onImageUpdate(newImages)}
                    readOnly={readOnly}
                />
            </div>

            <div className="pt-2 border-t">
                <Label className="text-xs mb-2 block">动态参考 (视频)</Label>
                <div className="rounded-lg border bg-muted/10 p-3 min-h-[100px] flex items-center justify-center relative">
                    {form.referenceVideoUrl ? (
                        <div className="relative w-full aspect-video bg-black rounded overflow-hidden group">
                            <video
                                src={form.referenceVideoUrl}
                                controls
                                className="w-full h-full object-contain"
                                poster={form.faceSheetImageUrl || form.threeViewImageUrl || undefined} // Fallback to char images
                            />
                            {!readOnly && (
                                <Button
                                    variant="secondary"
                                    size="sm"
                                    className="absolute top-2 right-2 opacity-0 group-hover:opacity-100 transition-opacity h-8 px-2"
                                    onClick={handleGenerateVideo}
                                    disabled={isVideoGenerating}
                                >
                                    <RefreshCw className={cn("h-3.5 w-3.5 mr-1", isVideoGenerating && "animate-spin")} />
                                    重新生成
                                </Button>
                            )}
                        </div>
                    ) : (
                        <div className="text-center space-y-2 py-4">
                            <p className="text-[10px] text-muted-foreground leading-relaxed">
                                生成一段 4秒 的角色 360° 动态预览视频<br />
                                用于辅助视频模型保持一致性
                            </p>
                            {!readOnly && (
                                <Button
                                    size="sm"
                                    variant="secondary" // Changed from outline to secondary for better visibility
                                    onClick={handleGenerateVideo}
                                    disabled={isVideoGenerating || !(form.threeViewImageUrl || form.faceSheetImageUrl)}
                                    className="h-8"
                                >
                                    {isVideoGenerating ? <Loader2 className="h-3.5 w-3.5 animate-spin mr-1.5" /> : <Video className="h-3.5 w-3.5 mr-1.5" />}
                                    生成参考视频
                                </Button>
                            )}
                            {(!readOnly && !form.threeViewImageUrl && !form.faceSheetImageUrl) && (
                                <p className="text-[10px] text-destructive mt-1">需先上传三视图或面部特写</p>
                            )}
                        </div>
                    )}
                </div>
            </div>
        </div>
    );
}
