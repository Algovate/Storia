import { EyeOff } from "lucide-react";
import type { Panel } from "@/types/episode";

interface ScriptSummaryOverlayProps {
    panel: Panel;
    onClose: () => void;
}

export function ScriptSummaryOverlay({ panel, onClose }: ScriptSummaryOverlayProps) {
    const scriptRows = [
        { label: "动作", value: panel?.action },
        { label: "对白", value: panel?.dialogue },
        { label: "旁白", value: panel?.narration },
        { label: "情绪", value: panel?.emotion },
        {
            label: "机位",
            value: [panel?.cameraType, panel?.cameraAngle].filter(Boolean).join(" / ") || null,
        },
    ].filter((row) => row.value && String(row.value).trim().length > 0);

    return (
        <div className="absolute top-2 right-3 z-20 max-w-[38%]">
            <div className="rounded-lg border border-white/15 bg-black/60 backdrop-blur px-3 py-2 text-white shadow-lg">
                <div className="flex items-center justify-between mb-1">
                    <div className="text-[10px] uppercase tracking-wider text-white/70">剧本摘要</div>
                    <button
                        type="button"
                        className="text-white/60 hover:text-white transition-colors"
                        onClick={onClose}
                        aria-label="隐藏剧本摘要"
                        title="隐藏剧本摘要"
                    >
                        <EyeOff className="h-3.5 w-3.5" />
                    </button>
                </div>
                {scriptRows.length > 0 ? (
                    <div className="space-y-1 text-[11px] leading-snug">
                        {scriptRows.map((row) => (
                            <div key={row.label} className="flex items-start gap-2">
                                <span className="text-white/60 shrink-0 w-8">{row.label}</span>
                                <span className="text-white/90">{row.value}</span>
                            </div>
                        ))}
                    </div>
                ) : (
                    <div className="text-[11px] text-white/60">暂无剧本内容</div>
                )}
            </div>
        </div>
    );
}
