/**
 * Component for displaying a group of images in a grid layout
 */

import Image from "next/image";
import { cn } from "@/lib/infra/utils";
import type { ClassifiedImage } from '../../utils/imageClassifier';

interface ImageGroupProps {
    title: string;
    images: ClassifiedImage[];
    columns?: 2 | 3 | 4;
    aspectRatio?: 'square' | 'video';
    highlight?: boolean;
}

export function ImageGroup({
    title,
    images,
    columns = 3,
    aspectRatio = 'square',
    highlight = false
}: ImageGroupProps) {
    if (images.length === 0) return null;

    const gridCols = {
        2: 'grid-cols-2',
        3: 'grid-cols-3',
        4: 'grid-cols-4'
    }[columns];

    const aspectClass = aspectRatio === 'video' ? 'aspect-video' : 'aspect-square';

    return (
        <div className="space-y-2">
            <h4 className="text-xs font-semibold text-muted-foreground uppercase tracking-wider">
                {title}
            </h4>
            <div className={cn("grid gap-2", gridCols)}>
                {images.map((img, idx) => (
                    <div key={`${img.type}-${idx}`} className="space-y-1">
                        <div className={cn(
                            "border rounded-md overflow-hidden bg-background shadow-sm hover:shadow-md transition-shadow",
                            highlight && "ring-2 ring-primary/20"
                        )}>
                            <div className={cn(aspectClass, "relative bg-muted/20")}>
                                <Image
                                    src={img.data}
                                    alt={img.label}
                                    fill
                                    className="object-contain p-1"
                                    unoptimized
                                />
                            </div>
                            <div className="px-1.5 py-1 border-t bg-muted/30">
                                <p className="text-[9px] font-mono text-muted-foreground truncate text-center" title={img.label}>
                                    {img.label}
                                </p>
                            </div>
                        </div>
                    </div>
                ))}
            </div>
        </div>
    );
}
