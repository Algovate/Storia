import { Eye, EyeOff, LayoutGrid, List } from "lucide-react";
import { Button } from "@/components/ui";

export type PlanningViewMode = "board" | "list";

export interface PlanningToolbarProps {
    onAddBrief: () => void;
    isSidebarVisible: boolean;
    onToggleSidebar: () => void;
    viewMode: PlanningViewMode;
    onViewModeChange: (mode: PlanningViewMode) => void;
}

export function PlanningToolbar({
    onAddBrief,
    isSidebarVisible,
    onToggleSidebar,
    viewMode,
    onViewModeChange
}: PlanningToolbarProps) {
    return (
        <div className="sticky top-0 z-10 w-full h-14 border-b bg-background/95 backdrop-blur supports-[backdrop-filter]:bg-background/60 flex items-center justify-between px-4">
            {/* Left: Sidebar Toggle */}
            <div className="flex items-center gap-3">
                <Button
                    variant="ghost"
                    size="sm"
                    onClick={onToggleSidebar}
                    title={isSidebarVisible ? "隐藏上下文侧边栏" : "显示上下文侧边栏"}
                    className="flex text-muted-foreground"
                >
                    {isSidebarVisible ? (
                        <>
                            <EyeOff className="h-4 w-4 mr-2" />
                            <span className="hidden lg:inline">隐藏侧栏</span>
                        </>
                    ) : (
                        <>
                            <Eye className="h-4 w-4 mr-2" />
                            <span className="hidden lg:inline">显示侧栏</span>
                        </>
                    )}
                </Button>
            </div>

            {/* Center: View Toggle */}
            <div className="flex items-center bg-muted/50 p-1 rounded-lg">
                <Button
                    variant={viewMode === "board" ? "default" : "ghost"}
                    size="sm"
                    className="h-7 px-3 text-xs"
                    onClick={() => onViewModeChange("board")}
                >
                    <LayoutGrid className="h-3.5 w-3.5 mr-1.5" />
                    看板
                </Button>
                <Button
                    variant={viewMode === "list" ? "default" : "ghost"}
                    size="sm"
                    className="h-7 px-3 text-xs"
                    onClick={() => onViewModeChange("list")}
                >
                    <List className="h-3.5 w-3.5 mr-1.5" />
                    列表
                </Button>
            </div>

            {/* Right: Placeholder for future actions */}
            <div className="flex items-center gap-2">
                {/* Actions can be added here in the future */}
            </div>
        </div>
    );
}
