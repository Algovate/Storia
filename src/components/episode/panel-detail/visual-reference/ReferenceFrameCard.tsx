/**
 * Reference Frame Card Component
 * 
 * Displays a single visual reference frame (start/end/grid) with its status,
 * upload/generation controls, and preview functionality.
 */

import type { ReactNode } from "react";
import type { ReferenceFrameData, FrameActionHandlers, FrameLoadingState } from "./types";
import { FRAME_COLORS } from "./constants";
import { FrameImage } from "./FrameImage";
import { FrameActionRow } from "./FrameActionRow";
import { FramePlaceholder } from "./FramePlaceholder";

interface ReferenceFrameCardProps {
    frame: ReferenceFrameData;
    handlers: FrameActionHandlers;
    loadingState: FrameLoadingState;
    generateControl?: ReactNode;
    showInlineHistory?: boolean;
    showOverlayHistory?: boolean;
}

export function ReferenceFrameCard({
    frame,
    handlers,
    loadingState,
    generateControl,
    showInlineHistory = true,
    showOverlayHistory = true,
}: ReferenceFrameCardProps) {
    const colors = FRAME_COLORS[frame.type];
    const hasImage = !!frame.imageUrl;
    const isDisabled = !frame.isSupported;

    return (
        <div className="flex flex-col">
            {hasImage ? (
                <>
                    <FrameImage
                        frame={frame}
                        handlers={handlers}
                        colors={colors}
                        isDisabled={isDisabled}
                        showHistoryButton={showOverlayHistory}
                    />
                    <FrameActionRow
                        frame={frame}
                        handlers={handlers}
                        loadingState={loadingState}
                        generateControl={generateControl}
                    />
                </>
            ) : (
                <FramePlaceholder
                    frame={frame}
                    handlers={handlers}
                    loadingState={loadingState}
                    generateControl={generateControl}
                    showInlineHistory={showInlineHistory}
                />
            )}
        </div>
    );
}
