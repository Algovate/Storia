import { Panel } from "@/types/episode";
import { Link2, GitBranch, ArrowRight } from "lucide-react";
import { isContinuationChain } from "@/lib/panels/chain";

interface TimelineConnectorProps {
    panel: Panel;
    nextPanel?: Panel;
}

export function TimelineConnector({ panel, nextPanel }: TimelineConnectorProps) {
    if (!nextPanel) return null;

    // Priority 1: Scene Break (Different Scene) - VISUAL SEPARATOR
    if (panel.sceneId !== nextPanel.sceneId) {
        return (
            <div className="flex items-center justify-center w-4 -ml-1 -mr-1 z-10" title="场景切换">
                <div className="w-[2px] h-5 bg-muted-foreground/40 rounded-full" />
            </div>
        );
    }

    // Priority 2: Extension (Explicit Continuity)
    if (nextPanel.previousPanelId === panel.id && isContinuationChain(nextPanel)) {
        return (
            <div className="flex items-center justify-center w-4 -ml-1 -mr-1 z-10 text-orange-400" title="延续分镜链">
                <GitBranch className="w-3.5 h-3.5 rotate-90" />
            </div>
        );
    }

    // Priority 3: Transition (Visual Transition)
    if (panel.transitionType && ['fade', 'dissolve', 'wipe'].includes(panel.transitionType)) {
        return (
            <div className="flex items-center justify-center w-4 -ml-1 -mr-1 z-10 text-indigo-400" title={`转场: ${panel.transitionType}`}>
                <Link2 className="w-3.5 h-3.5" />
            </div>
        );
    }

    // Priority 4: Same Scene (Natural Flow)
    return (
        <div className="flex items-center justify-center w-4 -ml-1 -mr-1 z-10 text-muted-foreground/20" title="同一场景">
            <ArrowRight className="w-3 h-3" />
        </div>
    );
}
