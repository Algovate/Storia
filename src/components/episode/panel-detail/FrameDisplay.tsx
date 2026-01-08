import Image from "next/image";
import { X } from "lucide-react";

interface FrameDisplayProps {
    imageUrl: string | null;
    alt: string;
    isLocked?: boolean;
    onPreview?: (url: string | null) => void;
    onRemove?: () => void;
}

/**
 * Display component for start frames and keyframes with interactive controls
 */
export function FrameDisplay({
    imageUrl,
    alt,
    isLocked = false,
    onPreview,
    onRemove,
}: FrameDisplayProps) {
    if (!imageUrl) return null;

    const containerClasses = isLocked
        ? "relative w-full rounded-md overflow-hidden border border-sky-200/60 dark:border-sky-700/40 bg-muted/40 cursor-pointer shadow-sm"
        : "relative w-full rounded-md overflow-hidden border border-border/70 bg-muted/40 cursor-pointer group shadow-sm transition-transform duration-200 hover:scale-[1.01]";

    return (
        <div
            className={containerClasses}
            style={{ aspectRatio: '16 / 9', maxWidth: '100%' }}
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
                <div className="absolute inset-0 bg-sky-500/5 pointer-events-none" />
            )}

            {!isLocked && (
                <>
                    {/* Remove Button */}
                    <button
                        onClick={(e) => {
                            e.stopPropagation();
                            onRemove?.();
                        }}
                        className="absolute top-2 right-2 p-1.5 rounded-full bg-white/80 text-foreground shadow-sm backdrop-blur-sm opacity-0 group-hover:opacity-100 transition"
                        title="Remove frame"
                    >
                        <X className="h-3.5 w-3.5" />
                    </button>

                </>
            )}
        </div>
    );
}
