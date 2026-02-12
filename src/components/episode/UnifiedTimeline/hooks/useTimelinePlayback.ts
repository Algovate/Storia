import { useState, useRef, useEffect } from "react";
import type { Panel } from "@/types/episode";

export function useTimelinePlayback(panels: Panel[]) {
    const handlePlayPreview = (segment: any, e: React.MouseEvent) => {
        // No-op or handle speech preview if needed
    };

    return {
        handlePlayPreview
    };
}
