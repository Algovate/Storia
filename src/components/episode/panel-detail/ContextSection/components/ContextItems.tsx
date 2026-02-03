import Image from "next/image";
import { Package } from "lucide-react";
import { Badge } from "@/components/ui";
import { cn } from "@/lib/infra/utils";
import type { EpisodeItem } from "@/types/episode";
import type { ItemInfo } from "../hooks/useContextHelpers";

interface ContextItemsProps {
    episodeItems: EpisodeItem[];
    activeItems: ItemInfo[];
    selectedItemIds: string[];
    editMode: boolean;
    onToggleItem: (itemId: string, checked: boolean) => void;
    onInspectItem?: (itemId: string) => void;
}

export function ContextItems({
    episodeItems,
    activeItems,
    selectedItemIds,
    editMode,
    onToggleItem,
    onInspectItem
}: ContextItemsProps) {
    return (
        <div>
            <div className="flex items-center justify-between mb-2">
                <span className="text-[10px] uppercase tracking-wider text-muted-foreground font-semibold flex items-center gap-1.5">
                    <Package className="h-3 w-3" />
                    物品
                </span>
            </div>

            {editMode ? (
                <div className="space-y-1 bg-muted/30 p-2 rounded-md border border-border/40 mt-2">
                    <div className="text-[10px] font-medium text-muted-foreground mb-1">选择物品</div>
                    {episodeItems.map(item => (
                        <label key={item.id} className="flex items-center gap-2 cursor-pointer p-1 rounded hover:bg-muted/50">
                            <input
                                type="checkbox"
                                className="w-3.5 h-3.5 rounded border-input"
                                checked={selectedItemIds.includes(item.id)}
                                onChange={(e) => onToggleItem(item.id, e.target.checked)}
                            />
                            <span className="text-xs">{item.name}</span>
                        </label>
                    ))}
                    {episodeItems.length === 0 && <div className="text-[10px] text-muted-foreground italic">无可用物品</div>}
                </div>
            ) : (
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
            )}
        </div>
    );
}
