import { useEffect, useRef } from "react";

/**
 * Syncs state from `initial` when it meaningfully changes (per `equal`).
 * Used by useCharacters / useScenes to reflect refetched episode data
 * (e.g. after 母图 generation) without overwriting in-progress edits.
 *
 * @param initial - Source array (e.g. episode.characters, episode.story.scenes)
 * @param equal - Equality fn; when false, we update state from initial
 * @param setState - Called with initial when !equal(prev, initial)
 * @param options.skip - When true, skip syncing (e.g. while editing)
 */
export function useSyncFromInitial<T>(
    initial: T[],
    equal: (a: T[], b: T[]) => boolean,
    setState: (value: T[]) => void,
    options?: { skip?: boolean }
): void {
    const prevRef = useRef<T[]>(initial);

    useEffect(() => {
        if (options?.skip || !initial) return;
        if (!equal(prevRef.current, initial)) {
            prevRef.current = initial;
            setState(initial);
        }
    }, [initial, options?.skip, equal, setState]);
}
