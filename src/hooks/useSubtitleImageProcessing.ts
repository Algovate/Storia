"use client";

import { useState, useEffect } from "react";
import type { SubtitleType } from "@/types/subtitleTypes";
import type { DialogueConfig, SFXConfig } from "@/lib/textOverlay";
import { applySubtitleOverlayClient } from "@/lib/subtitleOverlayClient";

interface UseSubtitleImageProcessingParams {
    cleanImageUrl: string | undefined | null;
    dialogueConfig: DialogueConfig | undefined;
    sfxConfig: SFXConfig | undefined;
    subtitleType: SubtitleType;
}

interface UseSubtitleImageProcessingResult {
    processedImageUrl: string | null;
    isProcessing: boolean;
}

/**
 * Custom hook for processing subtitle overlays on images.
 * 
 * Handles dynamic overlay of dialogue and/or SFX on a clean base image
 * based on the selected subtitle type.
 * 
 * @param params - Processing parameters
 * @returns Processed image URL and processing state
 */
export function useSubtitleImageProcessing({
    cleanImageUrl,
    dialogueConfig,
    sfxConfig,
    subtitleType,
}: UseSubtitleImageProcessingParams): UseSubtitleImageProcessingResult {
    const [processedImageUrl, setProcessedImageUrl] = useState<string | null>(null);
    const [isProcessing, setIsProcessing] = useState(false);

    useEffect(() => {
        // Only process if we need dynamic overlay (dialogue or sfx only)
        if (subtitleType !== "dialogue" && subtitleType !== "sfx") {
            setProcessedImageUrl(null);
            return;
        }

        // Need clean image as base
        if (!cleanImageUrl) {
            setProcessedImageUrl(null);
            return;
        }

        // Need at least one subtitle config
        if (subtitleType === "dialogue" && !dialogueConfig) {
            setProcessedImageUrl(null);
            return;
        }
        if (subtitleType === "sfx" && !sfxConfig) {
            setProcessedImageUrl(null);
            return;
        }

        // Process image
        setIsProcessing(true);

        // Determine which configs to pass based on subtitleType
        const dialogueToApply = subtitleType === "dialogue" ? dialogueConfig : undefined;
        const sfxToApply = subtitleType === "sfx" ? sfxConfig : undefined;

        applySubtitleOverlayClient(
            cleanImageUrl,
            dialogueToApply,
            sfxToApply,
            subtitleType
        )
            .then((dataUrl) => {
                setProcessedImageUrl(dataUrl);
            })
            .catch((error) => {
                console.error("Failed to process subtitle overlay:", error);
                setProcessedImageUrl(null);
            })
            .finally(() => {
                setIsProcessing(false);
            });
    }, [subtitleType, cleanImageUrl, dialogueConfig, sfxConfig]);

    return { processedImageUrl, isProcessing };
}
