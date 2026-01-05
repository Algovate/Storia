"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Button, ConfirmDialog, useToast } from "@/components/ui";
import { Trash2 } from "lucide-react";

interface DeleteProjectButtonProps {
    projectId: string;
    projectName: string;
    variant?: "ghost" | "destructive" | "outline";
    size?: "default" | "sm" | "lg" | "icon";
    className?: string;
    onDeleted?: () => void;
}

export function DeleteProjectButton({
    projectId,
    projectName,
    variant = "ghost",
    size = "icon",
    className,
    onDeleted,
}: DeleteProjectButtonProps) {
    const [showDialog, setShowDialog] = useState(false);
    const [isDeleting, setIsDeleting] = useState(false);
    const router = useRouter();
    const toast = useToast();

    async function handleDelete() {
        setIsDeleting(true);

        try {
            const res = await fetch(`/api/projects/${projectId}`, {
                method: "DELETE",
            });

            if (!res.ok) {
                const errorData = await res.json();
                throw new Error(errorData.error || "删除失败");
            }

            toast.success(`项目 "${projectName}" 已删除`);
            setShowDialog(false);

            // Call onDeleted callback if provided
            if (onDeleted) {
                onDeleted();
            } else {
                // Default: redirect to dashboard
                router.push("/");
                router.refresh();
            }
        } catch (err) {
            console.error("Failed to delete project:", err);
            toast.error(err instanceof Error ? err.message : "删除项目时出现错误");
        } finally {
            setIsDeleting(false);
        }
    }

    return (
        <>
            <Button
                variant={variant}
                size={size}
                onClick={(e) => {
                    e.preventDefault();
                    e.stopPropagation();
                    setShowDialog(true);
                }}
                className={className}
            >
                <Trash2 className="h-4 w-4" />
            </Button>

            <ConfirmDialog
                open={showDialog}
                onClose={() => !isDeleting && setShowDialog(false)}
                onConfirm={handleDelete}
                title="删除项目"
                message={`确定要删除项目 "${projectName}" 吗？此操作无法撤销，所有相关的故事、角色和分镜数据将被永久删除。`}
                confirmText="删除"
                cancelText="取消"
                variant="destructive"
                isLoading={isDeleting}
            />
        </>
    );
}

