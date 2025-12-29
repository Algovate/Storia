/**
 * Hook to handle click outside events
 */

import { useEffect, RefObject } from "react";

export function useClickOutside(
    refs: RefObject<HTMLElement | null>[],
    handler: () => void
) {
    useEffect(() => {
        function handleClickOutside(event: MouseEvent) {
            const clickedOutside = refs.every(
                ref => ref.current && !ref.current.contains(event.target as Node)
            );
            
            if (clickedOutside) {
                handler();
            }
        }

        document.addEventListener("mousedown", handleClickOutside);
        return () => {
            document.removeEventListener("mousedown", handleClickOutside);
        };
    }, [refs, handler]);
}

