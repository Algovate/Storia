import Image from "next/image";
import { Package } from "lucide-react";
import { Badge } from "@/components/ui";
import { cn } from "@/lib/infra/utils";
import type { ItemInfo } from "../hooks/useContextHelpers";

interface ContextItemListProps {
    activeItems: ItemInfo[];
    onInspectItem?: (itemId: string) => void;
}

export function ContextItemList({
    activeItems,
    onInspectItem
}: ContextItemListProps) {
    return (
        <div className="flex gap-3 overflow-x-auto scrollbar-hide pb-1">
            {activeItems.length > 0 ? (
                activeItems.map((item) => (
                    <div
                        key={item.id}
                        className={cn(
                            "flex flex-col items-center gap-1.5 w-[60px] shrink-0",
                            onInspectItem && "cursor-pointer group"
                        )}
                        onClick={() => onInspectItem?.(item.id)}
                    >
                        <div className={cn(
                            "relative h-[60px] w-[60px] rounded-md overflow-hidden bg-muted/40 flex items-center justify-center shrink-0 border border-border/60",
                            "transition-all group-hover:border-foreground/40 group-hover:shadow-sm"
                        )}>
                            {item.imageUrl ? (
                                <Image src={item.imageUrl} alt={item.name} fill className="object-cover" />
                            ) : (
                                <Package className="h-5 w-5 text-muted-foreground/40" />
                            )}
                        </div>
                        <span className="text-[10px] text-foreground/80 font-medium text-center leading-tight line-clamp-2 w-full px-0.5 group-hover:text-foreground">
                            {item.name}
                        </span>
                    </div>
                ))
            ) : (
                <div className="text-xs text-muted-foreground italic pl-1">无物品</div>
            )}
        </div>
    );
}
