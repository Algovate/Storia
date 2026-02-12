import { History } from "lucide-react";
import { cn } from "@/lib/infra/utils";

interface FrameHistoryButtonProps {
    onClick: () => void;
    className?: string;
    variant?: "overlay" | "inline";
}

export function FrameHistoryButton({ onClick, className, variant = "inline" }: FrameHistoryButtonProps) {
    if (variant === "overlay") {
        return (
            <button
                onClick={(e) => {
                    e.stopPropagation();
                    onClick();
                }}
                className={cn(
                    "absolute top-1.5 right-1.5 p-1 bg-black/40 hover:bg-black/60 backdrop-blur-sm rounded-md opacity-0 group-hover:opacity-100 transition-opacity",
                    className
                )}
                title="历史记录"
            >
                <History className="h-3 w-3 text-white/90" />
            </button>
        );
    }

    return (
        <button
            onClick={(e) => {
                e.stopPropagation();
                onClick();
            }}
            className={cn(
                "px-2.5 py-1 text-[9px] rounded border border-border/60 bg-background/50 hover:bg-muted/50 transition-colors flex items-center gap-1",
                className
            )}
            title="历史记录"
        >
            <History className="h-3 w-3" />
            <span>历史</span>
        </button>
    );
}
