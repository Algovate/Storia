import type { EpisodeItem } from "@/types/episode";

interface ContextItemSelectorProps {
    episodeItems: EpisodeItem[];
    selectedItemIds: string[];
    onToggleItem: (itemId: string, checked: boolean) => void;
}

export function ContextItemSelector({
    episodeItems,
    selectedItemIds,
    onToggleItem
}: ContextItemSelectorProps) {
    return (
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
    );
}
