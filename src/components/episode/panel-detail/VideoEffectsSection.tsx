import { useState } from "react";
import { ChevronDown, ChevronRight } from "lucide-react";
import { cn } from "@/lib/infra/utils";
import { CAMERA_MOTIONS, TRANSITION_TYPES } from "@/lib/config/constants";
import { RHYTHM_TAGS } from "@/lib/config/rhythm";

interface VideoConfig {
    cameraMotion: string;
    transitionType: string;
    rhythmTag?: string;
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
                <div className="grid grid-cols-3 gap-2 p-2 rounded-md border border-border/60 bg-muted/10 animate-in fade-in slide-in-from-top-2 duration-200">
                    {/* Camera Motion */}
                    <div className="space-y-1">
                        <label className="text-[10px] font-medium text-muted-foreground/80 uppercase tracking-wide">
                            镜头运动
                        </label>
                        <select
                            value={videoConfig?.cameraMotion || ""}
                            onChange={(e) => onVideoConfigChange?.("cameraMotion", e.target.value)}
                            className="w-full h-7 rounded-sm border border-input/50 dark:border-input/60 bg-background dark:bg-background/80 text-foreground dark:text-foreground px-1.5 text-[10px] focus:ring-1 focus:ring-primary/20 hover:border-primary/40 dark:hover:border-primary/50 truncate"
                        >
                            <option value="">自动</option>
                            {CAMERA_MOTIONS.map((motion) => (
                                <option key={motion.value} value={motion.value}>
                                    {motion.icon} {motion.label}
                                </option>
                            ))}
                        </select>
                    </div>

                    {/* Transition */}
                    <div className="space-y-1">
                        <label className="text-[10px] font-medium text-muted-foreground/80 uppercase tracking-wide">
                            转场效果
                        </label>
                        <select
                            value={videoConfig?.transitionType || ""}
                            onChange={(e) => onVideoConfigChange?.("transitionType", e.target.value)}
                            className="w-full h-7 rounded-sm border border-input/50 dark:border-input/60 bg-background dark:bg-background/80 text-foreground dark:text-foreground px-1.5 text-[10px] focus:ring-1 focus:ring-primary/20 hover:border-primary/40 dark:hover:border-primary/50 truncate"
                        >
                            <option value="">默认 (直切)</option>
                            {TRANSITION_TYPES.map((trans) => (
                                <option key={trans.value} value={trans.value}>
                                    {trans.label}
                                </option>
                            ))}
                        </select>
                    </div>

                    {/* Rhythm Tag */}
                    <div className="space-y-1">
                        <label className="text-[10px] font-medium text-muted-foreground/80 uppercase tracking-wide">
                            节奏
                        </label>
                        <select
                            value={videoConfig?.rhythmTag || ""}
                            onChange={(e) => onVideoConfigChange?.("rhythmTag", e.target.value)}
                            className="w-full h-7 rounded-sm border border-input/50 dark:border-input/60 bg-background dark:bg-background/80 text-foreground dark:text-foreground px-1.5 text-[10px] focus:ring-1 focus:ring-primary/20 hover:border-primary/40 dark:hover:border-primary/50 truncate"
                        >
                            <option value="">自动</option>
                            {RHYTHM_TAGS.map((rhythm) => (
                                <option key={rhythm.value} value={rhythm.value}>
                                    {rhythm.icon} {rhythm.label}
                                </option>
                            ))}
                        </select>
                    </div>
                </div>
            )}
        </div>
    );
}
