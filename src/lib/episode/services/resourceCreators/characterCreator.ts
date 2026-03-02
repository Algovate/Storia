/**
 * Character Creation Module
 * 
 * Handles creation and updating of characters during story parsing.
 */

import { Prisma, Character, SeriesCharacter } from "@prisma/client";
import { ParsedCharacter } from "@/lib/types/story";
import { matchToSeries, findBestMatch } from "../utils/seriesMatcher";
import { syncCharacterFormsFromSeries } from "@/lib/episode/character-sync";
import { SerializedCharacterImages } from "@/types/character-sync";
import type { SaveProgress } from "../storyService";
import { logger } from "@/lib/infra/logger";

interface CharacterDataForForms {
    appearance: string;
    clothing: string;
    colors: string;
}

interface DesiredFormSpec {
    name: string;
    description: string;
    appearance: string;
    clothing: string;
    colors: string;
    personality: string | null;
    order: number;
}

const PHASE_SPLIT_HINTS = ["后期", "末期", "后来", "后段", "最终", "黑化", "觉醒", "变身"];

function cleanPhaseText(input: string): string {
    return input.replace(/^[，。；、\s]+|[，。；、\s]+$/g, "").trim();
}

function splitByPhaseHints(input: string): { early: string; late: string } | null {
    const text = input?.trim();
    if (!text) return null;

    let splitIndex = -1;
    let splitToken = "";
    for (const hint of PHASE_SPLIT_HINTS) {
        const idx = text.indexOf(hint);
        if (idx >= 0 && (splitIndex < 0 || idx < splitIndex)) {
            splitIndex = idx;
            splitToken = hint;
        }
    }

    if (splitIndex <= 0) return null;

    const early = cleanPhaseText(text.slice(0, splitIndex));
    const lateRaw = text.slice(splitIndex + splitToken.length);
    const late = cleanPhaseText(lateRaw);

    if (!early || !late) return null;
    return { early, late };
}

function deriveDualPhaseForms(
    char: ParsedCharacter,
    data: CharacterDataForForms
): DesiredFormSpec[] {
    const specifiedForms = (char.seriesCharacterForms || []).filter(Boolean);
    const hasExplicitDualForms = specifiedForms.length >= 2;

    const appearanceSplit = splitByPhaseHints(data.appearance);
    const clothingSplit = splitByPhaseHints(data.clothing);
    const colorsSplit = splitByPhaseHints(data.colors);
    const personalitySplit = splitByPhaseHints(char.personality || "");

    const hasPhaseSplit = !!appearanceSplit || !!clothingSplit || !!colorsSplit;

    if (!hasExplicitDualForms && !hasPhaseSplit) {
        return [];
    }

    const earlyName = specifiedForms[0] || "前期形态";
    const lateName = specifiedForms[1] || "后期形态";

    return [
        {
            name: earlyName,
            description: "剧情前期形态",
            appearance: appearanceSplit?.early || data.appearance,
            clothing: clothingSplit?.early || data.clothing,
            colors: colorsSplit?.early || data.colors,
            personality: personalitySplit?.early || char.personality || null,
            order: 0,
        },
        {
            name: lateName,
            description: "剧情后期形态",
            appearance: appearanceSplit?.late || data.appearance,
            clothing: clothingSplit?.late || data.clothing,
            colors: colorsSplit?.late || data.colors,
            personality: personalitySplit?.late || char.personality || null,
            order: 1,
        },
    ];
}

async function upsertPhaseForms(
    tx: Prisma.TransactionClient,
    characterId: string,
    forms: DesiredFormSpec[]
): Promise<void> {
    if (forms.length === 0) return;

    const existingForms = await tx.characterForm.findMany({
        where: { characterId },
        orderBy: [{ order: "asc" }, { createdAt: "asc" }],
    });

    const savedFormIds: string[] = [];

    for (const formSpec of forms) {
        const matched = existingForms.find((f) => f.name === formSpec.name);

        if (matched) {
            const updated = await tx.characterForm.update({
                where: { id: matched.id },
                data: {
                    description: formSpec.description,
                    appearance: formSpec.appearance,
                    clothing: formSpec.clothing,
                    colors: formSpec.colors,
                    personality: formSpec.personality,
                    order: formSpec.order,
                },
            });
            savedFormIds.push(updated.id);
        } else {
            const created = await tx.characterForm.create({
                data: {
                    characterId,
                    name: formSpec.name,
                    description: formSpec.description,
                    appearance: formSpec.appearance,
                    clothing: formSpec.clothing,
                    colors: formSpec.colors,
                    personality: formSpec.personality,
                    order: formSpec.order,
                },
            });
            savedFormIds.push(created.id);
        }
    }

    if (savedFormIds.length > 0) {
        await tx.character.update({
            where: { id: characterId },
            data: { defaultFormId: savedFormIds[0] },
        });
    }
}

async function alignDefaultFormFromSeriesSelection(
    tx: Prisma.TransactionClient,
    characterId: string,
    char: ParsedCharacter
): Promise<void> {
    const preferredFormName =
        (char.seriesCharacterForms && char.seriesCharacterForms.length > 0 ? char.seriesCharacterForms[0] : null)
        || char.seriesCharacterForm
        || null;

    if (!preferredFormName) return;

    const matchedForm = await tx.characterForm.findFirst({
        where: { characterId, name: preferredFormName },
        select: { id: true },
    });

    if (!matchedForm) return;

    await tx.character.update({
        where: { id: characterId },
        data: { defaultFormId: matchedForm.id },
    });
}

/**
 * Create or update characters for an episode
 */
export async function createCharacters(
    tx: Prisma.TransactionClient,
    episodeId: string,
    characters: ParsedCharacter[],
    seriesCharacterMap: Map<string, SeriesCharacter>,
    existingCharacters: Character[],
    onProgress?: (progress: SaveProgress) => void | Promise<void>
): Promise<Character[]> {
    const existingMap = new Map(existingCharacters.map((c) => [c.name, c]));
    const saved = await Promise.all(
        characters.map((char, index) =>
            upsertCharacter(tx, episodeId, char, index, seriesCharacterMap, existingMap, onProgress)
        )
    );

    const savedIds = new Set(saved.map(c => c.id));
    const idsToRemove = existingCharacters
        .filter((c) => !savedIds.has(c.id))
        .map((c) => c.id);

    if (idsToRemove.length > 0) {
        await tx.character.deleteMany({
            where: { id: { in: idsToRemove } },
        });
    }

    return saved;
}

/**
 * Upsert a single character, handling series binding and lazy cloning
 */
async function upsertCharacter(
    tx: Prisma.TransactionClient,
    episodeId: string,
    char: ParsedCharacter,
    index: number,
    seriesCharacterMap: Map<string, SeriesCharacter>,
    existingMap: Map<string, Character>,
    onProgress?: (progress: SaveProgress) => void | Promise<void>
): Promise<Character> {
    // Match Logic:
    // 1. Explicit AI Ref (seriesCharacterRef)
    // 2. Exact Name Match
    // 3. Fuzzy Name Match (Levenshtein distance)

    const { matched: seriesCharacter, method: matchMethod } = matchToSeries(
        char.name,
        char.seriesCharacterRef ?? undefined,
        seriesCharacterMap,
        findBestMatch
    );

    if (seriesCharacter) {
        logger.debug(`[StoryService] Bound "${char.name}" to series character "${seriesCharacter.name}" via ${matchMethod}`);

        // Report match to progress callback (internal callback only, no external calls)
        if (onProgress && matchMethod !== "none") {
            await onProgress({
                charactersMatched: [{
                    name: char.name,
                    seriesName: seriesCharacter.name,
                    method: matchMethod
                }]
            });
        }
    }

    const existing = existingMap.get(char.name);

    const colors =
        Array.isArray(char.colors)
            ? char.colors.join(", ")
            : (char.colors || existing?.colors || seriesCharacter?.colors || "");

    const data = {
        episodeId,
        name: char.name,
        description: char.description || existing?.description || seriesCharacter?.description || null,
        appearance: char.appearance || existing?.appearance || seriesCharacter?.appearance || "",
        clothing: char.clothing || existing?.clothing || seriesCharacter?.clothing || "",
        colors,
        isMain: index === 0,
        gender: char.gender || existing?.gender || seriesCharacter?.gender || null,
        ageRange: char.ageRange || existing?.ageRange || seriesCharacter?.ageRange || null,
        storyRole: char.storyRole || existing?.storyRole || seriesCharacter?.storyRole || null,
        personality: char.personality || existing?.personality || seriesCharacter?.personality || null,
        voiceConfig: existing?.voiceConfig || seriesCharacter?.voiceConfig || null,
        seriesCharacterId: seriesCharacter?.id || existing?.seriesCharacterId || null,
        // Track sync status if bound to series
        lastSyncedAt: seriesCharacter ? new Date() : (existing?.lastSyncedAt || null),
        lastSyncDirection: seriesCharacter ? "from-series" : (existing?.lastSyncDirection || null),
    };

    const desiredPhaseForms = deriveDualPhaseForms(char, {
        appearance: data.appearance,
        clothing: data.clothing,
        colors: data.colors,
    });

    if (existing) {
        const updated = await tx.character.update({
            where: { id: existing.id },
            data,
        });

        if (seriesCharacter) {
            await alignDefaultFormFromSeriesSelection(tx, updated.id, char);
        } else {
            await upsertPhaseForms(tx, updated.id, desiredPhaseForms);
        }

        // Report update to progress callback (internal callback only, no external calls)
        if (onProgress) {
            await onProgress({
                charactersUpdated: [{ name: char.name }]
            });
        }

        return updated;
    }

    // Lazy Clone: If we matched a Series Character, map its images correctly and SYNC FORMS
    let newChar;

    if (seriesCharacter) {
        // Create the character WITHOUT forms first
        newChar = await tx.character.create({
            data: {
                ...data,
                // forms: { create: formCreate } // SKIP manual form creation
            },
            // include: { forms: true } // We will fetch later
        });

        // Sync forms from series (this will create the default form and others)
        await syncCharacterFormsFromSeries(newChar.id, seriesCharacter, undefined, tx);
        await alignDefaultFormFromSeriesSelection(tx, newChar.id, char);

        // Re-fetch with forms
        newChar = await tx.character.findUnique({
            where: { id: newChar.id },
            include: { forms: true }
        }) as Character & { forms: any[] };

    } else {
        // Standard creation for non-series characters (manual definition)
        const images: SerializedCharacterImages = {};
        const formCreates = desiredPhaseForms.length > 0
            ? desiredPhaseForms.map((formSpec) => ({
                name: formSpec.name,
                description: formSpec.description,
                appearance: formSpec.appearance,
                clothing: formSpec.clothing,
                colors: formSpec.colors,
                personality: formSpec.personality,
                order: formSpec.order,
                faceSheetImageUrl: images.faceSheet || null,
                threeViewImageUrl: images.threeView || null,
            }))
            : [{
                name: "默认形态",
                description: "初始形态",
                appearance: data.appearance,
                clothing: data.clothing,
                colors: data.colors,
                personality: data.personality,
                order: 0,
                faceSheetImageUrl: images.faceSheet || null,
                threeViewImageUrl: images.threeView || null,
            }];

        newChar = await tx.character.create({
            data: {
                ...data,
                forms: { create: formCreates }
            },
            include: { forms: true }
        });

        // Set defaultFormId
        if (newChar.forms && newChar.forms.length > 0) {
            await tx.character.update({
                where: { id: newChar.id },
                data: { defaultFormId: newChar.forms[0].id }
            });
        }
    }

    // Report creation to progress callback (internal callback only, no external calls)
    if (onProgress) {
        await onProgress({
            charactersCreated: [{ name: char.name, isNew: true }]
        });
    }

    return newChar;
}
