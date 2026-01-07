import Image from "next/image";
import { X, ArrowRight } from "lucide-react";

interface FrameDisplayProps {
    imageUrl: string | null;
    alt: string;
    isLocked?: boolean;
    isEndFrame?: boolean;
    onPreview?: (url: string | null) => void;
    onRemove?: () => void;
    onInsert?: (url: string) => void;
}

/**
 * Display component for start or end frames with interactive controls
 */
export function FrameDisplay({
    imageUrl,
    alt,
    isLocked = false,
    isEndFrame = false,
    onPreview,
    onRemove,
    onInsert,
}: FrameDisplayProps) {
    if (!imageUrl) return null;

    const containerClasses = isLocked
        ? "relative aspect-video rounded-md overflow-hidden border border-indigo-200 dark:border-indigo-800 bg-muted cursor-pointer"
        : "relative aspect-video rounded-md overflow-hidden border bg-muted cursor-pointer group";

    return (
        <div
            className={containerClasses}
            onClick={() => onPreview?.(imageUrl)}
        >
            <Image
                src={imageUrl}
                alt={alt}
                fill
                className={isLocked ? "object-cover opacity-90" : "object-cover"}
                sizes="(max-width: 1024px) 100vw, 240px"
                priority
            />

            {isLocked && (
                <div className="absolute inset-0 bg-indigo-500/5 pointer-events-none" />
            )}

            {!isLocked && (
                <>
                    {/* Remove Button */}
                    <button
                        onClick={(e) => {
                            e.stopPropagation();
                            onRemove?.();
                        }}
                        className="absolute top-1.5 right-1.5 p-1 bg-black/50 hover:bg-black/70 rounded-md opacity-0 group-hover:opacity-100 transition-opacity"
                        title="Remove frame"
                    >
                        <X className="h-3 w-3 text-white" />
                    </button>

                    {/* Insert Panel Button (End Frame Only) */}
                    {isEndFrame && onInsert && (
                        <button
                            onClick={(e) => {
                                e.stopPropagation();
                                onInsert(imageUrl);
                            }}
                            className="absolute bottom-1.5 right-1.5 p-1.5 bg-primary/90 hover:bg-primary rounded-md opacity-0 group-hover:opacity-100 transition-opacity flex items-center gap-1"
                            title="Insert as new panel"
                        >
                            <ArrowRight className="h-3 w-3 text-primary-foreground" />
                            <span className="text-[10px] text-primary-foreground font-medium">延续</span>
                        </button>
                    )}
                </>
            )}
        </div>
    );
}
