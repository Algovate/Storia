"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { useToast } from "@/components/ui/Toast";
import { ConfirmDialog } from "@/components/ui/ConfirmDialog";

interface UseSeriesResourcesOptions {
    seriesId: string;
    onRefresh: () => Promise<void>;
}

export function useSeriesResources({ seriesId, onRefresh }: UseSeriesResourcesOptions) {
    const router = useRouter();
    const toast = useToast();

    // Adding state
    const [isAddingCharacter, setIsAddingCharacter] = useState(false);
    const [isAddingLocation, setIsAddingLocation] = useState(false);
    const [isAddingItem, setIsAddingItem] = useState(false);

    // Deletion state
    const [deleteConfirmation, setDeleteConfirmation] = useState<{
        open: boolean;
        title: string;
        message: string;
        action: () => Promise<void>;
    }>({
        open: false,
        title: "",
        message: "",
        action: async () => { },
    });
    const [isDeleting, setIsDeleting] = useState(false);

    const handleAddCharacter = async (name: string) => {
        if (!name.trim()) return;
        setIsAddingCharacter(true);
        try {
            const res = await fetch(`/api/series/${seriesId}/characters`, {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({
                    name: name.trim(),
                    appearance: "待补充",
                    clothing: "待补充",
                    colors: "#000000",
                }),
            });
            if (!res.ok) throw new Error("Failed to add character");
            const newChar = await res.json();

            toast.success(`角色 "${newChar.name}" 已添加`);
            router.push(`/series/${seriesId}/characters/${newChar.id}`);
        } catch {
            toast.error("添加角色失败");
        } finally {
            setIsAddingCharacter(false);
        }
    };

    const handleAddLocation = async (name: string) => {
        if (!name.trim()) return;
        setIsAddingLocation(true);
        try {
            const res = await fetch(`/api/series/${seriesId}/locations`, {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({
                    name: name.trim(),
                }),
            });
            if (!res.ok) throw new Error("Failed to add location");
            const newLoc = await res.json();
            toast.success(`场景 "${name}" 已添加`);
            router.push(`/series/${seriesId}/locations/${newLoc.id}`);
        } catch {
            toast.error("添加场景失败");
        } finally {
            setIsAddingLocation(false);
        }
    };

    const handleAddItem = async (name: string) => {
        if (!name.trim()) return;
        setIsAddingItem(true);
        try {
            const res = await fetch(`/api/series/${seriesId}/items`, {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({
                    name: name.trim(),
                }),
            });
            if (!res.ok) throw new Error("Failed to add item");
            const newItem = await res.json();
            toast.success(`物品 "${name}" 已添加`);
            router.push(`/series/${seriesId}/items/${newItem.id}`);
        } catch {
            toast.error("添加物品失败");
        } finally {
            setIsAddingItem(false);
        }
    };

    const handleDeleteCharacter = (id: string) => {
        setDeleteConfirmation({
            open: true,
            title: "删除角色",
            message: "确定要删除这个角色吗？此操作无法撤销，且可能会影响已使用该角色的剧集。",
            action: async () => {
                try {
                    const res = await fetch(`/api/series/${seriesId}/characters/${id}`, {
                        method: "DELETE",
                    });
                    if (!res.ok) {
                        const data = await res.json();
                        throw new Error(data.error || "Failed to delete character");
                    }
                    toast.success("角色已删除");
                    await onRefresh();
                } catch (error) {
                    toast.error(error instanceof Error ? error.message : "删除角色失败");
                }
            },
        });
    };

    const handleDeleteLocation = (id: string) => {
        setDeleteConfirmation({
            open: true,
            title: "删除地点",
            message: "确定要删除这个地点吗？此操作无法撤销。",
            action: async () => {
                try {
                    const res = await fetch(`/api/series/${seriesId}/locations/${id}`, {
                        method: "DELETE",
                    });
                    if (!res.ok) {
                        const data = await res.json();
                        throw new Error(data.error || "Failed to delete location");
                    }
                    toast.success("地点已删除");
                    await onRefresh();
                } catch (error) {
                    toast.error(error instanceof Error ? error.message : "删除地点失败");
                }
            },
        });
    };

    const handleDeleteItem = (id: string) => {
        setDeleteConfirmation({
            open: true,
            title: "删除物品",
            message: "确定要删除这个物品吗？此操作无法撤销。",
            action: async () => {
                try {
                    const res = await fetch(`/api/series/${seriesId}/items/${id}`, {
                        method: "DELETE",
                    });
                    if (!res.ok) {
                        const data = await res.json();
                        throw new Error(data.error || "Failed to delete item");
                    }
                    toast.success("物品已删除");
                    await onRefresh();
                } catch (error) {
                    toast.error(error instanceof Error ? error.message : "删除物品失败");
                }
            },
        });
    };

    const DeleteResourceDialog = () => (
        <ConfirmDialog
            open={deleteConfirmation.open}
            onClose={() => setDeleteConfirmation((prev) => ({ ...prev, open: false }))}
            onConfirm={async () => {
                setIsDeleting(true);
                await deleteConfirmation.action();
                setIsDeleting(false);
                setDeleteConfirmation((prev) => ({ ...prev, open: false }));
            }}
            title={deleteConfirmation.title}
            message={deleteConfirmation.message}
            variant="destructive"
            isLoading={isDeleting}
            confirmText="删除"
            cancelText="取消"
        />
    );

    return {
        isAddingCharacter,
        isAddingLocation,
        isAddingItem,
        handleAddCharacter,
        handleAddLocation,
        handleAddItem,
        handleDeleteCharacter,
        handleDeleteLocation,
        handleDeleteItem,
        DeleteResourceDialog,
    };
}
