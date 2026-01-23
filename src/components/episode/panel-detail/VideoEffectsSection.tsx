import { useState } from "react";
import { ChevronDown, ChevronRight } from "lucide-react";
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
        <div className="rounded-lg border bg-card text-card-foreground shadow-sm overflow-hidden transition-all duration-200 hover:shadow-md">
            {/* Header */}
            <div
                className="flex items-center gap-2 px-3 py-1.5 cursor-pointer select-none hover:bg-muted/50 transition-colors"
                onClick={() => setIsExpanded(!isExpanded)}
            >
                <div className="h-3 w-0.5 rounded-full bg-green-500" />
                <div className="flex items-center gap-1.5 flex-1">
                    {isExpanded ? (
                        <ChevronDown className="h-3.5 w-3.5 text-muted-foreground/70" />
                    ) : (
                        <ChevronRight className="h-3.5 w-3.5 text-muted-foreground/70" />
                    )}
                    <span className="text-xs font-semibold text-foreground/90">视频效果</span>
                </div>
            </div>

            {/* Content */}
            {isExpanded && (
                <div className="px-3 pb-3 pt-1 animate-in slide-in-from-top-2 duration-300 space-y-2.5">
                    {/* Camera Motion */}
                    <div className="space-y-1.5">
                        <label className="text-[9px] font-medium text-muted-foreground uppercase tracking-wider flex items-center gap-1">
                            镜头运动
                        </label>
                        <div className="grid grid-cols-3 gap-1.5">
                            {CAMERA_MOTIONS.map((motion) => (
                                <button
                                    key={motion.value}
                                    onClick={() => onVideoConfigChange?.("cameraMotion", motion.value)}
                                    className={cn(
                                        "flex flex-col items-center justify-center py-1 px-0.5 rounded border transition-all gap-0.5 h-[40px]",
                                        videoConfig?.cameraMotion === motion.value
                                            ? "bg-primary/5 border-primary text-primary shadow-sm ring-1 ring-primary/20"
                                            : "bg-background border-border/50 hover:bg-muted text-muted-foreground hover:text-foreground hover:border-border"
                                    )}
                                >
                                    <span className="text-xs opacity-80">{motion.icon}</span>
                                    <span className="text-[9px] font-medium leading-tight">{motion.label}</span>
                                </button>
                            ))}
                        </div>
                    </div>

                    <div className="h-px bg-border/40 w-full" />

                    {/* Transition */}
                    <div className="space-y-1.5">
                        <label className="text-[9px] font-medium text-muted-foreground uppercase tracking-wider flex items-center gap-1">
                            转场效果
                        </label>
                        <div className="grid grid-cols-4 gap-1.5">
                            {TRANSITIONS.map((trans) => (
                                <button
                                    key={trans.value}
                                    onClick={() => onVideoConfigChange?.("transitionType", trans.value)}
                                    className={cn(
                                        "py-1 rounded border text-[10px] font-medium transition-all text-center h-[28px] flex items-center justify-center",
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
