import type { Panel, Episode, Character, EpisodeLocation, EpisodeItem, Scene, SeriesCharacter, ReferenceImage, Series, SceneReferenceImage } from "@prisma/client";

// Helper type for the deep episode include we need
export type EpisodeWithRelations = Episode & {
    series: Series | null;
    characters: (Character & {
        referenceImages: ReferenceImage[];
        seriesCharacter: SeriesCharacter | null;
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

        const foundCharacters = episode.characters.filter(c =>
            textToAnalyze.includes(c.name.toLowerCase())
        );

        // Also include manually constrained character
        if (panel.characterConstraints) {
            try {
                const constraints = JSON.parse(panel.characterConstraints);
                const charId = constraints.characterReferenceId;
                if (charId) {
                    const constrainedChar = episode.characters.find(c => c.id === charId);
                    if (constrainedChar && !foundCharacters.find(c => c.id === constrainedChar.id)) {
                        foundCharacters.unshift(constrainedChar);
                    }
                }
            } catch { }
        }

        // Dedup
        const uniqueChars = Array.from(new Map(foundCharacters.map(c => [c.id, c])).values());

        for (const char of uniqueChars) {
            const bestImage = char.referenceImages?.find(img => img.isConfirmed && img.imageType === 'portrait')
                || char.referenceImages?.find(img => img.isConfirmed)
                || char.referenceImages?.[0];
            addImage(bestImage?.imageUrl || char.seriesCharacter?.imageUrl);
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
