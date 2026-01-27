import type { Panel, Episode, Character, EpisodeLocation, EpisodeItem, Scene, SeriesCharacter, Series, SceneReferenceImage, CharacterForm } from "@prisma/client";
import { parseCharacterForms, selectCharacterReferenceImage, type CharacterWithForms } from "@/lib/characters/forms";

// Helper type for the deep episode include we need
export type EpisodeWithRelations = Episode & {
    series: Series | null;
    characters: (Character & {
        defaultForm: CharacterForm | null;
        seriesCharacter: SeriesCharacter | null;
        forms?: CharacterForm[];
    })[];
};

export type PanelWithRelations = Panel & {
    scene: (Scene & {
        referenceImage: SceneReferenceImage | null;
        episodeLocation: EpisodeLocation | null;
        items: EpisodeItem[];
    }) | null;
    items: EpisodeItem[];
};

/**
 * Collects all relevant reference images for a panel (Start Frame, Characters, Scene, Items).
 * Returns an array of image URLs/Data URIs.
 */
export function collectPanelReferenceImages(
    panel: PanelWithRelations,
    episode: EpisodeWithRelations
): string[] {
    const images: string[] = [];
    const seenUrls = new Set<string>();

    const addImage = (url?: string | null) => {
        if (url && !seenUrls.has(url)) {
            images.push(url);
            seenUrls.add(url);
        }
    };

    // 1. Start Frame (Panel Image) - Priority 1
    addImage(panel.imageUrl);

    // 2. Characters on Screen
    if (episode?.characters) {
        const textToAnalyze = ((panel.action || "") + " " + (panel.dialogue || "")).toLowerCase();

        // Start with text-detected characters
        const foundCharacters = episode.characters.filter(c =>
            textToAnalyze.includes(c.name.toLowerCase())
        );

        // Add explicitly assigned characters from charactersOnScreen (JSON or String)
        if (panel.charactersOnScreen) {
            let charNames: string[] = [];

            // 1. Try parsing as JSON array (e.g. legacy format or rich data)
            try {
                const parsed = JSON.parse(panel.charactersOnScreen);
                if (Array.isArray(parsed)) {
                    // Handle ["Name1", "Name2"] or [{name:"Name1"}, ...]
                    charNames = parsed.map(c => typeof c === 'string' ? c : c?.name).filter(Boolean);
                }
            } catch {
                // Ignore JSON error
            }

            // 2. If no names found yet, try comma/newline splitting (e.g. simple string format)
            if (charNames.length === 0 && panel.charactersOnScreen) {
                charNames = panel.charactersOnScreen.split(/[\n,]/).map(s => s.trim()).filter(Boolean);
            }

            for (const name of charNames) {
                // Match with episode character by NAME (case-insensitive)
                const fullChar = episode.characters.find(ec => ec.name.toLowerCase() === name.toLowerCase());

                if (fullChar) {
                    // Check if already found
                    const existingIdx = foundCharacters.findIndex(c => c.id === fullChar.id);
                    if (existingIdx !== -1) {
                        // Move to front (higher priority as explicitly assigned)
                        const [c] = foundCharacters.splice(existingIdx, 1);
                        foundCharacters.unshift(c);
                    } else {
                        foundCharacters.unshift(fullChar);
                    }
                }
            }
        }

        // Parse character forms mapping from panel constraints
        const characterForms = parseCharacterForms(panel.characterConstraints);

        // Handle manually constrained character (Legacy single constraint)
        const constraints = panel.characterConstraints ? (() => {
            try {
                return JSON.parse(panel.characterConstraints);
            } catch {
                return null;
            }
        })() : null;

        if (constraints?.characterReferenceId) {
            const charId = constraints.characterReferenceId;
            const constrainedChar = episode.characters.find(c => c.id === charId);
            if (constrainedChar) {
                // Move to front or add
                const existingIdx = foundCharacters.findIndex(c => c.id === constrainedChar.id);
                if (existingIdx !== -1) {
                    const [c] = foundCharacters.splice(existingIdx, 1);
                    foundCharacters.unshift(c);
                } else {
                    foundCharacters.unshift(constrainedChar);
                }
            }
        }

        // Dedup (by ID)
        const uniqueChars = Array.from(new Map(foundCharacters.map(c => [c.id, c])).values());

        for (const char of uniqueChars) {
            const formName = characterForms?.[char.name];
            const imageResult = selectCharacterReferenceImage(char as unknown as CharacterWithForms, formName);
            addImage(imageResult.imageUrl || char.seriesCharacter?.imageUrl);
        }
    }

    // 3. Scene/Location
    // Priority: referenceImage > episodeLocation
    if (panel.scene?.referenceImage?.imageUrl) {
        addImage(panel.scene.referenceImage.imageUrl);
    } else {
        addImage(panel.scene?.episodeLocation?.imageUrl);
    }

    // 4. Items (Scene)
    if (panel.scene?.items) {
        for (const item of panel.scene.items) {
            addImage(item.imageUrl);
        }
    }

    // 5. Items (Panel)
    if (panel.items) {
        for (const item of panel.items) {
            addImage(item.imageUrl);
        }
    }

    return images;
}
