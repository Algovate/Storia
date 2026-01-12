/**
 * BGM Preview Button Component
 * 
 * Button for previewing BGM with loading and playing states.
 */

import { Button } from "@/components/ui";
import { Loader2, Play, Square } from "lucide-react";

interface BGMPreviewButtonProps {
    segmentId: string;
    isPlaying: boolean;
    isLoading: boolean;
    hasGeneratedTrack: boolean;
    onPreview: () => void;
    tooltip: string;
}

export function BGMPreviewButton({
    segmentId,
    isPlaying,
    isLoading,
    hasGeneratedTrack,
    onPreview,
    tooltip,
}: BGMPreviewButtonProps) {
    return (
        <Button
            variant="ghost"
            size="icon"
            className={`h-5 w-5 ml-1 ${isPlaying ? 'text-primary bg-primary/10' : 'hover:text-primary hover:bg-primary/10'
                } ${!hasGeneratedTrack ? 'opacity-40 cursor-not-allowed' : ''}`}
            onClick={() => hasGeneratedTrack && onPreview()}
            disabled={isLoading || !hasGeneratedTrack}
            title={tooltip}
        >
            {isLoading ? (
                <Loader2 className="h-3 w-3 animate-spin" />
            ) : isPlaying ? (
                <Square className="h-3 w-3 fill-current" />
            ) : (
                <Play className="h-3 w-3 fill-current" />
            )}
        </Button>
    );
}
