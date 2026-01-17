/**
 * Server-only story template building functions
 * 
 * This file contains server-only functions that use Node.js modules.
 * DO NOT import this in client-side code.
 */

import { getTemplate, buildPrompt } from "@/lib/ai/story/templateUtils";
import { getGenreById, getLengthById, type TemplateConstraints } from "./templates";

/**
 * Build enhanced prompt based on genre, length, and template constraints
 * 
 * NOTE: This function is async because it dynamically imports server-only utilities
 * to prevent client-side code from importing Node.js modules.
 */
export async function buildEnhancedPrompt(
    basePrompt: string,
    options?: {
        genre?: string;
        length?: string;
        representationType?: string;
        templateConstraints?: TemplateConstraints;
    }
): Promise<{ systemPrompt: string; wordRange: [number, number] }> {
    const genre = options?.genre ? getGenreById(options.genre) : undefined;
    const length = options?.length ? getLengthById(options.length) : getLengthById("standard");
    const wordRange = length?.wordRange || [800, 1500];

    let styleGuide = "";
    if (genre) {
        styleGuide = `
故事类型：${genre.label}
风格要求：${genre.promptHint}
视觉风格参考：${genre.visualStyle}`;
    }

    let representationGuide = "";
    if (options?.representationType) {
        const guides: Record<string, string> = {
            comic: "漫画风格叙事：注重分格构图，强调表情和动作的夸张性",
            realistic: "写实风格叙事：注重细节真实感，人物动作自然",
            anime: "动画风格叙事：注重dynamic poses和emotion表现",
            illustration: "插画风格叙事：注重氛围和色彩表现",
        };
        representationGuide = guides[options.representationType] || "";
    }

    // Build template constraints section
    let templateSection = "";
    const tc = options?.templateConstraints;
    if (tc) {
        const parts: string[] = [];

        if (tc.requiredCharacters) {
            try {
                const chars = JSON.parse(tc.requiredCharacters);
                if (Array.isArray(chars) && chars.length > 0) {
                    parts.push(`**必须出现的角色**：${chars.join("、")}`);
                }
            } catch { /* ignore */ }
        }

        if (tc.forbiddenElements) {
            try {
                const forbidden = JSON.parse(tc.forbiddenElements);
                if (Array.isArray(forbidden) && forbidden.length > 0) {
                    parts.push(`**禁止出现的元素**：${forbidden.join("、")}`);
                }
            } catch { /* ignore */ }
        }

        if (tc.structure) {
            try {
                const structure = JSON.parse(tc.structure);
                if (typeof structure === "object" && structure.description) {
                    parts.push(`**故事结构**：${structure.description}`);
                } else if (typeof structure === "string") {
                    parts.push(`**故事结构**：${structure}`);
                }
            } catch {
                if (typeof tc.structure === "string") {
                    parts.push(`**故事结构**：${tc.structure}`);
                }
            }
        }

        if (tc.toneGuidance) {
            parts.push(`**基调要求**：${tc.toneGuidance}`);
        }

        if (parts.length > 0) {
            templateSection = `\n\n【系列模板约束】\n${parts.join("\n")}`;
        }
    }

    const template = await getTemplate('generateStory');
    
    // Build representation guide section
    const representationGuideSection = representationGuide ? `\n表现形式：${representationGuide}` : "";
    
    const systemPrompt = buildPrompt(template, {
        basePrompt: basePrompt,
        styleGuide: styleGuide || '',
        representationGuide: representationGuideSection || '',
        templateSection: templateSection || '',
        minWords: wordRange[0].toString(),
        maxWords: wordRange[1].toString()
    });

    return { systemPrompt, wordRange };
}
