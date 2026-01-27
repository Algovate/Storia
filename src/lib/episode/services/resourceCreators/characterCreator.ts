/**
 * Character Creation Module
 * 
 * Handles creation and updating of characters during story parsing.
 */

import { Prisma, Character, SeriesCharacter } from "@prisma/client";
import { ParsedCharacter } from "@/lib/types/story";
import { matchToSeries, findBestMatch } from "../utils/seriesMatcher";
import type { SaveProgress } from "../storyService";
import { logger } from "@/lib/infra/logger";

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
        char.seriesCharacterRef,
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
        profession: char.profession || existing?.profession || seriesCharacter?.profession || null,
        storyRole: char.storyRole || existing?.storyRole || seriesCharacter?.storyRole || null,
        personality: char.personality || existing?.personality || seriesCharacter?.personality || null,
        background: existing?.background || seriesCharacter?.background || null,
        voiceConfig: existing?.voiceConfig || seriesCharacter?.voiceConfig || null,
        seriesCharacterId: seriesCharacter?.id || existing?.seriesCharacterId || null,
    };

    if (existing) {
        const updated = await tx.character.update({
            where: { id: existing.id },
            data,
        });

        // Report update to progress callback (internal callback only, no external calls)
        if (onProgress) {
            await onProgress({
                charactersUpdated: [{ name: char.name }]
            });
        }

        return updated;
    }

    // Create with default form locally defined
    const formCreate = {
        name: "默认形态",
        description: "初始形态",
        appearance: data.appearance,
        clothing: data.clothing,
        colors: data.colors,
        order: 0,
        // Lazy Clone: If we matched a Series Character and they have an image, copy it.
        referenceImages: (seriesCharacter && (seriesCharacter.imageUrl || seriesCharacter.imageData)) ? {
            create: {
                imageUrl: seriesCharacter.imageUrl || "",
                thumbnailUrl: seriesCharacter.thumbnailUrl,
                // imageData: seriesCharacter.imageData, // Excluded from scheme? schema has imageData? yes.
                imageType: "sheet",
                isConfirmed: true,
            }
        } : undefined
    };

    const newChar = await tx.character.create({
        data: {
            ...data,
            forms: { create: formCreate }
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

    // Report creation to progress callback (internal callback only, no external calls)
    if (onProgress) {
        await onProgress({
            charactersCreated: [{ name: char.name, isNew: true }]
        });
    }

    return newChar;
}
