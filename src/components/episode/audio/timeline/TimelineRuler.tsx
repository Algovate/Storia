
import { PIXELS_PER_SECOND } from "./constants";

interface TimelineRulerProps {
    duration: number;
}

export function TimelineRuler({ duration }: TimelineRulerProps) {
    return (
        <div className="h-6 border-b border-slate-800 flex items-end text-[10px] text-slate-500 select-none sticky top-0 bg-slate-950/90 z-20">
            {Array.from({ length: Math.ceil(duration) + 2 }).map((_, i) => (
                <div
                    key={i}
                    className="absolute bottom-0 border-l border-slate-800 pl-1 h-3 pointer-events-none"
                    style={{ left: i * PIXELS_PER_SECOND }}
                >
                    {i}s
                </div>
            ))}
        </div>
    );
}
