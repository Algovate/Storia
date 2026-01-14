"use client";

import {
    Dialog,
    DialogContent,
    DialogHeader,
    DialogTitle,
    DialogFooter,
} from "@/components/ui/Dialog";
import { Button } from "@/components/ui/Button";
import { Loader2, AlertTriangle, Trash2 } from "lucide-react";
import React from "react";

interface DeleteSeriesDialogProps {
    isOpen: boolean;
    onOpenChange: (open: boolean) => void;
    seriesName: string;
    onDelete: () => void;
    onForceDelete: () => void;
    isDeleting: boolean;
    requiresForceDelete: boolean;
}

export function DeleteSeriesDialog({
    isOpen,
    onOpenChange,
    seriesName,
    onDelete,
    onForceDelete,
    isDeleting,
    requiresForceDelete,
}: DeleteSeriesDialogProps) {
    const isForceMode = requiresForceDelete;

    return (
        <Dialog open={isOpen} onOpenChange={onOpenChange}>
            <DialogContent className="glass-card border-destructive/20 max-w-[500px]">
                <DialogHeader>
                    <DialogTitle className="flex items-center gap-2 text-destructive">
                        {isForceMode ? (
                            <AlertTriangle className="h-5 w-5" />
                        ) : (
                            <Trash2 className="h-5 w-5" />
                        )}
                        {isForceMode ? "强制删除系列?" : "删除系列确认"}
                    </DialogTitle>
                    <div className="space-y-3 pt-2 text-foreground/80 text-sm">
                        {isForceMode ? (
                            <div className="p-3 bg-destructive/10 rounded-lg border border-destructive/20 text-sm animate-in fade-in zoom-in-95">
                                <p className="font-medium text-destructive mb-1">
                                    无法直接删除：该系列包含剧集或资源。
                                </p>
                                <p>
                                    您是否要<strong>强制删除</strong>系列 &quot;{seriesName}&quot; 以及其下属的<strong>所有剧集、角色和场景</strong>？
                                    <br />
                                    <span className="font-bold underline mt-2 block">此操作不可撤销！</span>
                                </p>
                            </div>
                        ) : (
                            <p>
                                您确定要删除系列 &quot;{seriesName}&quot; 吗？
                                <br />
                                此操作无法撤销。
                            </p>
                        )}
                    </div>
                </DialogHeader>
                <DialogFooter>
                    <Button
                        variant="outline"
                        onClick={() => onOpenChange(false)}
                        disabled={isDeleting}
                    >
                        取消
                    </Button>
                    <Button
                        variant={isForceMode ? "destructive" : "default"} // Assuming Button supports destructive variant, usually it does. If not, className handles it.
                        onClick={(e: React.MouseEvent) => {
                            e.preventDefault();
                            if (isForceMode) {
                                onForceDelete();
                            } else {
                                onDelete();
                            }
                        }}
                        className={`text-white transition-all ${isForceMode
                            ? "bg-destructive hover:bg-destructive/90 ring-destructive/20"
                            : "gradient-primary hover:opacity-90"
                            }`}
                        disabled={isDeleting}
                    >
                        {isDeleting ? (
                            <>
                                <Loader2 className="h-4 w-4 mr-1 animate-spin" />
                                删除中...
                            </>
                        ) : (
                            isForceMode ? "强制删除所有内容" : "确认删除"
                        )}
                    </Button>
                </DialogFooter>
            </DialogContent>
        </Dialog>
    );
}
