"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { useToast } from "@/components/ui/Toast";
import { ConfirmDialog } from "@/components/ui/ConfirmDialog";
import { apiPost, apiDelete } from "@/lib/utils/apiClient";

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
            const result = await apiPost<{ id: string; name: string }>(`/api/series/${seriesId}/characters`, {
                name: name.trim(),
                appearance: "待补充",
                clothing: "待补充",
                colors: "#000000",
            });
            if (!result.success || !result.data) {
                throw new Error(result.error || "Failed to add character");
            }
            const newChar = result.data;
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
            const result = await apiPost<{ id: string }>(`/api/series/${seriesId}/locations`, {
                name: name.trim(),
            });
            if (!result.success || !result.data) {
                throw new Error(result.error || "Failed to add location");
            }
            const newLoc = result.data;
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
            const result = await apiPost<{ id: string }>(`/api/series/${seriesId}/items`, {
                name: name.trim(),
            });
            if (!result.success || !result.data) {
                throw new Error(result.error || "Failed to add item");
            }
            const newItem = result.data;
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
                    const result = await apiDelete(`/api/series/${seriesId}/characters/${id}`);
                    if (!result.success) {
                        throw new Error(result.error || "Failed to delete character");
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
                    const result = await apiDelete(`/api/series/${seriesId}/locations/${id}`);
                    if (!result.success) {
                        throw new Error(result.error || "Failed to delete location");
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
                    const result = await apiDelete(`/api/series/${seriesId}/items/${id}`);
                    if (!result.success) {
                        throw new Error(result.error || "Failed to delete item");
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
