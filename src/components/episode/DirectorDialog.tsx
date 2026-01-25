"use client";

import {
    Dialog,
    DialogContent,
    DialogDescription,
    DialogHeader,
    DialogTitle,
} from "@/components/ui/Dialog";
import { ScriptCoverageCard } from "@/components/episode/plan-drawer";
import { Clapperboard } from "lucide-react";

interface DirectorDialogProps {
    isOpen: boolean;
    onOpenChange: (open: boolean) => void;
    episodeId: string;
    panels?: any[]; // Allow panels for visual context
    onInsertPanel: (action: string, insertAfterId?: string) => Promise<void>;
}

export function DirectorDialog({
    isOpen,
    onOpenChange,
    episodeId,
    panels = [],
    onInsertPanel
}: DirectorDialogProps) {
    return (
        <Dialog open={isOpen} onOpenChange={onOpenChange} className="max-w-[1200px] sm:max-w-[1200px]">
            <DialogContent className="max-h-[90vh] overflow-hidden flex flex-col p-0 text-left">
                <DialogHeader className="p-6 pb-2">
                    <div className="flex items-center gap-2">
                        <div className="p-2 bg-primary/10 rounded-full">
                            <Clapperboard className="h-5 w-5 text-primary" />
                        </div>
                        <div>
                            <DialogTitle>导演检查</DialogTitle>
                            <DialogDescription>
                                分析剧本与分镜的一致性，确保剧情完整覆盖
                            </DialogDescription>
                        </div>
                    </div>
                </DialogHeader>

                <div className="flex-1 overflow-y-auto p-6 pt-2">
                    <ScriptCoverageCard
                        episodeId={episodeId}
                        panels={panels}
                        onInsertPanel={onInsertPanel}
                    />

                    {/* Future: Add Script-based Duration Estimation here */}
                </div>
            </DialogContent>
        </Dialog>
    );
}
// Force Rebuild
