
import { useState } from "react";
import { ChevronDown, ChevronRight, Video } from "lucide-react";
import { cn } from "@/lib/infra/utils";
import { CAMERA_MOTIONS } from "./CameraMotionPicker";
import { TRANSITIONS } from "./TransitionPicker";

interface VideoConfig {
    cameraMotion: string;
    transitionType: string;
    // other props...
}

interface VideoEffectsSectionProps {
    videoConfig?: VideoConfig;
    onVideoConfigChange?: (field: string, value: string | number | boolean) => void;
}

export function VideoEffectsSection({ videoConfig, onVideoConfigChange }: VideoEffectsSectionProps) {
    const [isExpanded, setIsExpanded] = useState(true);

    return (
        <div className="rounded-xl border bg-card text-card-foreground shadow-sm overflow-hidden transition-all duration-200 hover:shadow-md">
            {/* Header */}
            <div
                className="flex items-center gap-3 px-4 py-3 cursor-pointer select-none hover:bg-muted/50 transition-colors"
                onClick={() => setIsExpanded(!isExpanded)}
            >
                <div className="h-4 w-1 rounded-full bg-green-500" />
                <div className="flex items-center gap-2 flex-1">
                    {isExpanded ? (
                        <ChevronDown className="h-4 w-4 text-muted-foreground/70" />
                    ) : (
                        <ChevronRight className="h-4 w-4 text-muted-foreground/70" />
                    )}
                    <span className="text-sm font-semibold text-foreground/90">视频效果</span>
                </div>
            </div>

            {/* Content */}
            {isExpanded && (
                <div className="p-4 pt-0 animate-in slide-in-from-top-2 duration-300 space-y-4">
                    {/* Camera Motion */}
                    <div className="space-y-2">
                        <label className="text-[10px] font-medium text-muted-foreground uppercase tracking-wider flex items-center gap-1.5">
                            镜头运动
                        </label>
                        <div className="grid grid-cols-3 gap-2">
                            {CAMERA_MOTIONS.map((motion) => (
                                <button
                                    key={motion.value}
                                    onClick={() => onVideoConfigChange?.("cameraMotion", motion.value)}
                                    className={cn(
                                        "flex flex-col items-center justify-center py-2 px-1 rounded-md border transition-all gap-1 h-[52px]",
                                        videoConfig?.cameraMotion === motion.value
                                            ? "bg-primary/5 border-primary text-primary shadow-sm ring-1 ring-primary/20"
                                            : "bg-background border-border/50 hover:bg-muted text-muted-foreground hover:text-foreground hover:border-border"
                                    )}
                                >
                                    <span className="text-sm opacity-80">{motion.icon}</span>
                                    <span className="text-[10px] font-medium">{motion.label}</span>
                                </button>
                            ))}
                        </div>
                    </div>

                    <div className="h-px bg-border/40 w-full" />

                    {/* Transition */}
                    <div className="space-y-2">
                        <label className="text-[10px] font-medium text-muted-foreground uppercase tracking-wider flex items-center gap-1.5">
                            转场效果
                        </label>
                        <div className="grid grid-cols-4 gap-2">
                            {TRANSITIONS.map((trans) => (
                                <button
                                    key={trans.value}
                                    onClick={() => onVideoConfigChange?.("transitionType", trans.value)}
                                    className={cn(
                                        "py-2 rounded-md text-[11px] font-medium transition-all border text-center h-[36px] flex items-center justify-center",
                                        videoConfig?.transitionType === trans.value
                                            ? "bg-primary/5 border-primary text-primary shadow-sm ring-1 ring-primary/20"
                                            : "bg-background border-border/50 hover:bg-muted text-muted-foreground hover:text-foreground hover:border-border"
                                    )}
                                >
                                    {trans.label}
                                </button>
                            ))}
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
}
