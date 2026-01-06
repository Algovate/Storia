import { useState, useCallback, useRef, useEffect } from "react";
import type { Character, Scene } from "@/types/episode";

export interface ParseResult {
    message?: string;
    characters?: Character[];
    story?: {
        scenes?: Scene[];
    };
}

interface UseParseResultSyncOptions {
    characters: {
        characters: Character[];
        setCharacters: (characters: Character[]) => void;
    };
    scenes: {
        scenes: Scene[];
        setScenes: (scenes: Scene[] | ((prev: Scene[]) => Scene[])) => void;
        setOriginalScenes: (scenes: Scene[]) => void;
    };
}

/**
 * Hook to synchronize parse results with characters and scenes state
 */
export function useParseResultSync({ characters, scenes }: UseParseResultSyncOptions) {
    const [parseResult, setParseResult] = useState<ParseResult | null>(null);
    const charactersRef = useRef(characters);
    const scenesRef = useRef(scenes);

    // Update refs when they change (but don't trigger re-sync)
    useEffect(() => {
        charactersRef.current = characters;
    }, [characters]);

    useEffect(() => {
        scenesRef.current = scenes;
    }, [scenes]);

    const syncParseResult = useCallback((data: ParseResult) => {
        setParseResult(data);
        if (data.characters) {
            charactersRef.current.setCharacters(data.characters);
        }
        if (data.story?.scenes) {
            scenesRef.current.setScenes(data.story.scenes);
            scenesRef.current.setOriginalScenes(JSON.parse(JSON.stringify(data.story.scenes)));
        }
    }, []);

    // Derive hasParsed from current state
    const hasParsed = parseResult !== null || 
        (characters.characters.length > 0 || scenes.scenes.length > 0);

    return {
        parseResult,
        setParseResult: syncParseResult,
        hasParsed,
    };
}
