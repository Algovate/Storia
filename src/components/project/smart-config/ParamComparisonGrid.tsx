import { cn } from "@/lib/utils";
import { Clock, Camera, Zap, Music, ArrowRight } from "lucide-react";

interface ParamChange {
    label: string;
    icon: React.ReactNode;
    oldValue?: string | number | null;
    newValue: string | number;
    hasChange: boolean;
    colorClass?: string;
    delta?: string | null;
}

interface ParamComparisonGridProps {
    duration: { old: number; new: number };
    cameraMotion: { old: string; new: string };
    transitionType: { old: string; new: string };
    bgmMood: { old: string | null; new: string };
    cameraAngle?: { old: string | null; new: string | null };
    rhythmTag?: { old: string | null; new: string | null };
    compact?: boolean;
}

const CAMERA_MOTION_LABELS: Record<string, string> = {
    zoom_in: "推进", zoom_out: "拉远", pan_left: "左移",
    pan_right: "右移", shake: "震动", static: "静止",
};

const TRANSITION_LABELS: Record<string, string> = {
    cut: "直切", fade: "淡入", dissolve: "溶解", wipe: "划变",
};

const BGM_MOOD_LABELS: Record<string, string> = {
    tense: "紧张", sad: "悲伤", epic: "史诗", calm: "平静", mysterious: "神秘",
};

export function ParamComparisonGrid({
    duration,
    cameraMotion,
    transitionType,
    bgmMood,
    compact = false,
}: ParamComparisonGridProps) {
    const durationDelta = duration.new - duration.old;
    const durationDeltaLabel = Math.abs(durationDelta) > 0.5
        ? `${durationDelta > 0 ? "+" : "-"}${Math.abs(durationDelta).toFixed(1)}s`
        : null;
    const params: ParamChange[] = [
        {
            label: "时长",
            icon: <Clock className="h-3 w-3" />,
            oldValue: Math.abs(duration.old - duration.new) > 0.5 ? `${duration.old}s` : null,
            newValue: `${duration.new}s`,
            hasChange: Math.abs(duration.old - duration.new) > 0.5,
            colorClass: "text-orange-600 dark:text-orange-400 bg-orange-500/10",
            delta: durationDeltaLabel,
        },
        {
            label: "镜头",
            icon: <Camera className="h-3 w-3" />,
            oldValue: cameraMotion.old !== cameraMotion.new ? (CAMERA_MOTION_LABELS[cameraMotion.old] || cameraMotion.old) : null,
            newValue: CAMERA_MOTION_LABELS[cameraMotion.new] || cameraMotion.new,
            hasChange: cameraMotion.old !== cameraMotion.new,
            colorClass: "text-blue-600 dark:text-blue-400 bg-blue-500/10",
        },
        {
            label: "转场",
            icon: <Zap className="h-3 w-3" />,
            oldValue: transitionType.old !== transitionType.new ? (TRANSITION_LABELS[transitionType.old] || transitionType.old) : null,
            newValue: TRANSITION_LABELS[transitionType.new] || transitionType.new,
            hasChange: transitionType.old !== transitionType.new,
            colorClass: "text-green-600 dark:text-green-400 bg-green-500/10",
        },
        {
            label: "BGM",
            icon: <Music className="h-3 w-3" />,
            oldValue: bgmMood.old && bgmMood.old !== bgmMood.new ? (BGM_MOOD_LABELS[bgmMood.old] || bgmMood.old) : null,
            newValue: BGM_MOOD_LABELS[bgmMood.new] || bgmMood.new || "平静",
            hasChange: bgmMood.old !== null && bgmMood.old !== bgmMood.new,
            colorClass: "text-pink-600 dark:text-pink-400 bg-pink-500/10",
        },
    ];

    if (compact) {
        // Compact single-line view for unchanged panels
        return (
            <div className="flex items-center gap-3 text-xs text-muted-foreground">
                {params.map((p, i) => (
                    <span key={i} className="flex items-center gap-1">
                        {p.icon}
                        <span>{p.newValue}</span>
                    </span>
                ))}
            </div>
        );
    }

    return (
        <div className="grid grid-cols-2 md:grid-cols-4 gap-2">
            {params.map((param, index) => (
                <div
                    key={index}
                    className={cn(
                        "px-2 py-1.5 rounded-md border transition-all",
                        param.hasChange
                            ? `${param.colorClass} border-current/20`
                            : "bg-muted/30 border-transparent text-muted-foreground"
                    )}
                >
                    <div className="flex items-center gap-1 mb-0.5">
                        {param.icon}
                        <span className="text-[10px] font-medium opacity-70">{param.label}</span>
                    </div>
                    <div className="flex items-center gap-1 text-xs font-semibold">
                        {param.hasChange && param.oldValue && (
                            <>
                                <span className="text-muted-foreground line-through text-[10px]">
                                    {param.oldValue}
                                </span>
                                <ArrowRight className="h-2.5 w-2.5 text-muted-foreground" />
                            </>
                        )}
                        <span>{param.newValue}</span>
                    </div>
                    {param.delta && (
                        <div className="mt-0.5 text-[10px] text-muted-foreground">
                            净变化 {param.delta}
                        </div>
                    )}
                </div>
            ))}
        </div>
    );
}
