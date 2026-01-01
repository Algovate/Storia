import { Video as VideoIcon } from "lucide-react";
import { cn } from "@/lib/utils";

interface CameraMotionPickerProps {
    value?: string;
    onChange?: (value: string) => void;
}

const CAMERA_MOTIONS = [
    { value: "static", label: "静止", icon: "□" },
    { value: "zoom_in", label: "推进", icon: "⊕" },
    { value: "zoom_out", label: "拉远", icon: "⊖" },
    { value: "pan_left", label: "左移", icon: "←" },
    { value: "pan_right", label: "右移", icon: "→" },
    { value: "shake", label: "震动", icon: "≋" },
];

export function CameraMotionPicker({ value, onChange }: CameraMotionPickerProps) {
    return (
        <div className="space-y-2">
            <div className="flex items-center gap-1.5">
                <div className="p-1 bg-blue-500/10 rounded-md">
                    <VideoIcon className="h-3.5 w-3.5 text-blue-500" />
                </div>
                <span className="text-sm font-medium">镜头运动</span>
            </div>
            <div className="grid grid-cols-3 gap-2">
                {CAMERA_MOTIONS.map((motion) => (
                    <button
                        key={motion.value}
                        onClick={() => onChange?.(motion.value)}
                        className={cn(
                            "flex flex-col items-center justify-center p-1.5 rounded-lg border transition-all gap-0.5",
                            value === motion.value
                                ? "bg-primary/5 border-primary text-primary"
                                : "bg-card hover:bg-muted/50 border-input text-muted-foreground hover:text-foreground"
                        )}
                    >
                        <span className="text-sm leading-none">{motion.icon}</span>
                        <span className="text-[10px] font-medium">{motion.label}</span>
                    </button>
                ))}
            </div>
        </div>
    );
}
