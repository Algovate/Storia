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
        <div className="rounded-md border border-border/60 bg-muted/30 overflow-hidden">
            {/* Header */}
            <div
                className="flex items-center justify-between rounded-md border border-border/60 bg-muted/30 px-2.5 py-1 cursor-pointer select-none"
                onClick={() => setIsExpanded(!isExpanded)}
            >
                <div className="flex items-center gap-1.5 text-[11px] font-semibold text-foreground/90 flex-1">
                    <div className="h-3 w-0.5 rounded-full bg-green-500" />
                    {isExpanded ? <ChevronDown className="h-3.5 w-3.5 text-muted-foreground" /> : <ChevronRight className="h-3.5 w-3.5 text-muted-foreground" />}
                    <span className="text-xs font-semibold text-foreground/90">视频效果</span>
                </div>
            </div>

            {/* Content */}
            {isExpanded && (
                <div className="space-y-2 p-2 rounded-md border border-border/60 bg-muted/10 animate-in fade-in slide-in-from-top-2 duration-200">
                    {/* Camera Motion */}
                    <div className="space-y-1">
                        <label className="text-[9px] font-medium text-muted-foreground/80 uppercase tracking-wide">
                            镜头运动
                        </label>
                        <div className="grid grid-cols-6 gap-1">
                            {CAMERA_MOTIONS.map((motion) => (
                                <button
                                    key={motion.value}
                                    onClick={() => onVideoConfigChange?.("cameraMotion", motion.value)}
                                    className={cn(
                                        "flex flex-col items-center justify-center py-0.5 px-0.5 rounded border transition-all gap-0.5 h-[32px]",
                                        videoConfig?.cameraMotion === motion.value
                                            ? "bg-primary/5 border-primary/60 text-primary"
                                            : "bg-background border-border/50 hover:bg-muted/50 text-muted-foreground hover:text-foreground hover:border-border/70"
                                    )}
                                >
                                    <span className="text-[10px] opacity-80">{motion.icon}</span>
                                    <span className="text-[8px] font-medium leading-tight">{motion.label}</span>
                                </button>
                            ))}
                        </div>
                    </div>

                    <div className="h-px bg-border/60 w-full my-1.5" />

                    {/* Transition */}
                    <div className="space-y-1">
                        <label className="text-[9px] font-medium text-muted-foreground/80 uppercase tracking-wide">
                            转场效果
                        </label>
                        <div className="grid grid-cols-4 gap-1">
                            {TRANSITIONS.map((trans) => (
                                <button
                                    key={trans.value}
                                    onClick={() => onVideoConfigChange?.("transitionType", trans.value)}
                                    className={cn(
                                        "py-0.5 px-1 rounded border text-[9px] font-medium transition-all text-center h-[24px] flex items-center justify-center min-w-0",
                                        videoConfig?.transitionType === trans.value
                                            ? "bg-primary/5 border-primary/60 text-primary font-semibold"
                                            : "bg-background border-border/50 hover:bg-muted/50 text-muted-foreground hover:text-foreground hover:border-border/70"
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
