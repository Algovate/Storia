import { Button } from "@/components/ui/Button";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/Dialog";
import { Loader2 } from "lucide-react";
import type { Panel } from "@/types/episode";
import { CinematicSection } from "../panel-detail/sections/CinematicSection";
import { StartFrameDescriptionSection } from "../panel-detail/sections/StartFrameDescriptionSection";
import { FxSection } from "../panel-detail/sections/FxSection";

interface PanelScriptEditorProps {
    isOpen: boolean;
    onOpenChange: (open: boolean) => void;
    panel: Panel;
    onPanelChange?: (field: string, value: string, targetPanelId?: string) => void;
    onSavePanel?: (manual?: boolean) => Promise<void>;
    hasUnsavedChanges?: boolean;
    isSaving?: boolean;
}

export function PanelScriptEditor({
    isOpen,
    onOpenChange,
    panel,
    onPanelChange,
    onSavePanel,
    hasUnsavedChanges = false,
    isSaving = false
}: PanelScriptEditorProps) {
    const handleChange = onPanelChange || (() => { });

    return (
        <Dialog open={isOpen} onOpenChange={onOpenChange} className="max-w-2xl">
            <DialogContent className="max-h-[85vh] overflow-hidden flex flex-col">
                <DialogHeader className="flex items-start justify-between gap-4">
                    <DialogTitle className="flex items-center gap-2">
                        分镜 #{panel.order + 1} 剧本编辑
                    </DialogTitle>
                </DialogHeader>
                <div className="flex-1 overflow-y-auto pr-2 scrollbar-thin scrollbar-thumb-muted scrollbar-track-transparent space-y-4">
                    <div className="space-y-4">
                        <div className="text-xs text-muted-foreground mb-2">视觉与镜头</div>
                        <StartFrameDescriptionSection panel={panel} onPanelChange={handleChange} />
                        <div className="flex flex-col gap-4 border rounded-lg bg-card shadow-sm px-4 py-3">
                            <CinematicSection panel={panel} onPanelChange={handleChange} />
                            <div className="h-px bg-border/60 w-full" />
                            <FxSection panel={panel} onPanelChange={handleChange} hideSlider={true} />
                        </div>
                    </div>
                </div>
                <DialogFooter className="border-t pt-3">
                    <Button
                        variant="ghost"
                        onClick={() => onOpenChange(false)}
                        className="h-8"
                    >
                        关闭
                    </Button>
                    <Button
                        onClick={() => onSavePanel?.(true)}
                        disabled={!hasUnsavedChanges || isSaving}
                        className="h-8"
                    >
                        {isSaving ? (
                            <>
                                <Loader2 className="h-3.5 w-3.5 mr-2 animate-spin" />
                                保存中...
                            </>
                        ) : (
                            "保存更改"
                        )}
                    </Button>
                </DialogFooter>
            </DialogContent>
        </Dialog>
    );
}
