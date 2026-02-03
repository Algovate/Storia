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
        <div className="flex flex-wrap gap-2">
            {activeItems.length > 0 ? (
                activeItems.map((item) => (
                    <Badge
                        key={item.id}
                        variant="secondary"
                        className={cn(
                            "pl-1.5 pr-2 py-1 h-auto text-xs font-normal gap-1.5 bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 border-slate-200 dark:border-slate-700",
                            "transition-colors",
                            onInspectItem && "cursor-pointer hover:bg-slate-200 dark:hover:bg-slate-700"
                        )}
                        onClick={() => onInspectItem?.(item.id)}
                    >
                        {item.imageUrl ? (
                            <div className="relative h-4 w-4 rounded-sm overflow-hidden bg-white dark:bg-black/20">
                                <Image src={item.imageUrl} alt={item.name} fill className="object-cover" />
                            </div>
                        ) : (
                            <Package className="h-3.5 w-3.5 opacity-50" />
                        )}
                        {item.name}
                    </Badge>
                ))
            ) : (
                <div className="text-xs text-muted-foreground italic pl-1">无物品</div>
            )}
        </div>
    );
}
