import { useState, useCallback } from "react";
import { useToast } from "@/components/ui";
import { useAsyncTaskWaiter } from "@/hooks/useAsyncTaskWaiter";
import type { Character } from "@/types/episode";

interface UseCharactersOptions {
    episodeId: string;
    initialCharacters?: Character[];
    onUpdate?: () => void;
    setTaskLastUpdate?: React.Dispatch<React.SetStateAction<number>>;
}

export function useCharacters({ episodeId, initialCharacters = [], onUpdate, setTaskLastUpdate }: UseCharactersOptions) {
    const toast = useToast();
    const [characters, setCharacters] = useState<Character[]>(initialCharacters);
    const [generatingRef, setGeneratingRef] = useState<string | null>(null);
    const [isBatchGenerating, setIsBatchGenerating] = useState(false);

    // Use shared async task waiter hook
    const { waitForTask } = useAsyncTaskWaiter({ episodeId });


    const handleGenerateReference = useCallback(async (characterId: string, appearanceData?: { appearance?: string; clothing?: string; colors?: string; characterName?: string }) => {
        setGeneratingRef(characterId);
        try {
            // Get current character data from state to ensure we use the latest appearance
            const character = characters.find(c => c.id === characterId);

            // Prepare request body with latest appearance data if available
            const requestBody: { regenerate?: boolean; appearance?: string; clothing?: string; colors?: string; characterName?: string } = {
                regenerate: true,
            };

            // If appearance data is explicitly provided, use it (for unsaved edits)
            if (appearanceData) {
                if (appearanceData.appearance !== undefined) requestBody.appearance = appearanceData.appearance;
                if (appearanceData.clothing !== undefined) requestBody.clothing = appearanceData.clothing;
                if (appearanceData.colors !== undefined) requestBody.colors = appearanceData.colors;
                if (appearanceData.characterName !== undefined) requestBody.characterName = appearanceData.characterName;
            } else if (character) {
                // Otherwise, use current character data from state (which should be up-to-date after save)
                requestBody.appearance = character.appearance;
                requestBody.clothing = character.clothing;
                requestBody.colors = character.colors;
                requestBody.characterName = character.name;
            }

            const res = await fetch(`/api/episodes/${episodeId}/characters/${characterId}/reference`, {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify(requestBody),
            });

            if (!res.ok) {
                const data = await res.json();
                throw new Error(data.error || "生成失败");
            }

            const result = await res.json();

            // Handle async task response (202)
            if (res.status === 202 && result.taskId) {
                toast.info("正在生成角色母图...");
                if (setTaskLastUpdate) setTaskLastUpdate(Date.now());
                await waitForTask(result.taskId);
                onUpdate?.();
                toast.success("角色母图生成成功");
            } else {
                // Legacy sync response handling
                onUpdate?.();
                if (result.panelsCleared > 0) {
                    toast.warning(result.warning || `已清除 ${result.panelsCleared} 个已生成的分镜图像`);
                } else {
                    toast.success("角色母图生成成功");
                }
            }
        } catch (err) {
            toast.error(err instanceof Error ? err.message : "生成失败");
        } finally {
            setGeneratingRef(null);
        }
    }, [episodeId, toast, onUpdate, waitForTask, setTaskLastUpdate, characters]);

    const handleConfirmReference = useCallback(async (characterId: string, imageId?: string) => {
        try {
            await fetch(`/api/episodes/${episodeId}/characters/${characterId}/reference`, {
                method: "PATCH",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ isConfirmed: true, imageId }),
            });
            onUpdate?.();
            toast.success("角色已确认");
        } catch {
            toast.error("确认失败");
        }
    }, [episodeId, toast, onUpdate]);

    const handleBatchGenerate = useCallback(async () => {
        const needsGeneration = characters.filter((c) => !c.referenceImages || c.referenceImages.length === 0);

        if (needsGeneration.length === 0) {
            toast.info("所有角色都已生成母图");
            return;
        }

        setIsBatchGenerating(true);
        const taskPromises: Promise<void>[] = [];

        // Create tasks for all characters
        for (const character of needsGeneration) {
            try {
                const res = await fetch(`/api/episodes/${episodeId}/characters/${character.id}/reference`, {
                    method: "POST",
                    headers: { "Content-Type": "application/json" },
                    body: JSON.stringify({ regenerate: false }),
                });

                if (res.ok || res.status === 202) {
                    const result = await res.json();
                    if (result.taskId) {
                        taskPromises.push(
                            waitForTask(result.taskId)
                                .then(() => { onUpdate?.(); })
                                .catch(() => { /* Continue */ })
                        );
                    }
                }
            } catch {
                // Continue with next
            }
        }

        toast.info(`正在生成 ${taskPromises.length} 个角色母图...`);
        if (setTaskLastUpdate && taskPromises.length > 0) setTaskLastUpdate(Date.now());

        // Wait for all tasks to complete
        const results = await Promise.allSettled(taskPromises);
        const successCount = results.filter(r => r.status === "fulfilled").length;

        setIsBatchGenerating(false);
        toast.success(`批量生成完成！成功 ${successCount} 个`);
    }, [characters, episodeId, toast, onUpdate, waitForTask, setTaskLastUpdate]);

    const handleRevertToConfirmed = useCallback(async (characterId: string) => {
        try {
            // Find the character
            const character = characters.find(c => c.id === characterId);
            if (!character?.referenceImages) {
                toast.error("未找到角色图像");
                return;
            }

            // Find unconfirmed images
            const unconfirmedImages = character.referenceImages.filter(img => !img.isConfirmed);
            if (unconfirmedImages.length === 0) {
                toast.info("没有待删除的未确认图像");
                return;
            }

            // Delete all unconfirmed images
            const deletePromises = unconfirmedImages.map(img =>
                fetch(`/api/episodes/${episodeId}/characters/${characterId}/reference?imageId=${img.id}`, {
                    method: "DELETE",
                })
            );

            await Promise.all(deletePromises);
            onUpdate?.();
            toast.success("已恢复到上次确认的版本");
        } catch (err) {
            toast.error(err instanceof Error ? err.message : "恢复失败");
        }
    }, [characters, episodeId, toast, onUpdate]);

    const handleDeleteImage = useCallback(async (characterId: string, imageId: string) => {
        try {
            const res = await fetch(`/api/episodes/${episodeId}/characters/${characterId}/reference?imageId=${imageId}`, {
                method: "DELETE",
            });

            if (!res.ok) {
                const data = await res.json();
                throw new Error(data.error || "删除失败");
            }

            onUpdate?.();
            toast.success("图像已删除");
        } catch (err) {
            toast.error(err instanceof Error ? err.message : "删除图像失败");
        }
    }, [episodeId, toast, onUpdate]);

    const handleBatchConfirm = useCallback(async () => {
        const needsConfirm = characters.filter((c) =>
            c.referenceImages &&
            c.referenceImages.length > 0 &&
            !c.referenceImages.some(img => img.isConfirmed)
        );

        if (needsConfirm.length === 0) {
            toast.info("所有角色都已确认");
            return;
        }

        let successCount = 0;

        for (const character of needsConfirm) {
            try {
                const res = await fetch(`/api/episodes/${episodeId}/characters/${character.id}/reference`, {
                    method: "PATCH",
                    headers: { "Content-Type": "application/json" },
                    body: JSON.stringify({ isConfirmed: true }),
                });

                if (res.ok) {
                    successCount++;
                }
            } catch {
                // Continue
            }
        }

        onUpdate?.();
        toast.success(`批量确认完成！成功 ${successCount} 个`);
    }, [characters, episodeId, toast, onUpdate]);

    const handleCharacterUpdate = useCallback(async (characterId: string, updates: Partial<Character>) => {
        try {
            const res = await fetch(`/api/episodes/${episodeId}/characters/${characterId}`, {
                method: "PATCH",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify(updates),
            });

            if (!res.ok) {
                const data = await res.json();
                throw new Error(data.error || "更新失败");
            }

            setCharacters((prev) =>
                prev.map((c) => (c.id === characterId ? { ...c, ...updates } : c))
            );
            toast.success("角色信息已更新");
        } catch (err) {
            toast.error(err instanceof Error ? err.message : "更新角色信息失败");
        }
    }, [episodeId, toast]);

    const handleAddCharacter = useCallback(async (characterName?: string, referenceImageUrl?: string) => {
        const name = characterName?.trim() || "新角色";
        try {
            const res = await fetch(`/api/episodes/${episodeId}/characters`, {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({
                    name,
                    referenceImageUrl: referenceImageUrl || undefined,
                }),
            });

            if (!res.ok) {
                const data = await res.json();
                throw new Error(data.error || "创建失败");
            }

            const newCharacter = await res.json();

            // The backend returns the character object directly (successResponse wraps it in JSON)
            if (newCharacter && newCharacter.id) {
                setCharacters((prev) => [...prev, newCharacter]);
                toast.success(`已添加角色「${newCharacter.name}」`);
                onUpdate?.(); // Trigger external refresh if needed
            } else if (newCharacter.data) {
                // Fallback if structure changes
                setCharacters((prev) => [...prev, newCharacter.data]);
                toast.success(`已添加角色「${newCharacter.data.name}」`);
                onUpdate?.();
            }

        } catch (err) {
            toast.error(err instanceof Error ? err.message : "创建失败");
        }
    }, [episodeId, toast, onUpdate]);

    const handleDeleteCharacter = useCallback(async (characterId: string) => {
        try {
            const res = await fetch(`/api/episodes/${episodeId}/characters/${characterId}`, {
                method: "DELETE",
            });

            if (!res.ok) {
                const data = await res.json();
                let errorMessage = data.error || "删除角色失败";

                // 转换为友好的中文错误提示
                if (errorMessage.includes("referenced by") || errorMessage.includes("in use") || errorMessage.includes("panels")) {
                    errorMessage = "无法删除：该角色正在被分镜使用中。请先移除相关引用后再删除。";
                }

                throw new Error(errorMessage);
            }

            setCharacters((prev) => prev.filter((c) => c.id !== characterId));
            toast.success("角色已删除");
            onUpdate?.();
        } catch (err) {
            toast.error(err instanceof Error ? err.message : "删除角色失败");
            throw err;
        }
    }, [episodeId, toast, onUpdate]);

    const allConfirmed = characters.length > 0 && characters.every((c) => c.referenceImages?.some((img) => img.isConfirmed));
    const confirmedCount = characters.filter((c) => c.referenceImages?.some(img => img.isConfirmed)).length;
    const badge = characters.length > 0 ? `${confirmedCount}/${characters.length}` : undefined;

    return {
        characters,
        setCharacters,
        generatingRef,
        isBatchGenerating,
        allConfirmed,
        badge,
        handleGenerateReference,
        handleConfirmReference,
        handleBatchGenerate,
        handleBatchConfirm,
        handleCharacterUpdate,
        handleAddCharacter,
        handleRevertToConfirmed,
        handleDeleteImage,
        handleDeleteCharacter,
    };
}
