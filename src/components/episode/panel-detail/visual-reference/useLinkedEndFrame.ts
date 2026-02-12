import { useState, useEffect } from "react";
import type { Panel } from "@/types/episode";

export function useLinkedEndFrame(
    panel: Panel,
    episodeId: string,
    endFrameUrl: string | null,
    supportsEndFrame: boolean
) {
    const [linkedEndFrame, setLinkedEndFrame] = useState<{ imageUrl: string | null; isGrid: boolean } | null>(null);

    useEffect(() => {
        const fetchLinkedFrame = async () => {
            if (panel.autoLinkEndFrame !== true || endFrameUrl || !supportsEndFrame) {
                setLinkedEndFrame(null);
                return;
            }

            try {
                const res = await fetch(`/api/episodes/${episodeId}/panels/${panel.id}/next`);
                if (res.ok) {
                    const data = await res.json();
                    if (data.nextPanel) {
                        const url = data.nextPanel.shotTimelineGridImageUrl || data.nextPanel.imageUrl;
                        const isGrid = !!data.nextPanel.shotTimelineGridImageUrl;
                        if (url) {
                            setLinkedEndFrame({ imageUrl: url, isGrid });
                        } else {
                            setLinkedEndFrame(null);
                        }
                    } else {
                        setLinkedEndFrame(null);
                    }
                }
            } catch (e) {
                console.error("Failed to fetch linked end frame", e);
            }
        };

        fetchLinkedFrame();
    }, [panel.autoLinkEndFrame, panel.id, episodeId, endFrameUrl, supportsEndFrame]);

    return linkedEndFrame;
}
