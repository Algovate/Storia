import { useEffect, useState } from "react";

interface UsePanelsPlaybackStateOptions {
    selectedPanelId?: string | null;
    selectedPanelIndex: number;
    onPreviewReset: () => void;
}

export function usePanelsPlaybackState({
    selectedPanelId,
    selectedPanelIndex,
    onPreviewReset,
}: UsePanelsPlaybackStateOptions) {
    const [isVideoPlaying, setIsVideoPlaying] = useState(false);

    useEffect(() => {
        setIsVideoPlaying(false);
    }, [selectedPanelIndex]);

    useEffect(() => {
        onPreviewReset();
    }, [selectedPanelId, onPreviewReset]);

    return {
        isVideoPlaying,
        setIsVideoPlaying,
    };
}
