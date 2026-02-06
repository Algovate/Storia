import { Orbit, ScrollText } from "lucide-react";
import { cn } from "@/lib/infra/utils";

/**
 * Props for EpisodeModeSelector component
 */
interface EpisodeModeProps {
    /** Current episode mode */
    mode: "standalone" | "series";
    /** Callback when mode changes */
    onModeChange: (mode: "standalone" | "series") => void;
}

/**
 * Episode mode selector component for choosing between series and standalone episodes
 * @param props - Component props
 * @returns Mode selector buttons
 */

export function EpisodeModeSelector({ mode, onModeChange }: EpisodeModeProps) {
    return (
        <div className="space-y-2">
            <label className="text-xs font-medium text-muted-foreground uppercase tracking-wider">模式</label>
            <div className="grid grid-cols-2 gap-2">
                <button
                    type="button"
                    onClick={() => onModeChange("series")}
                    className={cn(
                        "p-2 rounded-lg border text-left transition-colors text-xs",
                        mode === "series"
                            ? "border-primary/50 bg-primary/10"
                            : "border-border bg-card hover:bg-muted/50"
                    )}
                >
                    <Orbit className="h-3.5 w-3.5 mb-1 text-primary" />
                    <div className="font-medium">系列</div>
                </button>
                <button
                    type="button"
                    onClick={() => onModeChange("standalone")}
                    className={cn(
                        "p-2 rounded-lg border text-left transition-colors text-xs",
                        mode === "standalone"
                            ? "border-primary/50 bg-primary/10"
                            : "border-border bg-card hover:bg-muted/50"
                    )}
                >
                    <ScrollText className="h-3.5 w-3.5 mb-1 text-primary" />
                    <div className="font-medium">独立</div>
                </button>
            </div>
        </div>
    );
}
