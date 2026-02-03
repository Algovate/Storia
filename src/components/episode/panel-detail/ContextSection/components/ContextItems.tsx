import { Package } from "lucide-react";
import type { EpisodeItem } from "@/types/episode";
import type { ItemInfo } from "../hooks/useContextHelpers";
import { ContextItemSelector } from "./ContextItemSelector";
import { ContextItemList } from "./ContextItemList";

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
                <ContextItemSelector
                    episodeItems={episodeItems}
                    selectedItemIds={selectedItemIds}
                    onToggleItem={onToggleItem}
                />
            ) : (
                <ContextItemList
                    activeItems={activeItems}
                    onInspectItem={onInspectItem}
                />
            )}
        </div>
    );
}

