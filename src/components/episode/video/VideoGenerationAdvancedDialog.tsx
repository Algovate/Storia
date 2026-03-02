"use client";

import { useState, useEffect } from "react";
import {
    Dialog,
    DialogContent,
    DialogDescription,
    DialogHeader,
    DialogTitle,
    DialogFooter,
} from "@/components/ui/Dialog";
import { Button } from "@/components/ui/Button";
import { Label } from "@/components/ui/Label";
import { Textarea } from "@/components/ui/Textarea";
import { Input } from "@/components/ui/Input";
import { CompactSelect } from "@/components/ui/CompactSelect";
import { Slider } from "@/components/ui/slider";
import { Switch } from "@/components/ui/switch";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Loader2, Wand2, Image as ImageIcon, Video, Settings2, User as UserIcon, Clapperboard, LayoutGrid } from "lucide-react";
import { cn } from "@/lib/infra/utils";
import type { Panel, Character, EpisodeItem, EpisodeLocation, SeriesCharacterForm, SoundDesignSpec } from "@/types/episode";
import type { ShotTimelinePlan } from "@/types/keyframes";
import { Badge } from "@/components/ui/Badge";
import { useVideoModelCapabilities } from "@/hooks/useVideoModelCapabilities";
import { ShotTimelineSection } from "../panel-detail/ShotTimelineSection";
import { ImageUploadInput } from "@/components/common/ImageUploadInput";
import { getPanelEndFrame } from "@/lib/panels/keyframes";

interface VideoGenerationAdvancedDialogProps {
    isOpen: boolean;
    onClose: () => void;
    panel: Panel;
    episodeId: string;
    onGenerate: (model: string) => Promise<void>;
    onUpdatePanel: (updates: Partial<Panel>) => Promise<void>;
    characters: Character[];
    items: EpisodeItem[];
    locations: EpisodeLocation[];
    isGenerating?: boolean;
    videoModel?: string | null;
    // Grid / Multi-Shot Props
    onGenerateShotTimelineGrid?: (options?: { saveToPanel?: boolean; regeneratePlan?: boolean }) => Promise<{ plan: any; formattedTimeline: string | null; gridImage?: { imageData: string; mimeType: string; prompt: string } | null; gridImageUrl?: string | null; saved?: boolean; savedPlan?: boolean; savedGrid?: boolean }>;
    isGeneratingShotTimelineGrid?: boolean;
    shotTimelineGridImage?: string | null;
    // Timeline Props
    shotTimelinePlan?: ShotTimelinePlan | null;
    onPlanChange?: (plan: ShotTimelinePlan | null) => void;
}

export function VideoGenerationAdvancedDialog({
    isOpen,
    onClose,
    panel,
    episodeId,
    onGenerate,
    onUpdatePanel,
    characters,
    items,
    locations,
    isGenerating = false,
    videoModel: initialVideoModel,
    onGenerateShotTimelineGrid,
    isGeneratingShotTimelineGrid = false,
    shotTimelineGridImage,
    shotTimelinePlan,
    onPlanChange,
}: VideoGenerationAdvancedDialogProps) {

    // Form State
    const [action, setAction] = useState(panel.action || "");
    const [negativePrompt, setNegativePrompt] = useState(panel.negativePrompt || "");
    const [cameraMotion, setCameraMotion] = useState(panel.cameraMotion || "static");
    const [videoModel, setVideoModel] = useState(panel.videoModel || initialVideoModel || "seedance-1-5-pro");
    const [duration, setDuration] = useState(panel.targetVideoDuration || 5);
    const [enableModelAudio, setEnableModelAudio] = useState<boolean>(false); // Need to parse soundDesignSpec
    const [selectedCharacterId, setSelectedCharacterId] = useState<string>("none");
    const [characterFormName, setCharacterFormName] = useState<string>("default");

    // Advanced References
    const [characterReferenceUrl, setCharacterReferenceUrl] = useState<string>("");
    const [endFrameImage, setEndFrameImage] = useState<string | null>(null);

    // Model Capabilities
    const modelCapabilities = useVideoModelCapabilities(videoModel);
    const supportsMultiShotNarrative = modelCapabilities?.supportsMultiShotNarrative ?? false;
    const canGenerateGrid = supportsMultiShotNarrative && !!onGenerateShotTimelineGrid;
    const supportsCharacterVideoReference = modelCapabilities?.supportsCharacterVideoReference ?? false;
    const supportsEndFrame = modelCapabilities?.supportsEndFrame ?? false;

    // Load initial state when panel changes or dialog opens
    useEffect(() => {
        if (isOpen && panel) {
            setAction(panel.action || "");
            setNegativePrompt(panel.negativePrompt || "");
            setCameraMotion(panel.cameraMotion || "static");
            setVideoModel(panel.videoModel || initialVideoModel || "seedance-1-5-pro");
            setDuration(panel.targetVideoDuration || 5);

            // Parse sound spec
            try {
                if (panel.soundDesignSpec) {
                    // It's already an object based on types
                    const spec = panel.soundDesignSpec as SoundDesignSpec;
                    setEnableModelAudio(!!spec.enableModelAudio);
                } else {
                    setEnableModelAudio(false);
                }
            } catch (e) {
                setEnableModelAudio(false);
            }

            // Parse character constraints
            try {
                if (panel.characterConstraints) {
                    const constraints = JSON.parse(panel.characterConstraints);
                    setSelectedCharacterId(constraints.characterReferenceId || "none");
                    // If we have character interactions/forms, we could parse them too
                    // For now, simple single character ref
                    if (constraints.characterReferenceId && characters) {
                        const char = characters.find(c => c.id === constraints.characterReferenceId);
                        if (char) {
                            // Try to find form mapping if complex constraints exist, otherwise default
                            const formMap = constraints.characterForms || {};
                            setCharacterFormName(formMap[char.name] || "default");
                        }
                    }
                } else {
                    setSelectedCharacterId("none");
                }
            } catch (e) {
                setSelectedCharacterId("none");
            }

            // Parse Reference Assets
            setCharacterReferenceUrl(panel.characterReferenceUrl || "");

            // Parse End Frame (from keyframes)
            const loadedEndFrame = getPanelEndFrame(panel.keyframes);
            setEndFrameImage(loadedEndFrame);
        }
    }, [isOpen, panel, initialVideoModel, characters]);

    const handleSaveAndGenerate = async () => {
        // 1. Construct updates
        const soundDesignSpecObj: SoundDesignSpec = panel.soundDesignSpec ? { ...panel.soundDesignSpec } : {};
        soundDesignSpecObj.enableModelAudio = enableModelAudio;

        const characterConstraintsObj = panel.characterConstraints ? JSON.parse(panel.characterConstraints) : {};

        if (selectedCharacterId && selectedCharacterId !== "none") {
            characterConstraintsObj.characterReferenceId = selectedCharacterId;

            // If form is selected (and not default/none), update form mapping
            if (characterFormName && characterFormName !== "default") {
                const char = characters.find(c => c.id === selectedCharacterId);
                if (char) {
                    characterConstraintsObj.characterForms = {
                        ...characterConstraintsObj.characterForms,
                        [char.name]: characterFormName
                    };
                }
            }
        } else {
            // Remove reference if set to none
            delete characterConstraintsObj.characterReferenceId;
        }

        const updates: Partial<Panel> = {
            action,
            negativePrompt,
            cameraMotion,
            videoModel,
            soundDesignSpec: soundDesignSpecObj,
            characterConstraints: JSON.stringify(characterConstraintsObj),
            characterReferenceUrl: characterReferenceUrl || null,
        };

        // Handle End Frame (save as keyframe t=1.0)
        // Note: Real logic might need to merge with existing keyframes, 
        // but for now we'll assume the BE or a helper handles keyframe merging if we were passing it fully.
        // However, onUpdatePanel expects Partial<Panel>. 
        // We'll simplisticly construct the keyframes array if endFrameImage changed.
        if (endFrameImage) {
            const existingKeyframes = typeof panel.keyframes === 'string'
                ? JSON.parse(panel.keyframes)
                : (Array.isArray(panel.keyframes) ? panel.keyframes : []);

            // Remove existing end frame (>= 0.99)
            const filtered = existingKeyframes.filter((k: any) => k.timeRatio < 0.99);

            // Add new end frame
            filtered.push({
                id: `kf_end_${Date.now()}`,
                timeRatio: 1.0,
                imageUrl: endFrameImage,
                label: "End Frame"
            });

            updates.keyframes = JSON.stringify(filtered);
        } else if (endFrameImage === null && getPanelEndFrame(panel.keyframes)) {
            // User cleared end frame
            const existingKeyframes = typeof panel.keyframes === 'string'
                ? JSON.parse(panel.keyframes)
                : (Array.isArray(panel.keyframes) ? panel.keyframes : []);
            const filtered = existingKeyframes.filter((k: any) => k.timeRatio < 0.99);
            updates.keyframes = JSON.stringify(filtered);
        }

        // 2. Save Panel
        await onUpdatePanel(updates);

        // 3. Generate
        await onGenerate(videoModel);

        // Close dialog logic can be handled by parent or keep open? Usually close on success.
        onClose();
    };

    const selectedCharacter = characters.find(c => c.id === selectedCharacterId);
    // Helper to get forms for selected character
    const getCharacterForms = () => {
        if (!selectedCharacter) return [];
        // Flatten forms logic based on what's available in schema/types
        // Assuming SeriesCharacter has forms or Character has forms
        // The type definition might need checking, but standard is `character.forms` or `character.seriesCharacter.forms`
        // For now, safe empty array if complex forms not fully typed in frontend yet
        return (selectedCharacter as any).forms || (selectedCharacter as any).seriesCharacter?.forms || [];
    };

    // ... (previous imports and setup code remains the same up to line 166)

    return (
        <Dialog open={isOpen} onOpenChange={onClose} className="max-w-[90vw] h-[90vh]">
            <DialogContent className="w-full h-full flex flex-col p-0 gap-0 overflow-hidden bg-slate-950 text-slate-100 border-slate-800 shadow-2xl">
                <DialogHeader className="px-6 py-3 border-b border-slate-800 bg-slate-900/50 shrink-0 flex flex-row items-center justify-between">
                    <div className="flex items-center gap-3">
                        <Badge variant="outline" className="bg-slate-800 text-slate-400 border-slate-700 font-mono">
                            #{panel.order + 1}
                        </Badge>
                        <DialogTitle className="text-lg font-medium text-slate-100 flex items-center gap-2">
                            高级视频生成 <span className="text-slate-500 font-normal text-sm">Advanced Video Gen</span>
                        </DialogTitle>
                    </div>
                </DialogHeader>

                <div className="flex-1 overflow-hidden flex flex-row">
                    {/* LEFT SIDEBAR: CONFIGURATION (Fixed Width) */}
                    <div className="w-[400px] border-r border-slate-800 bg-slate-900/30 flex flex-col">
                        <ScrollArea className="flex-1">
                            <div className="p-6 space-y-8">
                                {/* Section 1: Model Settings */}
                                <div className="space-y-4">
                                    <div className="flex items-center gap-2 text-emerald-400 font-medium text-sm uppercase tracking-wider">
                                        <Settings2 className="w-4 h-4" />
                                        模型设定 (Model)
                                    </div>
                                    <div className="space-y-4 pl-2 border-l-2 border-slate-800">
                                        <CompactSelect
                                            label="生成模型"
                                            value={videoModel}
                                            onChange={setVideoModel}
                                            className="bg-slate-900 border-slate-800 text-slate-200"
                                            optionsClassName="bg-slate-950 border-slate-800 text-slate-200"
                                            options={[
                                                { value: "seedance-1-5-pro", label: "Seedance 1.5 Pro (推荐)" },
                                                { value: "sora-2", label: "Sora 2.0 (Preview)" },
                                                { value: "kling-geo", label: "Kling Geometry" },
                                                { value: "luma-dream-machine", label: "Luma Dream Machine" },
                                                { value: "local-ffmpeg", label: "Local FFmpeg" },
                                            ]}
                                        />

                                        <div className="space-y-3">
                                            <div className="flex justify-between items-center">
                                                <Label className="text-xs text-slate-400">视频时长</Label>
                                                <span className="text-emerald-400 font-mono text-xs">{duration}s</span>
                                            </div>
                                            <Slider
                                                value={[duration]}
                                                onValueChange={(vals) => setDuration(vals[0])}
                                                min={2}
                                                max={10}
                                                step={1}
                                                className="py-1"
                                            />
                                        </div>

                                        <div className="flex items-center justify-between">
                                            <Label className="text-xs text-slate-400">启用音效 (Audio)</Label>
                                            <Switch
                                                checked={enableModelAudio}
                                                onCheckedChange={setEnableModelAudio}
                                                className="scale-75"
                                            />
                                        </div>
                                    </div>
                                </div>

                                {/* Section 2: Character */}
                                <div className="space-y-4">
                                    <div className="flex items-center gap-2 text-indigo-400 font-medium text-sm uppercase tracking-wider">
                                        <UserIcon className="w-4 h-4" />
                                        角色 (Character)
                                    </div>
                                    <div className="space-y-4 pl-2 border-l-2 border-slate-800">
                                        <CompactSelect
                                            label="角色一致性"
                                            value={selectedCharacterId}
                                            onChange={setSelectedCharacterId}
                                            className="bg-slate-900 border-slate-800 text-slate-200"
                                            optionsClassName="bg-slate-950 border-slate-800 text-slate-200"
                                            options={[
                                                { value: "none", label: "不指定 (None)" },
                                                ...characters.map(char => ({
                                                    value: char.id,
                                                    label: char.name
                                                }))
                                            ]}
                                        />
                                        {selectedCharacterId !== "none" && (
                                            <CompactSelect
                                                label="指定形态"
                                                value={characterFormName}
                                                onChange={setCharacterFormName}
                                                disabled={getCharacterForms().length === 0}
                                                className="bg-slate-900 border-slate-800 text-slate-200"
                                                optionsClassName="bg-slate-950 border-slate-800 text-slate-200"
                                                options={[
                                                    { value: "default", label: "默认形态" },
                                                    ...getCharacterForms().map((form: any) => ({
                                                        value: form.name,
                                                        label: form.name
                                                    }))
                                                ]}
                                            />
                                        )}
                                    </div>
                                </div>

                                {/* Section 3: Action & Camera */}
                                <div className="space-y-4">
                                    <div className="flex items-center gap-2 text-amber-400 font-medium text-sm uppercase tracking-wider">
                                        <Clapperboard className="w-4 h-4" />
                                        动作与运镜 (Action)
                                    </div>
                                    <div className="space-y-4 pl-2 border-l-2 border-slate-800">
                                        <div className="space-y-2">
                                            <Label className="text-xs text-slate-400">动作描述 (Prompt)</Label>
                                            <Textarea
                                                value={action}
                                                onChange={(e) => setAction(e.target.value)}
                                                placeholder="Describe the action..."
                                                className="min-h-[100px] bg-slate-900 border-slate-700 resize-none font-mono text-xs leading-relaxed p-3 focus:ring-amber-500/50 focus:border-amber-500"
                                            />
                                        </div>
                                        <div className="space-y-2">
                                            <Label className="text-xs text-slate-400">负向提示 (Negative)</Label>
                                            <Input
                                                value={negativePrompt}
                                                onChange={(e) => setNegativePrompt(e.target.value)}
                                                placeholder="low quality..."
                                                className="bg-slate-900 border-slate-700 font-mono text-xs h-8"
                                            />
                                        </div>
                                        <CompactSelect
                                            label="运镜方式"
                                            value={cameraMotion}
                                            onChange={setCameraMotion}
                                            className="bg-slate-900 border-slate-800 text-slate-200"
                                            optionsClassName="bg-slate-950 border-slate-800 text-slate-200"
                                            options={[
                                                { value: "static", label: "固定 (Static)" },
                                                { value: "zoom_in", label: "推 (Zoom In)" },
                                                { value: "zoom_out", label: "拉 (Zoom Out)" },
                                                { value: "pan_left", label: "左摇 (Pan Left)" },
                                                { value: "pan_right", label: "右摇 (Pan Right)" },
                                                { value: "pan_up", label: "上摇 (Pan Up)" },
                                                { value: "pan_down", label: "下摇 (Pan Down)" },
                                                { value: "shake", label: "晃动 (Shake)" },
                                            ]}
                                        />
                                    </div>
                                </div>
                            </div>

                            {/* Section 4: Reference Assets (New) */}
                            {(supportsCharacterVideoReference || supportsEndFrame) && (
                                <div className="space-y-4">
                                    <div className="flex items-center gap-2 text-blue-400 font-medium text-sm uppercase tracking-wider">
                                        <Video className="w-4 h-4" />
                                        参考素材 (References)
                                    </div>
                                    <div className="space-y-4 pl-2 border-l-2 border-slate-800">
                                        {/* Character Video Reference */}
                                        {supportsCharacterVideoReference && (
                                            <div className="space-y-2">
                                                <Label className="text-xs text-slate-400">动作参考视频 (Video Ref)</Label>
                                                <Input
                                                    value={characterReferenceUrl}
                                                    onChange={(e) => setCharacterReferenceUrl(e.target.value)}
                                                    placeholder="https://... (Video URL)"
                                                    className="bg-slate-900 border-slate-700 font-mono text-xs h-8"
                                                />
                                                <p className="text-[10px] text-slate-500">
                                                    * 用于迁移视频中的动作/姿态
                                                </p>
                                            </div>
                                        )}
                                    </div>
                                </div>
                            )}
                        </ScrollArea>

                        {/* Sidebar Footer: Save/Generate */}
                        <div className="p-4 border-t border-slate-800 bg-slate-900/80 backdrop-blur-sm shrink-0 flex flex-col gap-2">
                            <Button
                                onClick={handleSaveAndGenerate}
                                disabled={isGenerating}
                                className="w-full bg-emerald-600 hover:bg-emerald-500 text-white shadow-lg shadow-emerald-900/20"
                            >
                                {isGenerating ? (
                                    <>
                                        <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                                        生成中...
                                    </>
                                ) : (
                                    <>
                                        <Wand2 className="w-4 h-4 mr-2" />
                                        保存并生成
                                    </>
                                )}
                            </Button>
                            <Button variant="ghost" onClick={onClose} disabled={isGenerating} className="w-full text-slate-500 hover:text-slate-300 h-8 text-xs">
                                取消 (Cancel)
                            </Button>
                        </div>
                    </div>

                    {/* MAIN WORKSPACE: PREVIEWS & TIMELINE */}
                    <div className="flex-1 bg-slate-950 flex flex-col h-full overflow-hidden relative">
                        <div className="absolute inset-0 bg-[url('/grid-pattern.svg')] opacity-5 pointer-events-none" />

                        <ScrollArea className="flex-1">
                            <div className="p-8 space-y-8 max-w-5xl mx-auto">

                                {/* Top Row: Visual References */}
                                <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
                                    {/* Start Image (3 cols in multi-shot, centered in single-shot) */}
                                    <div className={cn(
                                        "space-y-3 transition-all duration-500",
                                        supportsMultiShotNarrative
                                            ? (supportsEndFrame ? "lg:col-span-3" : "lg:col-span-4")
                                            : "lg:col-span-12 flex flex-col items-center"
                                    )}>
                                        <Label className="text-xs font-semibold text-slate-500 uppercase tracking-wider flex items-center gap-2 self-start lg:self-auto">
                                            <ImageIcon className="w-3 h-3" />
                                            起始画面
                                        </Label>
                                        <div className={cn(
                                            "aspect-video relative rounded-lg border border-slate-800 bg-slate-900/50 overflow-hidden group shadow-md",
                                            supportsMultiShotNarrative ? "w-full" : "w-full max-w-2xl border-slate-700"
                                        )}>
                                            {panel.imageUrl ? (
                                                // eslint-disable-next-line @next/next/no-img-element
                                                <img
                                                    src={panel.imageUrl}
                                                    alt="Start Frame"
                                                    className="w-full h-full object-cover"
                                                />
                                            ) : (
                                                <div className="w-full h-full flex items-center justify-center text-slate-600">
                                                    <ImageIcon className="w-8 h-8 opacity-20" />
                                                </div>
                                            )}
                                        </div>
                                    </div>

                                    {/* Grid Preview (8 cols - if active) */}
                                    {supportsMultiShotNarrative && (
                                        <div className={cn(
                                            "space-y-3",
                                            supportsEndFrame ? "lg:col-span-6" : "lg:col-span-8"
                                        )}>
                                            <div className="flex items-center justify-between">
                                                <Label className="text-xs font-semibold text-slate-500 uppercase tracking-wider flex items-center gap-2">
                                                    <LayoutGrid className="w-3 h-3" />
                                                    多镜头预览 (Grid Preview)
                                                </Label>
                                                {canGenerateGrid && !isGeneratingShotTimelineGrid && (
                                                    <Button
                                                        variant="ghost"
                                                        size="sm"
                                                        onClick={() => onGenerateShotTimelineGrid?.({ saveToPanel: true })}
                                                        className="h-6 text-[10px] text-emerald-500 hover:text-emerald-400 hover:bg-emerald-950/20 px-2"
                                                    >
                                                        <Wand2 className="w-3 h-3 mr-1" />
                                                        重新生成
                                                    </Button>
                                                )}
                                            </div>
                                            <div className="aspect-[21/9] w-full rounded-lg border border-slate-800 bg-slate-900/30 relative overflow-hidden flex items-center justify-center">
                                                {shotTimelineGridImage || panel.shotTimelineGridImageUrl ? (
                                                    // eslint-disable-next-line @next/next/no-img-element
                                                    <img
                                                        src={shotTimelineGridImage || panel.shotTimelineGridImageUrl || ""}
                                                        alt="Grid Preview"
                                                        className="h-full object-contain"
                                                    />
                                                ) : (
                                                    <div className="text-center">
                                                        {isGeneratingShotTimelineGrid ? (
                                                            <div className="flex flex-col items-center gap-2 text-emerald-500">
                                                                <Loader2 className="w-6 h-6 animate-spin" />
                                                                <span className="text-xs">Generating Grid...</span>
                                                            </div>
                                                        ) : (
                                                            <div className="flex flex-col items-center gap-2 text-slate-600">
                                                                <LayoutGrid className="w-8 h-8 opacity-20" />
                                                                <p className="text-xs">暂无 Grid 预览</p>
                                                                {canGenerateGrid && (
                                                                    <Button
                                                                        variant="outline"
                                                                        size="sm"
                                                                        onClick={() => onGenerateShotTimelineGrid?.({ saveToPanel: true })}
                                                                        className="mt-2 text-xs border-slate-700 text-slate-400 hover:text-slate-200"
                                                                    >
                                                                        生成预览
                                                                    </Button>
                                                                )}
                                                            </div>
                                                        )}
                                                    </div>
                                                )}
                                            </div>
                                        </div>
                                    )}

                                    {/* End Frame (if supported) */}
                                    {supportsEndFrame && (
                                        <div className={cn(
                                            "space-y-3 transition-all duration-500",
                                            supportsMultiShotNarrative ? "lg:col-span-3" : "lg:col-span-12 flex flex-col items-center"
                                        )}>
                                            <Label className="text-xs font-semibold text-slate-500 uppercase tracking-wider flex items-center gap-2 self-start lg:self-auto">
                                                <ImageIcon className="w-3 h-3" />
                                                结束画面 (End Frame)
                                            </Label>
                                            <div className={cn(
                                                "aspect-video relative rounded-lg border border-slate-800 bg-slate-900/50 overflow-hidden group shadow-md hover:border-slate-600 transition-colors",
                                                supportsMultiShotNarrative ? "w-full" : "w-full max-w-2xl border-slate-700"
                                            )}>
                                                {endFrameImage ? (
                                                    <>
                                                        {/* eslint-disable-next-line @next/next/no-img-element */}
                                                        <img
                                                            src={endFrameImage}
                                                            alt="End Frame"
                                                            className="w-full h-full object-cover"
                                                        />
                                                        {/* Clear Button */}
                                                        <Button
                                                            variant="destructive"
                                                            size="icon"
                                                            className="absolute top-2 right-2 w-6 h-6 opacity-0 group-hover:opacity-100 transition-opacity"
                                                            onClick={() => setEndFrameImage(null)}
                                                        >
                                                            <span className="sr-only">Clear</span>
                                                            <div className="w-3 h-3 bg-white mask-icon" style={{ maskImage: "url(/icons/x.svg)" }}>x</div>
                                                        </Button>
                                                    </>
                                                ) : (
                                                    <div className="w-full h-full flex flex-col items-center justify-center text-slate-600 gap-2 p-4">
                                                        <ImageUploadInput
                                                            imageUrl={""} // Used for upload only
                                                            onImageUrlChange={() => { }}
                                                            onFileSelect={(file) => {
                                                                if (file) {
                                                                    // Mock upload for now: creating object URL
                                                                    // In real app, this should upload to S3/Cloud and return URL
                                                                    const url = URL.createObjectURL(file);
                                                                    setEndFrameImage(url);
                                                                }
                                                            }}
                                                            label="上传尾帧"
                                                            className="w-full h-full opacity-0 absolute inset-0 cursor-pointer"
                                                        />
                                                        <ImageIcon className="w-8 h-8 opacity-20" />
                                                        <span className="text-xs text-slate-500 text-center">点击上传尾帧<br />(Optional)</span>
                                                    </div>
                                                )}
                                            </div>
                                        </div>
                                    )}
                                </div>

                                {/* Divider */}
                                {supportsMultiShotNarrative && <div className="h-px bg-slate-800/50" />}

                                {/* Bottom: Shot Timeline Editor */}
                                {supportsMultiShotNarrative && (
                                    <div className="space-y-4">
                                        <Label className="text-sm font-medium text-slate-300 flex items-center gap-2">
                                            <Clapperboard className="w-4 h-4 text-emerald-400" />
                                            分镜脚本 (Shot Timeline)
                                        </Label>
                                        <div className="bg-slate-900/20 rounded-xl border border-slate-800/50 p-1">
                                            <ShotTimelineSection
                                                panel={panel}
                                                shotTimelinePlan={shotTimelinePlan}
                                                onPlanChange={onPlanChange}
                                            />
                                        </div>
                                    </div>
                                )}
                            </div>
                        </ScrollArea>
                    </div>
                </div>
            </DialogContent >
        </Dialog >
    );
}
