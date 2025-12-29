import { useState, useRef, useMemo } from "react";
import { Button, Textarea, Input } from "@/components/ui";
import { Save, X, Volume2, Loader2, Sparkles } from "lucide-react";
import { VOICES } from "@/config/voice";
import { VOLCENGINE_VOICES, VOICE_CATEGORY_LABELS } from "@/lib/ttsAdapters/volcengineVoices";
import type { VoiceConfig } from "@/types/project";
import type { VoiceCategory } from "@/lib/ttsAdapters/types";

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

interface VoiceRecommendation {
    voiceId: string;
    voiceName: string;
    confidence: number;
    reason: string;
}

export function CharacterEditForm({
    editData,
    onEditDataChange,
    onSave,
    onCancel,
    ttsModel = "volcengine"
}: CharacterEditFormProps) {
    const [isPreviewLoading, setIsPreviewLoading] = useState(false);
    const [previewError, setPreviewError] = useState<string | null>(null);
    const [isRecommending, setIsRecommending] = useState(false);
    const [recommendations, setRecommendations] = useState<VoiceRecommendation[]>([]);
    const [aiAnalysis, setAiAnalysis] = useState<string>("");
    const [selectedCategory, setSelectedCategory] = useState<VoiceCategory | "">("");
    const audioRef = useRef<HTMLAudioElement | null>(null);

    // Get available voices based on TTS model
    const availableVoices = useMemo(() => {
        if (ttsModel === "volcengine") {
            // Filter by category if selected
            if (selectedCategory) {
                return VOLCENGINE_VOICES.filter(v => v.category === selectedCategory);
            }
            return VOLCENGINE_VOICES;
        }
        return VOICES;
    }, [ttsModel, selectedCategory]);

    // Handle AI voice recommendation
    const handleAIRecommend = async () => {
        setIsRecommending(true);
        setRecommendations([]);
        setAiAnalysis("");

        try {
            const response = await fetch("/api/voice/recommend", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({
                    name: editData.name,
                    gender: editData.gender,
                    ageRange: editData.ageRange,
                    personality: editData.description,
                    description: `${editData.appearance} ${editData.clothing}`,
                }),
            });

            if (!response.ok) {
                const error = await response.json();
                throw new Error(error.error || "推荐失败");
            }

            const data = await response.json();
            setRecommendations(data.recommendations || []);
            setAiAnalysis(data.analysis || "");

            // Auto-select the first recommendation
            if (data.recommendations?.length > 0) {
                const topVoice = data.recommendations[0];
                onEditDataChange({
                    ...editData,
                    voiceConfig: { ...editData.voiceConfig, voiceId: topVoice.voiceId }
                });
            }
        } catch (error) {
            console.error("AI recommend error:", error);
            setAiAnalysis(error instanceof Error ? error.message : "推荐失败");
        } finally {
            setIsRecommending(false);
        }
    };

    // Handle voice preview
    const handleVoicePreview = async () => {
        setIsPreviewLoading(true);
        setPreviewError(null);

        try {
            const response = await fetch("/api/voice/preview", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({
                    voiceId: editData.voiceConfig.voiceId,
                    text: `大家好，我是${editData.name || "这个角色"}。这是我的声音测试。`,
                }),
            });

            if (!response.ok) {
                const error = await response.json();
                throw new Error(error.error || "语音生成失败");
            }

            const data = await response.json();

            // Create audio element and play
            const audioBlob = new Blob(
                [Uint8Array.from(atob(data.audio), c => c.charCodeAt(0))],
                { type: `audio/${data.format}` }
            );
            const audioUrl = URL.createObjectURL(audioBlob);

            // Stop any existing audio
            if (audioRef.current) {
                audioRef.current.pause();
                URL.revokeObjectURL(audioRef.current.src);
            }

            // Play new audio
            audioRef.current = new Audio(audioUrl);
            audioRef.current.play();

        } catch (error) {
            console.error("Voice preview error:", error);
            setPreviewError(error instanceof Error ? error.message : "试听失败");
        } finally {
            setIsPreviewLoading(false);
        }
    };

    return (
        <div className="space-y-3">
            <div>
                <label className="text-[10px] font-medium text-muted-foreground uppercase tracking-wider">名称</label>
                <Input
                    value={editData.name}
                    onChange={(e) => onEditDataChange({ ...editData, name: e.target.value })}
                    className="h-8 text-sm mt-1"
                />
            </div>
            <div>
                <label className="text-[10px] font-medium text-muted-foreground uppercase tracking-wider">简介</label>
                <Textarea
                    value={editData.description}
                    onChange={(e) => onEditDataChange({ ...editData, description: e.target.value })}
                    className="min-h-[60px] text-sm mt-1 resize-none"
                />
            </div>
            <div>
                <label className="text-[10px] font-medium text-muted-foreground uppercase tracking-wider">外貌</label>
                <Textarea
                    value={editData.appearance}
                    onChange={(e) => onEditDataChange({ ...editData, appearance: e.target.value })}
                    className="min-h-[60px] text-sm mt-1 resize-none"
                />
            </div>
            <div>
                <label className="text-[10px] font-medium text-muted-foreground uppercase tracking-wider">服装</label>
                <Input
                    value={editData.clothing}
                    onChange={(e) => onEditDataChange({ ...editData, clothing: e.target.value })}
                    className="h-8 text-sm mt-1"
                />
            </div>
            <div>
                <label className="text-[10px] font-medium text-muted-foreground uppercase tracking-wider">配色</label>
                <Input
                    value={editData.colors}
                    onChange={(e) => onEditDataChange({ ...editData, colors: e.target.value })}
                    className="h-8 text-sm mt-1"
                    placeholder="如: 蓝色, 白色"
                />
            </div>
            <div>
                <label className="text-[10px] font-medium text-muted-foreground uppercase tracking-wider">性别</label>
                <select
                    value={editData.gender}
                    onChange={(e) => onEditDataChange({ ...editData, gender: e.target.value })}
                    className="flex h-8 w-full items-center justify-between rounded-md border border-input bg-background px-3 py-2 text-sm ring-offset-background placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-ring focus:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50 mt-1"
                >
                    <option value="">未设置</option>
                    <option value="male">男</option>
                    <option value="female">女</option>
                    <option value="other">其他</option>
                </select>
            </div>
            <div>
                <label className="text-[10px] font-medium text-muted-foreground uppercase tracking-wider">年龄感</label>
                <select
                    value={editData.ageRange}
                    onChange={(e) => onEditDataChange({ ...editData, ageRange: e.target.value })}
                    className="flex h-8 w-full items-center justify-between rounded-md border border-input bg-background px-3 py-2 text-sm ring-offset-background placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-ring focus:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50 mt-1"
                >
                    <option value="">未设置</option>
                    <option value="child">儿童</option>
                    <option value="teen">青少年</option>
                    <option value="adult">成人</option>
                    <option value="elder">老年</option>
                </select>
            </div>

            {/* Voice Configuration Section */}
            <div className="pt-2 border-t">
                <div className="flex items-center justify-between mb-2">
                    <label className="text-[10px] font-medium text-muted-foreground uppercase tracking-wider">音线配置</label>
                    {ttsModel === "volcengine" && (
                        <Button
                            type="button"
                            variant="outline"
                            size="sm"
                            onClick={handleAIRecommend}
                            disabled={isRecommending}
                            className="h-6 px-2 text-xs"
                        >
                            {isRecommending ? (
                                <Loader2 className="h-3 w-3 animate-spin mr-1" />
                            ) : (
                                <Sparkles className="h-3 w-3 mr-1" />
                            )}
                            AI 推荐
                        </Button>
                    )}
                </div>

                {/* AI Recommendations */}
                {recommendations.length > 0 && (
                    <div className="mb-3 p-2 bg-muted/50 rounded-md">
                        <p className="text-xs text-muted-foreground mb-2">{aiAnalysis}</p>
                        <div className="space-y-1">
                            {recommendations.map((rec, idx) => (
                                <div
                                    key={rec.voiceId}
                                    onClick={() => onEditDataChange({
                                        ...editData,
                                        voiceConfig: { ...editData.voiceConfig, voiceId: rec.voiceId }
                                    })}
                                    className={`flex items-center justify-between p-1.5 rounded cursor-pointer text-xs
                                        ${editData.voiceConfig.voiceId === rec.voiceId
                                            ? 'bg-primary/10 border border-primary/30'
                                            : 'hover:bg-muted'}`}
                                >
                                    <span>
                                        <span className="font-medium">{idx + 1}. {rec.voiceName}</span>
                                        <span className="text-muted-foreground ml-2">{rec.reason}</span>
                                    </span>
                                    <span className="text-muted-foreground">{rec.confidence}%</span>
                                </div>
                            ))}
                        </div>
                    </div>
                )}

                <div className="space-y-2">
                    {/* Category filter for Volcengine */}
                    {ttsModel === "volcengine" && (
                        <div>
                            <label className="text-[10px] text-muted-foreground">分类筛选</label>
                            <select
                                value={selectedCategory}
                                onChange={(e) => setSelectedCategory(e.target.value as VoiceCategory | "")}
                                className="flex h-8 w-full items-center justify-between rounded-md border border-input bg-background px-3 py-2 text-sm ring-offset-background placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-ring focus:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50 mt-1"
                            >
                                <option value="">全部分类</option>
                                {Object.entries(VOICE_CATEGORY_LABELS).map(([key, label]) => (
                                    <option key={key} value={key}>{label}</option>
                                ))}
                            </select>
                        </div>
                    )}

                    <div>
                        <label className="text-[10px] text-muted-foreground">基础音色</label>
                        <div className="flex gap-2 mt-1">
                            <select
                                value={editData.voiceConfig.voiceId}
                                onChange={(e) => onEditDataChange({
                                    ...editData,
                                    voiceConfig: { ...editData.voiceConfig, voiceId: e.target.value }
                                })}
                                className="flex h-8 flex-1 items-center justify-between rounded-md border border-input bg-background px-3 py-2 text-sm ring-offset-background placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-ring focus:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50"
                            >
                                {availableVoices.map(voice => (
                                    <option key={voice.id} value={voice.id}>
                                        {voice.name} ({voice.gender === 'male' ? '男' : '女'})
                                    </option>
                                ))}
                            </select>
                            <Button
                                type="button"
                                variant="outline"
                                size="sm"
                                onClick={handleVoicePreview}
                                disabled={isPreviewLoading}
                                className="h-8 px-3"
                                title="试听当前选择的声音"
                            >
                                {isPreviewLoading ? (
                                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                                ) : (
                                    <Volume2 className="h-3.5 w-3.5" />
                                )}
                            </Button>
                        </div>
                        {previewError && (
                            <p className="text-xs text-destructive mt-1">{previewError}</p>
                        )}
                    </div>

                    <div>
                        <label className="text-[10px] text-muted-foreground">语速</label>
                        <select
                            value={editData.voiceConfig.speed || ""}
                            onChange={(e) => onEditDataChange({
                                ...editData,
                                voiceConfig: {
                                    ...editData.voiceConfig,
                                    speed: e.target.value ? (e.target.value as 'slow' | 'normal' | 'fast') : undefined
                                }
                            })}
                            className="flex h-8 w-full items-center justify-between rounded-md border border-input bg-background px-3 py-2 text-sm ring-offset-background placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-ring focus:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50 mt-1"
                        >
                            <option value="">默认 (normal)</option>
                            <option value="slow">慢</option>
                            <option value="normal">中</option>
                            <option value="fast">快</option>
                        </select>
                    </div>

                    <div className="flex items-center gap-2">
                        <input
                            type="checkbox"
                            id="emotionVariation"
                            checked={editData.voiceConfig.emotionVariation || false}
                            onChange={(e) => onEditDataChange({
                                ...editData,
                                voiceConfig: {
                                    ...editData.voiceConfig,
                                    emotionVariation: e.target.checked
                                }
                            })}
                            className="h-4 w-4 rounded border-gray-300"
                        />
                        <label htmlFor="emotionVariation" className="text-[10px] text-muted-foreground">
                            支持情绪变化
                        </label>
                    </div>

                    <div>
                        <label className="text-[10px] text-muted-foreground">说话习惯</label>
                        <Input
                            value={editData.voiceConfig.speechHabits || ""}
                            onChange={(e) => onEditDataChange({
                                ...editData,
                                voiceConfig: {
                                    ...editData.voiceConfig,
                                    speechHabits: e.target.value || undefined
                                }
                            })}
                            className="h-8 text-sm mt-1"
                            placeholder="如：喜欢用'嗯'开头"
                        />
                    </div>
                </div>
            </div>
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
