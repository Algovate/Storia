import {
    buildContentArray
} from "../geminiConfig";
import { unifiedAI as genAI } from "./unifiedClient";
import { calculateColorSimilarity } from "../image/analysis";
import { getEffectiveModel } from "@/lib/config/server";

// ============================================================================
// Error Handling Utilities (Duplicated or Shared? Let's keep local if small)
// ============================================================================

interface ErrorInfo {
    code?: number;
    message: string;
    status?: number;
}

function extractErrorInfo(error: unknown): ErrorInfo {
    if (error instanceof Error) {
        return {
            message: error.message,
        };
    }

    const errorObj = error as { status?: number; code?: number; error?: { code?: number; message?: string }; message?: string };
    return {
        code: errorObj?.status || errorObj?.code || errorObj?.error?.code,
        status: errorObj?.status,
        message: errorObj?.message || errorObj?.error?.message || String(error),
    };
}

function isQuotaError(errorInfo: ErrorInfo): boolean {
    return errorInfo.code === 429 ||
        errorInfo.message?.includes("quota") ||
        errorInfo.message?.includes("RESOURCE_EXHAUSTED") || false;
}

// ============================================================================
// Similarity Result Type
// ============================================================================

export interface SimilarityResult {
    vision: number;
    color: number;
    combined: number;
    // Error information
    visionError?: {
        type: "quota_exceeded" | "api_error" | "invalid_response" | "unknown";
        message?: string;
    };
    colorError?: {
        type: "api_error" | "unknown";
        message?: string;
    };
}

// ============================================================================
// Image Analysis
// ============================================================================

export async function calculateImageSimilarity(
    image1Data: string,
    image2Data: string,
    episodeId?: string
): Promise<SimilarityResult> {
    const startTime = performance.now();
    const visionPrompt = `You are a character consistency checker for comic generation.Compare these two images and evaluate how similar the main character appears between them.
  
  Focus on these key aspects:
1. Facial features(eyes, nose, mouth, face shape)
2. Hair style and color
3. Clothing and outfit design
4. Overall body proportions and build
5. Character's distinctive visual traits
  
  Score guidelines:
- 0.9 - 1.0: Nearly identical character appearance
    - 0.75 - 0.89: Same character with minor variations(acceptable)
        - 0.60 - 0.74: Similar but noticeable differences(may need review)
            - 0.0 - 0.59: Different character or significant inconsistency(reject)
  
  Return ONLY a number between 0.0 and 1.0 representing the character similarity score.`;

    const parts = buildContentArray(visionPrompt, [
        { data: image1Data, mimeType: "image/png" },
        { data: image2Data, mimeType: "image/png" },
    ]);
    const contents = [{ parts }];

    // Use conservative fallback (below lowest threshold of 0.75) to avoid false positives
    // If vision calculation fails, we want to fail the check rather than approve incorrectly
    let visionScore = 0.5; // Conservative fallback below normal mode threshold (0.75)
    let visionCalculationFailed = false;
    let visionError: SimilarityResult["visionError"] | undefined = undefined;

    try {
        const response = await genAI.models.generateContent({
            model: getEffectiveModel("similarity_check", "image"),
            contents,
        });

        const score = parseFloat((response.text || "").trim());
        if (!isNaN(score)) {
            visionScore = Math.min(1.0, Math.max(0.0, score));
        } else {
            visionCalculationFailed = true;
            visionError = {
                type: "invalid_response",
                message: "Invalid score returned from API",
            };
            console.warn("Vision similarity calculation returned invalid score, using conservative fallback");
        }
    } catch (error: unknown) {
        visionCalculationFailed = true;
        const errorInfo = extractErrorInfo(error);

        if (isQuotaError(errorInfo)) {
            visionError = {
                type: "quota_exceeded",
                message: errorInfo.message,
            };
            console.error("Vision similarity calculation failed due to quota exceeded:", errorInfo.message);
        } else if (errorInfo.code || errorInfo.message) {
            visionError = {
                type: "api_error",
                message: errorInfo.message,
            };
            console.error("Vision similarity calculation failed with API error:", errorInfo.message);
        } else {
            visionError = {
                type: "unknown",
                message: errorInfo.message,
            };
            console.error("Vision similarity calculation failed with unknown error:", error);
        }
    }

    let colorScore = 0.5;
    let colorCalculationFailed = false;
    let colorError: SimilarityResult["colorError"] | undefined = undefined;

    try {
        colorScore = await calculateColorSimilarity(image1Data, image2Data);
    } catch (error: unknown) {
        colorCalculationFailed = true;
        const errorInfo = extractErrorInfo(error);
        colorError = {
            type: errorInfo.code ? "api_error" : "unknown",
            message: errorInfo.message,
        };
        console.error("Color similarity calculation failed:", errorInfo.message);
    }

    // Log warnings if calculations failed
    if (visionCalculationFailed || colorCalculationFailed) {
        console.warn(
            `Similarity calculation issues - Vision failed: ${visionCalculationFailed}, Color failed: ${colorCalculationFailed} `
        );
    }

    const combinedScore = visionScore * 0.7 + colorScore * 0.3;

    const result: SimilarityResult = {
        vision: visionScore,
        color: colorScore,
        combined: Math.min(1.0, Math.max(0.0, combinedScore)),
        ...(visionError && { visionError }),
        ...(colorError && { colorError }),
    };

    // Audit logging
    if (episodeId) {
        try {
            const { imageAudit } = await import("@/lib/audit/auditHelper");
            imageAudit.log(
                "image_similarity_check",
                episodeId,
                startTime,
                { prompt: "Image similarity comparison" },
                result,
                {
                    model: getEffectiveModel("similarity_check", "image"),
                    visionScore,
                    colorScore,
                    combinedScore: result.combined,
                    visionCalculationFailed,
                    colorCalculationFailed,
                    ...(visionError && { visionError: visionError.type }),
                    ...(colorError && { colorError: colorError.type })
                }
            );
        } catch (e) {
            console.warn("Failed to log vision analysis audit", e);
        }
    }

    return result;
}

export async function calculateImageSimilarityLegacy(
    image1Data: string,
    image2Data: string
): Promise<number> {
    const result = await calculateImageSimilarity(image1Data, image2Data);
    return result.combined;
}
