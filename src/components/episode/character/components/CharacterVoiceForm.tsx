import { useState, useMemo } from "react";
import { Button, Input } from "@/components/ui";
import { Loader2, Sparkles, Volume2 } from "lucide-react";
import { VOLCENGINE_VOICES, VOICE_CATEGORY_LABELS } from "@/lib/adapters/tts/volcengineVoices";
import { MINIMAX_VOICES } from "@/lib/adapters/tts/minimaxVoices";
import type { VoiceConfig } from "@/types/episode";
import type { VoiceCategory } from "@/lib/adapters/tts/types";
import type { VoiceRecommendation } from "../hooks/useCharacterEdit";

interface CharacterVoiceFormProps {
    voiceConfig: VoiceConfig;
    onChange: (config: VoiceConfig) => void; // Pass FULL config update
    ttsModel: string;
    onAIRecommend: () => void;
    onPreview: () => void;
    isRecommending: boolean;
    isPreviewLoading: boolean;
    previewError: string | null;
    recommendations: VoiceRecommendation[];
    aiAnalysis: string;
    onRecommendationSelect: (rec: VoiceRecommendation) => void;
}

export function CharacterVoiceForm({
    voiceConfig,
    onChange,
    ttsModel,
    onAIRecommend,
    onPreview,
    isRecommending,
    isPreviewLoading,
    previewError,
    recommendations,
    aiAnalysis,
    onRecommendationSelect
}: CharacterVoiceFormProps) {
    const [selectedCategory, setSelectedCategory] = useState<VoiceCategory | "">("");

    // Get available voices based on TTS model
    const availableVoices = useMemo(() => {
        if (ttsModel === "volcengine" || ttsModel.includes("doubao")) {
            // Filter by category if selected
            if (selectedCategory) {
                return VOLCENGINE_VOICES.filter(v => v.category === selectedCategory);
            }
            return VOLCENGINE_VOICES;
        } else if (ttsModel.startsWith("minimax")) {
            return MINIMAX_VOICES;
        }

        throw new Error(`Unsupported TTS Model: ${ttsModel}`);
    }, [ttsModel, selectedCategory]);

    // Check if current voice is valid
    const isVoiceValid = availableVoices.some(v => v.id === voiceConfig.voiceId);

    return (
        <div className="pt-2 border-t">
            <div className="flex items-center justify-between mb-2">
                <label className="text-[10px] font-medium text-muted-foreground uppercase tracking-wider">音线配置</label>
                {ttsModel === "volcengine" && (
                    <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        onClick={onAIRecommend}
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
                                onClick={() => onRecommendationSelect(rec)}
                                className={`flex items-center justify-between p-1.5 rounded cursor-pointer text-xs
                                    ${voiceConfig.voiceId === rec.voiceId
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
                            value={voiceConfig.voiceId}
                            onChange={(e) => onChange({ ...voiceConfig, voiceId: e.target.value })}
                            className="flex h-8 flex-1 items-center justify-between rounded-md border border-input bg-background px-3 py-2 text-sm ring-offset-background placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-ring focus:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50"
                        >
                            {(!voiceConfig.voiceId || !isVoiceValid) && (
                                <option value="">请选择音色</option>
                            )}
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
                            onClick={onPreview}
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
                        value={voiceConfig.speed || ""}
                        onChange={(e) => onChange({
                            ...voiceConfig,
                            speed: e.target.value ? (e.target.value as 'slow' | 'normal' | 'fast') : undefined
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
                        checked={voiceConfig.emotionVariation || false}
                        onChange={(e) => onChange({
                            ...voiceConfig,
                            emotionVariation: e.target.checked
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
                        value={voiceConfig.speechHabits || ""}
                        onChange={(e) => onChange({
                            ...voiceConfig,
                            speechHabits: e.target.value || undefined
                        })}
                        className="h-8 text-sm mt-1"
                        placeholder="如：喜欢用'嗯'开头"
                    />
                </div>
            </div>
        </div>
    );
}
