/**
 * Grid image section component
 * Displays the shot timeline grid with toggle option
 */

import Image from "next/image";
import { Grid3X3 } from "lucide-react";
import { cn } from "@/lib/infra/utils";

interface GridImageSectionProps {
    gridImageUrl: string | null;
}

export function GridImageSection({
    gridImageUrl
}: GridImageSectionProps) {
    if (!gridImageUrl) return null;

    return (
        <div className="space-y-2">
            <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                    <Grid3X3 className="w-4 h-4 text-primary" />
                    <h4 className="text-xs font-semibold text-foreground">
                        多镜头叙事 Grid (参考拼图)
                    </h4>
                </div>
            </div>

            <div className="border rounded-lg overflow-hidden bg-background shadow-sm">
                <div className="aspect-square relative bg-muted/20">
                    <Image
                        src={gridImageUrl}
                        alt="Shot Timeline Grid"
                        fill
                        className="object-contain p-2"
                        unoptimized
                    />
                </div>
            </div>
        </div>
    );
}
