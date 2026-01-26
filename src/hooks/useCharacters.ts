import { useState, useCallback, useEffect, useRef } from "react";
import { useToast } from "@/components/ui";
import { useAsyncTaskWaiter } from "@/hooks/useAsyncTaskWaiter";
import type { Character } from "@/types/episode";
import { apiPost, apiPatch, apiDelete } from "@/lib/utils/apiClient";

interface UseCharactersOptions {
    episodeId: string;
    initialCharacters?: Character[];
    onUpdate?: () => void;
    setTaskLastUpdate?: React.Dispatch<React.SetStateAction<number>>;
}

/** Latest reference image (by createdAt), used for equality and thumbnail. */
function latestRefImage(char: Character): { id: string; imageUrl?: string | null } | null {
    const imgs = char.referenceImages;
    if (!imgs?.length) return null;
    const sorted = [...imgs].sort((x, y) => new Date(y.createdAt).getTime() - new Date(x.createdAt).getTime());
    const latest = sorted[0];
    return latest ? { id: latest.id, imageUrl: latest.imageUrl ?? latest.thumbnailUrl } : null;
}

/**
 * Deep equality check for characters array
 * Compares characters by their IDs and key properties to avoid unnecessary updates.
 * Must include referenceImages (母图) so that new thumbnails trigger a state sync.
 */
function charactersEqual(a: Character[], b: Character[]): boolean {
    if (a.length !== b.length) return false;
    return a.every((charA, index) => {
        const charB = b[index];
        if (!charB || charA.id !== charB.id) return false;
        const hasConfirmedImageA = charA.referenceImages?.some(img => img.isConfirmed) ?? false;
        const hasConfirmedImageB = charB.referenceImages?.some(img => img.isConfirmed) ?? false;
        const latestA = latestRefImage(charA);
        const latestB = latestRefImage(charB);
        const refImageMatch = (latestA?.id === latestB?.id) && (latestA?.imageUrl === latestB?.imageUrl);
        return (
            charA.name === charB.name &&
            charA.appearance === charB.appearance &&
            charA.clothing === charB.clothing &&
            charA.colors === charB.colors &&
            hasConfirmedImageA === hasConfirmedImageB &&
            refImageMatch
        );
    });
}

export function useCharacters({ episodeId, initialCharacters = [], onUpdate, setTaskLastUpdate }: UseCharactersOptions) {
    const toast = useToast();
    const [characters, setCharacters] = useState<Character[]>(initialCharacters);
    const [generatingRef, setGeneratingRef] = useState<string | null>(null);
    const [isBatchGenerating, setIsBatchGenerating] = useState(false);

    // Use shared async task waiter hook
    const { waitForTask } = useAsyncTaskWaiter({ episodeId });

    // Track previous initialCharacters to avoid unnecessary updates
    const prevInitialCharactersRef = useRef<Character[]>(initialCharacters);

    // Sync initialCharacters changes to state (e.g., after episode data loads)
    useEffect(() => {
        // Check if characters actually changed to prevent unnecessary updates
        if (initialCharacters && !charactersEqual(prevInitialCharactersRef.current, initialCharacters)) {
            setCharacters(initialCharacters);
            prevInitialCharactersRef.current = initialCharacters;
        }
    }, [initialCharacters]);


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

            const result = await apiPost<{ taskId?: string; panelsCleared?: number; warning?: string }>(
                `/api/episodes/${episodeId}/characters/${characterId}/reference`,
                requestBody
            );

            if (!result.success) {
                throw new Error(result.error || "生成失败");
            }

            const data = result.data || {};

            // Handle async task response (202)
            if (result.status === 202 && data.taskId) {
                toast.info("正在生成角色母图...");
                if (setTaskLastUpdate) setTaskLastUpdate(Date.now());
                await waitForTask(data.taskId);
                onUpdate?.();
                toast.success("角色母图生成成功");
            } else {
                // Legacy sync response handling
                onUpdate?.();
                if (data.panelsCleared && data.panelsCleared > 0) {
                    toast.warning(data.warning || `已清除 ${data.panelsCleared} 个已生成的分镜图像`);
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
            const result = await apiPatch(
                `/api/episodes/${episodeId}/characters/${characterId}/reference`,
                { isConfirmed: true, imageId }
            );

            if (!result.success) {
                throw new Error(result.error || "确认失败");
            }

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
                const result = await apiPost<{ taskId?: string }>(
                    `/api/episodes/${episodeId}/characters/${character.id}/reference`,
                    { regenerate: false }
                );

                if (result.success && result.data?.taskId) {
                    taskPromises.push(
                        waitForTask(result.data.taskId)
                            .then(() => { onUpdate?.(); })
                            .catch(() => { /* Continue */ })
                    );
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
                apiDelete(`/api/episodes/${episodeId}/characters/${characterId}/reference?imageId=${img.id}`)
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
            const result = await apiDelete(
                `/api/episodes/${episodeId}/characters/${characterId}/reference?imageId=${imageId}`
            );

            if (!result.success) {
                throw new Error(result.error || "删除失败");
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
                const result = await apiPatch(
                    `/api/episodes/${episodeId}/characters/${character.id}/reference`,
                    { isConfirmed: true }
                );

                if (result.success) {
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
            const result = await apiPatch<Character>(
                `/api/episodes/${episodeId}/characters/${characterId}`,
                updates
            );

            if (!result.success || !result.data) {
                throw new Error(result.error || "更新失败");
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
            const result = await apiPost<Character | { data: Character }>(
                `/api/episodes/${episodeId}/characters`,
                {
                    name,
                    referenceImageUrl: referenceImageUrl || undefined,
                }
            );

            if (!result.success || !result.data) {
                throw new Error(result.error || "创建失败");
            }

            const newCharacter = result.data;

            // The backend returns the character object directly (successResponse wraps it in JSON)
            if ('id' in newCharacter && newCharacter.id) {
                setCharacters((prev) => [...prev, newCharacter as Character]);
                toast.success(`已添加角色「${(newCharacter as Character).name}」`);
                onUpdate?.(); // Trigger external refresh if needed
            } else if ('data' in newCharacter && newCharacter.data) {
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
            const result = await apiDelete(
                `/api/episodes/${episodeId}/characters/${characterId}`
            );

            if (!result.success) {
                let errorMessage = result.error || "删除角色失败";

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
