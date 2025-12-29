"use client";

import { useState } from "react";
import { Button } from "@/components/ui";
import { ConfirmDialog } from "@/components/ui/ConfirmDialog";
import { Trash2, X } from "lucide-react";
import { useRouter } from "next/navigation";
import { useToast } from "@/components/ui";

interface BatchActionsProps {
    selectedIds: Set<string>;
    onSelectionChange: (ids: Set<string>) => void;
    onClearSelection: () => void;
    totalCount: number;
}

export function BatchActions({
    selectedIds,
    onSelectionChange,
    onClearSelection,
    totalCount,
}: BatchActionsProps) {
    const [showDeleteDialog, setShowDeleteDialog] = useState(false);
    const [isDeleting, setIsDeleting] = useState(false);
    const router = useRouter();
    const toast = useToast();


    const handleDeleteSelected = async () => {
        if (selectedIds.size === 0) return;

        setIsDeleting(true);
        try {
            // Delete projects one by one
            const deletePromises = Array.from(selectedIds).map(async (id) => {
                const res = await fetch(`/api/projects/${id}`, {
                    method: "DELETE",
                });
                if (!res.ok) {
                    throw new Error(`Failed to delete project ${id}`);
                }
            });

            await Promise.all(deletePromises);

            toast.success(`已删除 ${selectedIds.size} 个项目`);
            onClearSelection();
            router.refresh();
        } catch (error) {
            console.error("Failed to delete projects:", error);
            toast.error("删除项目时出现错误");
        } finally {
            setIsDeleting(false);
            setShowDeleteDialog(false);
        }
    };

    if (selectedIds.size === 0) {
        return null;
    }

    return (
        <>
            <div className="sticky top-16 z-40 bg-background/95 backdrop-blur-sm border-b shadow-sm">
                <div className="container mx-auto px-4 sm:px-6 lg:px-8">
                    <div className="flex items-center justify-between h-14">
                        <div className="flex items-center gap-4">
                            <Button
                                variant="ghost"
                                size="sm"
                                onClick={onClearSelection}
                                className="gap-2"
                            >
                                <X className="h-4 w-4" />
                                取消选择 ({selectedIds.size})
                            </Button>
                            <div className="h-6 w-px bg-border" />
                            <span className="text-sm text-muted-foreground">
                                已选择 {selectedIds.size} 个项目
                            </span>
                        </div>
                        <div className="flex items-center gap-2">
                            <Button
                                variant="destructive"
                                size="sm"
                                onClick={() => setShowDeleteDialog(true)}
                                className="gap-2"
                            >
                                <Trash2 className="h-4 w-4" />
                                删除选中
                            </Button>
                        </div>
                    </div>
                </div>
            </div>

            <ConfirmDialog
                open={showDeleteDialog}
                onClose={() => setShowDeleteDialog(false)}
                onConfirm={handleDeleteSelected}
                title="确认删除"
                message={`确定要删除选中的 ${selectedIds.size} 个项目吗？此操作无法撤销。`}
                confirmText="删除"
                cancelText="取消"
                variant="destructive"
                isLoading={isDeleting}
            />
        </>
    );
}

