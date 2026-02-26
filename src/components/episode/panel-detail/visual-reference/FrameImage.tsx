import Image from "next/image";
import { Maximize2 } from "lucide-react";
import { cn } from "@/lib/infra/utils";
import type { ReferenceFrameData, FrameActionHandlers } from "./types";
import { STATUS_LABELS } from "./constants";
import { FrameHistoryButton } from "./FrameHistoryButton";

interface FrameImageProps {
    frame: ReferenceFrameData;
    handlers: FrameActionHandlers;
    colors: {
        border: string;
        bg: string;
        text: string;
        subtext: string;
    };
    isDisabled: boolean;
    showHistoryButton?: boolean;
}

export function FrameImage({ frame, handlers, colors, isDisabled, showHistoryButton = true }: FrameImageProps) {
    const handlePreviewClick = (e: React.MouseEvent<HTMLDivElement>) => {
        e.preventDefault();
        e.stopPropagation();
        e.nativeEvent.stopImmediatePropagation();

        if (frame.imageUrl && handlers.onPreview) {
            handlers.onPreview(frame.imageUrl, frame.label);
        }
    };

    return (
        <div
            className={cn(
                "rounded-md border-2 bg-background/50 overflow-hidden shadow-sm hover:shadow-md transition-all",
                isDisabled ? "border-border/30 opacity-60" : colors.border
            )}
        >
            <div
                className="relative group cursor-pointer"
                onClick={handlePreviewClick}
            >
                <div className="w-full aspect-[16/9] relative">
                    <Image
                        src={frame.imageUrl!}
                        alt={frame.label}
                        fill
                        className="object-cover"
                        sizes="(max-width: 1024px) 33vw, 200px"
                        unoptimized
                        priority={frame.type === 'start'}
                    />
                    {/* Hover overlay */}
                    <div className="absolute inset-0 bg-black/0 group-hover:bg-black/20 transition-colors flex items-center justify-center opacity-0 group-hover:opacity-100">
                        <Maximize2 className="h-4 w-4 text-white" />
                    </div>
                </div>

                {/* Disabled badge */}
                {isDisabled && (
                    <div className="absolute top-1.5 right-1.5 px-2 py-0.5 bg-red-500/90 text-white text-[9px] font-semibold rounded">
                        已禁用
                    </div>
                )}

                {/* History Button Overlay */}
                {showHistoryButton && handlers.onHistory && (
                    <FrameHistoryButton
                        onClick={handlers.onHistory}
                        variant="overlay"
                    />
                )}
            </div>

            {/* Status bar */}
            <div className={cn("p-1.5", isDisabled ? "bg-muted/20" : colors.bg)}>
                <div className="flex items-center gap-1.5">
                    <span className={cn("text-[10px] font-semibold", isDisabled ? "text-muted-foreground" : colors.text)}>
                        {frame.label}{isDisabled && '（仅参考）'}
                    </span>
                    <span className={cn("text-[9px]", isDisabled ? "text-muted-foreground/70" : colors.subtext)}>
                        {STATUS_LABELS[frame.status]}
                    </span>
                </div>
            </div>
        </div>
    );
}
