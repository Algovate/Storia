import { AlertTriangle } from "lucide-react";
import { Button } from "@/components/ui";

interface SeriesDangerZoneProps {
    onDelete: () => void;
}

export function SeriesDangerZone({ onDelete }: SeriesDangerZoneProps) {
    return (
        <div className="space-y-6">
            <div className="flex items-center gap-2 mb-2">
                <AlertTriangle className="h-4 w-4 text-destructive" />
                <h3 className="text-sm font-semibold text-foreground">危险区域</h3>
            </div>
            <div className="p-6 rounded-xl bg-red-50/50 dark:bg-red-900/10 border border-red-200 dark:border-red-900/30">
                <div className="flex items-start justify-between gap-4">
                    <div className="space-y-1">
                        <h4 className="text-sm font-medium text-red-900 dark:text-red-300">删除整个系列</h4>
                        <p className="text-xs text-red-600/80 dark:text-red-400/80 leading-relaxed max-w-md">
                            此操作将永久删除该系列及其所有角色和场景。已关联的剧集项目不会被删除，但会解除与该系列的关联。
                        </p>
                    </div>
                    <Button variant="destructive" onClick={onDelete} className="flex-shrink-0">
                        <AlertTriangle className="h-4 w-4 mr-2" />
                        确认删除
                    </Button>
                </div>
            </div>
        </div>
    );
}
