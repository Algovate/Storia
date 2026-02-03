import { Button } from "@/components/ui";
import { Users, MapPin, Package, Loader2, Image as ImageIcon, CheckCircle2 } from "lucide-react";

export interface ReferenceItem {
    id: string;
    name: string;
    category?: string | null;
}

interface ReferenceListProps {
    items: ReferenceItem[];
    type: "characters" | "scenes" | "items";
    onGenerate: (type: "characters" | "scenes" | "items", id: string) => void;
    generatingIds: Set<string>;
    completedIds: Set<string>;
}

export function ReferenceList({
    items,
    type,
    onGenerate,
    generatingIds,
    completedIds
}: ReferenceListProps) {
    const getIcon = () => {
        switch (type) {
            case "characters": return Users;
            case "scenes": return MapPin;
            case "items": return Package;
        }
    };
    const Icon = getIcon();

    const getEmptyMessage = () => {
        switch (type) {
            case "characters": return "所有角色都有参考图";
            case "scenes": return "所有场景都有参考图";
            case "items": return "所有物品都有参考图";
        }
    };

    if (items.length === 0) {
        return (
            <div className="flex items-center gap-2 text-sm text-muted-foreground py-4">
                <CheckCircle2 className="h-4 w-4 text-green-500" />
                <span>{getEmptyMessage()}</span>
            </div>
        );
    }

    return (
        <div className="space-y-2">
            {items.map((item) => {
                const isGenerating = generatingIds.has(item.id);
                const isCompleted = completedIds.has(item.id);
                return (
                    <div
                        key={item.id}
                        className="flex items-center justify-between p-2 rounded-lg bg-background/50 border"
                    >
                        <div className="flex items-center gap-2 min-w-0">
                            <Icon className="h-4 w-4 text-muted-foreground flex-shrink-0" />
                            <div className="flex flex-col min-w-0">
                                <span className="text-sm truncate">{item.name}</span>
                                {item.category && (
                                    <span className="text-xs text-muted-foreground">
                                        {item.category}
                                    </span>
                                )}
                            </div>
                        </div>
                        <Button
                            variant="ghost"
                            size="sm"
                            onClick={() => onGenerate(type, item.id)}
                            disabled={isGenerating || isCompleted}
                            className="h-7 px-2 text-xs flex-shrink-0"
                        >
                            {isGenerating ? (
                                <Loader2 className="h-3 w-3 animate-spin" />
                            ) : isCompleted ? (
                                <CheckCircle2 className="h-3 w-3 text-green-500" />
                            ) : (
                                <>
                                    <ImageIcon className="h-3 w-3 mr-1" />
                                    生成
                                </>
                            )}
                        </Button>
                    </div>
                );
            })}
        </div>
    );
}
