import Image from "next/image";
import { LayoutGrid } from "lucide-react";
import { PANEL_UI } from "@/lib/config/constants";

interface PanelImageDisplayProps {
    imageUrl?: string | null;
    dialogue?: string | null;
    order: number;
    isEditing: boolean;
}

export function PanelImageDisplay({
    imageUrl,
    dialogue,
    order,
    isEditing,
}: PanelImageDisplayProps) {
    return (
        <div className="aspect-[4/3] rounded-lg bg-gradient-to-br from-muted to-muted/50 flex items-center justify-center border border-border overflow-hidden relative group">
            {imageUrl ? (
                <>
                    <Image
                        src={imageUrl}
                        alt={`Panel ${order + 1}`}
                        fill
                        className="object-cover"
                        sizes="(max-width: 768px) 100vw, (max-width: 1200px) 50vw, 33vw"
                        priority={order < 2}
                    />
                    {/* Dialogue overlay on image */}
                    {dialogue && !isEditing && (
                        <div className="absolute bottom-0 left-0 right-0 bg-gradient-to-t from-black/80 via-black/50 to-transparent p-3 pt-6">
                            <p className="text-white text-sm font-medium line-clamp-2 text-shadow">
                                &quot;{dialogue}&quot;
                            </p>
                        </div>
                    )}
                </>
            ) : (
                <div className="text-center">
                    <LayoutGrid className="h-6 w-6 text-muted-foreground mx-auto mb-1" />
                    <span className="text-xs text-muted-foreground">{PANEL_UI.PENDING_GENERATION}</span>
                </div>
            )}
        </div>
    );
}
