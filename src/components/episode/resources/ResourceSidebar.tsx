
import { Button } from "@/components/ui/Button";
import { cn } from "@/lib/infra/utils";
import {
    Library,
    MapPin,
    Users,
    Package,
    Layers,
    Film,
    ChevronRight,
    Globe
} from "lucide-react";

export type ResourceCategory =
    | "series-locations"
    | "series-characters"
    | "series-items"
    | "episode-locations"
    | "episode-characters"
    | "episode-items";

interface ResourceSidebarProps {
    selectedCategory: ResourceCategory;
    onSelectCategory: (category: ResourceCategory) => void;
    className?: string;
    seriesId?: string | null;
}

export function ResourceSidebar({
    selectedCategory,
    onSelectCategory,
    className,
    seriesId
}: ResourceSidebarProps) {

    const renderItem = (category: ResourceCategory, label: string, icon: React.ReactNode) => (
        <Button
            variant="ghost"
            size="sm"
            onClick={() => onSelectCategory(category)}
            className={cn(
                "w-full justify-start gap-2 h-9 font-normal",
                selectedCategory === category
                    ? "bg-accent text-accent-foreground font-medium"
                    : "text-muted-foreground hover:text-foreground"
            )}
        >
            {icon}
            {label}
            {selectedCategory === category && (
                <ChevronRight className="w-3 h-3 ml-auto opacity-50" />
            )}
        </Button>
    );

    return (
        <div className={cn("w-60 border-r bg-muted/10 flex flex-col py-4 gap-6", className)}>
            {/* Episode Type Indicator */}
            <div className="px-4">
                <div className={cn(
                    "rounded-lg p-3 mb-2 border",
                    seriesId
                        ? "bg-blue-50 dark:bg-blue-950/20 border-blue-200 dark:border-blue-800"
                        : "bg-amber-50 dark:bg-amber-950/20 border-amber-200 dark:border-amber-800"
                )}>
                    <div className="flex items-center gap-2 mb-1">
                        <Film className={cn(
                            "w-4 h-4",
                            seriesId ? "text-blue-600 dark:text-blue-400" : "text-amber-600 dark:text-amber-400"
                        )} />
                        <span className={cn(
                            "text-xs font-semibold",
                            seriesId ? "text-blue-700 dark:text-blue-300" : "text-amber-700 dark:text-amber-300"
                        )}>
                            {seriesId ? "系列剧集" : "独立剧集"}
                        </span>
                    </div>
                    <p className={cn(
                        "text-[10px] leading-relaxed",
                        seriesId ? "text-blue-600/70 dark:text-blue-400/70" : "text-amber-600/70 dark:text-amber-400/70"
                    )}>
                        {seriesId
                            ? "可使用系列资源库中的共享资源"
                            : "仅显示本集资源，如需系列资源请关联系列"}
                    </p>
                </div>
            </div>

            {seriesId && (
                <div className="px-4">
                    <h3 className="mb-2 px-2 text-xs font-semibold text-muted-foreground uppercase tracking-wider">
                        系列资源 (Global)
                    </h3>
                    <div className="space-y-1">
                        {renderItem(
                            "series-locations",
                            "系列地点库",
                            <Globe className="w-4 h-4 text-blue-500" />
                        )}
                        {renderItem(
                            "series-characters",
                            "系列角色库",
                            <Users className="w-4 h-4 text-purple-500" />
                        )}
                        {renderItem(
                            "series-items",
                            "系列物品库",
                            <Package className="w-4 h-4 text-blue-500" />
                        )}
                    </div>
                </div>
            )}

            <div className="px-4">
                <h3 className="mb-2 px-2 text-xs font-semibold text-muted-foreground uppercase tracking-wider">
                    本集资源 (Local)
                </h3>
                <div className="space-y-1">
                    {renderItem(
                        "episode-locations",
                        "本集地点",
                        <MapPin className="w-4 h-4 text-orange-500" />
                    )}
                    {renderItem(
                        "episode-characters",
                        "本集选角",
                        <Users className="w-4 h-4 text-green-500" />
                    )}
                    {renderItem(
                        "episode-items",
                        "本集物品",
                        <Package className="w-4 h-4 text-green-500" />
                    )}
                </div>
            </div>

            {seriesId && (
                <div className="mt-auto px-6 py-4">
                    <div className="text-[10px] text-muted-foreground leading-relaxed">
                        <p>提示：系列资源可跨集复用，本集资源仅当前可见。</p>
                    </div>
                </div>
            )}
        </div>
    );
}
