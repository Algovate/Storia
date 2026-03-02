import { useState, useRef } from "react";
import type { VoiceConfig } from "@/types/episode";

export interface VoiceRecommendation {
    voiceId: string;
    voiceName: string;
    confidence: number;
    reason: string;
}

interface UseCharacterEditProps {
    editData: {
        name: string;
        description: string;
        appearance: string;
        clothing: string;
        colors: string;
        gender: string;
        ageRange: string;
        voiceConfig: VoiceConfig;
        personality?: string;
    };
    onEditDataChange: (data: UseCharacterEditProps['editData']) => void;
    ttsModel?: string;
}

export function useCharacterEdit({ editData, onEditDataChange, ttsModel = "volcengine" }: UseCharacterEditProps) {

    const [isPreviewLoading, setIsPreviewLoading] = useState(false);
    const [previewError, setPreviewError] = useState<string | null>(null);
    const [isRecommending, setIsRecommending] = useState(false);
    const [recommendations, setRecommendations] = useState<VoiceRecommendation[]>([]);
    const [aiAnalysis, setAiAnalysis] = useState<string>("");
    const audioRef = useRef<HTMLAudioElement | null>(null);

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
                    personality: editData.personality || "",
                    description: `${editData.appearance} ${editData.clothing}`,
                    ttsEngine: ttsModel.startsWith("minimax") ? "minimax" : "volcengine",
                }),
            });

            if (!response.ok) {
                const error = await response.json();
                throw new Error(error.error || "推荐失败");
            }

            const data = await response.json() as { recommendations: VoiceRecommendation[], analysis: string };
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

    const handleVoicePreview = async () => {
        setIsPreviewLoading(true);
        setPreviewError(null);

        try {
            const response = await fetch("/api/voice/preview", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({
                    voiceId: editData.voiceConfig.voiceId,
                    ttsEngine: ttsModel.startsWith("minimax") ? "minimax" : (ttsModel === "volcengine" ? "volcengine" : "gemini"),
                    text: `大家好，我是${editData.name || "这个角色"}。这是我的声音测试。`,
                }),
            });

            if (!response.ok) {
                const error = await response.json();
                throw new Error(error.error || "语音生成失败");
            }

            // Create audio element and play
            const audioBlob = await response.blob();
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

    return {
        isPreviewLoading,
        previewError,
        isRecommending,
        recommendations,
        aiAnalysis,
        handleAIRecommend,
        handleVoicePreview,
    };
}
