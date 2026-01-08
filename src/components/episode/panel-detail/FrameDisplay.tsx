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

                </>
            )}
        </div>
    );
}
