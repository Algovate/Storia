import { Search, Plus, Loader2 } from "lucide-react";
import { Button, Badge } from "@/components/ui";
import { Input } from "@/components/ui/Input";
import { ReactNode } from "react";

interface SeriesResourceLibraryLayoutProps {
    title: string;
    description: string;
    count: number;
    searchQuery: string;
    onSearchChange: (value: string) => void;
    newItemName: string;
    onNewItemNameChange: (value: string) => void;
    onAdd: () => void;
    isAdding: boolean;
    filterSlot?: ReactNode;
    sortSlot?: ReactNode;
    children: ReactNode;
    emptyState: ReactNode;
    hasItems: boolean;
    newItemPlaceholder?: string;
}

export function SeriesResourceLibraryLayout({
    title,
    description,
    count,
    searchQuery,
    onSearchChange,
    newItemName,
    onNewItemNameChange,
    onAdd,
    isAdding,
    filterSlot,
    sortSlot,
    children,
    emptyState,
    hasItems,
    newItemPlaceholder = "快速添加..."
}: SeriesResourceLibraryLayoutProps) {
    return (
        <div className="space-y-6 h-full flex flex-col">
            {/* Toolbar */}
            <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 bg-card/50 p-4 rounded-xl border shadow-sm">
                <div>
                    <h3 className="text-lg font-semibold flex items-center gap-2">
                        {title}
                        <Badge variant="secondary" className="rounded-full px-2 h-5 text-xs">
                            {count}
                        </Badge>
                    </h3>
                    <p className="text-xs text-muted-foreground mt-1">{description}</p>
                </div>

                <div className="flex items-center gap-2 w-full sm:w-auto">
                    <div className="relative flex-1 sm:w-64">
                        <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                        <Input
                            placeholder={`搜索${title.replace("系列", "").replace("库", "")}...`}
                            value={searchQuery}
                            onChange={(e) => onSearchChange(e.target.value)}
                            className="pl-9 h-9 bg-background/50"
                        />
                    </div>

                    {filterSlot}
                    {sortSlot}
                </div>
            </div>

            {/* Create New Inline */}
            <div className="flex gap-2 items-center bg-muted/30 p-2 rounded-lg border border-dashed hover:border-primary/50 transition-colors focus-within:border-primary focus-within:ring-1 focus-within:ring-primary/20">
                <Plus className="h-4 w-4 text-muted-foreground ml-2" />
                <input
                    type="text"
                    placeholder={newItemPlaceholder}
                    value={newItemName}
                    onChange={(e) => onNewItemNameChange(e.target.value)}
                    onKeyDown={(e) => e.key === "Enter" && onAdd()}
                    className="flex-1 bg-transparent border-none h-8 text-sm focus:outline-none placeholder:text-muted-foreground/70"
                />
                <Button
                    onClick={onAdd}
                    disabled={isAdding || !newItemName.trim()}
                    size="sm"
                    variant="ghost"
                    className="h-7 px-3 text-primary hover:text-primary hover:bg-primary/10"
                >
                    {isAdding ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : "添加"}
                </Button>
            </div>

            {/* Grid */}
            <div className="flex-1 overflow-y-auto min-h-[300px]">
                {!hasItems ? (
                    emptyState
                ) : (
                    <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6 gap-4 pb-4">
                        {children}
                    </div>
                )}
            </div>
        </div>
    );
}
