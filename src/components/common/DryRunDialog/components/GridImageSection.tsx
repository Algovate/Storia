/**
 * Grid image section component
 * Displays the shot timeline grid with toggle option
 */

import Image from "next/image";
import { Grid3X3 } from "lucide-react";
import { cn } from "@/lib/infra/utils";

interface GridImageSectionProps {
    gridImageUrl: string | null;
    useGridReference: boolean;
    onToggleGrid?: (enabled: boolean) => void;
}

export function GridImageSection({
    gridImageUrl,
    useGridReference,
    onToggleGrid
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
                {onToggleGrid && (
                    <label className="flex items-center gap-2 cursor-pointer">
                        <input
                            type="checkbox"
                            checked={useGridReference}
                            onChange={(e) => onToggleGrid(e.target.checked)}
                            className="rounded border-gray-300"
                        />
                        <span className="text-xs text-muted-foreground">
                            用作起始帧
                        </span>
                    </label>
                )}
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
                {useGridReference && (
                    <div className="px-3 py-2 bg-primary/10 border-t border-primary/20">
                        <p className="text-xs text-primary font-medium">
                            ✓ 已启用：此拼图将作为起始帧用于生成
                        </p>
                    </div>
                )}
            </div>
        </div>
    );
}
