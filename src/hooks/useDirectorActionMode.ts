
import { useState } from "react";
import { useToast } from "@/components/ui";

interface Panel {
    id: string;
    order: number;
    sceneId?: string | null;
}

interface UseDirectorActionModeProps {
    episodeId: string;
    panels?: Panel[];
    refreshEpisode: () => Promise<any>;
}

export function useDirectorActionMode({
    episodeId,
    panels,
    refreshEpisode,
}: UseDirectorActionModeProps) {
    const [isDirectorDialogOpen, setIsDirectorDialogOpen] = useState(false);
    const toast = useToast();

    const handleInsertPanel = async (action: string, insertAfterId?: string) => {
        try {
            let newOrder = 0;
            let sceneId: string | undefined = undefined;

            if (insertAfterId && panels) {
                const prevPanel = panels.find((p) => p.id === insertAfterId);
                if (prevPanel) {
                    newOrder = prevPanel.order + 1;
                    sceneId = prevPanel.sceneId ?? undefined;
                } else {
                    const maxOrder = Math.max(...panels.map((p) => p.order), -1);
                    newOrder = maxOrder + 1;
                }
            } else if (panels?.length) {
                newOrder = 0;
                sceneId = panels[0].sceneId ?? undefined;
            }

            const res = await fetch(`/api/episodes/${episodeId}/panels`, {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({
                    action: action,
                    order: newOrder,
                    sceneId: sceneId,
                }),
            });

            if (!res.ok) {
                throw new Error("Failed to create panel");
            }

            const data = await res.json();
            toast.success(`已插入新分镜 #${data.order}`);
            refreshEpisode();
        } catch (e) {
            console.error(e);
            toast.error("添加失败");
        }
    };

    return {
        isDirectorDialogOpen,
        setIsDirectorDialogOpen,
        handleInsertPanel,
    };
}
