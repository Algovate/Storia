import { useState, useCallback } from "react";
import { useToast } from "@/components/ui";
import type { Character } from "@/types/project";

interface UseCharactersOptions {
    projectId: string;
    initialCharacters?: Character[];
    onUpdate?: () => void;
}

export function useCharacters({ projectId, initialCharacters = [], onUpdate }: UseCharactersOptions) {
    const toast = useToast();
    const [characters, setCharacters] = useState<Character[]>(initialCharacters);
    const [generatingRef, setGeneratingRef] = useState<string | null>(null);
    const [isBatchGenerating, setIsBatchGenerating] = useState(false);

    const handleGenerateReference = useCallback(async (characterId: string) => {
        setGeneratingRef(characterId);
        try {
            const res = await fetch(`/api/projects/${projectId}/characters/${characterId}/reference`, {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ regenerate: true }),
            });

            if (!res.ok) {
                const data = await res.json();
                throw new Error(data.error || "生成失败");
            }

            const result = await res.json();
            onUpdate?.();

            if (result.panelsCleared > 0) {
                toast.warning(result.warning || `已清除 ${result.panelsCleared} 个已生成的分镜图像`);
            } else {
                toast.success("角色母图生成成功");
            }
        } catch (err) {
            toast.error(err instanceof Error ? err.message : "生成失败");
        } finally {
            setGeneratingRef(null);
        }
    }, [projectId, toast, onUpdate]);

    const handleConfirmReference = useCallback(async (characterId: string) => {
        try {
            await fetch(`/api/projects/${projectId}/characters/${characterId}/reference`, {
                method: "PATCH",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ isConfirmed: true }),
            });
            onUpdate?.();
            toast.success("角色已确认");
        } catch {
            toast.error("确认失败");
        }
    }, [projectId, toast, onUpdate]);

    const handleBatchGenerate = useCallback(async () => {
        const needsGeneration = characters.filter((c) => !c.referenceImage?.imageUrl);

        if (needsGeneration.length === 0) {
            toast.info("所有角色都已生成母图");
            return;
        }

        setIsBatchGenerating(true);
        let successCount = 0;

        for (const character of needsGeneration) {
            try {
                const res = await fetch(`/api/projects/${projectId}/characters/${character.id}/reference`, {
                    method: "POST",
                    headers: { "Content-Type": "application/json" },
                    body: JSON.stringify({ regenerate: false }),
                });

                if (res.ok) {
                    successCount++;
                }
            } catch {
                // Continue with next
            }
            onUpdate?.();
        }

        setIsBatchGenerating(false);
        toast.success(`批量生成完成！成功 ${successCount} 个`);
    }, [characters, projectId, toast, onUpdate]);

    const handleBatchConfirm = useCallback(async () => {
        const needsConfirm = characters.filter((c) => c.referenceImage?.imageUrl && !c.referenceImage?.isConfirmed);

        if (needsConfirm.length === 0) {
            toast.info("所有角色都已确认");
            return;
        }

        let successCount = 0;

        for (const character of needsConfirm) {
            try {
                const res = await fetch(`/api/projects/${projectId}/characters/${character.id}/reference`, {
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
    }, [characters, projectId, toast, onUpdate]);

    const handleCharacterUpdate = useCallback(async (characterId: string, updates: Partial<Character>) => {
        try {
            const res = await fetch(`/api/projects/${projectId}/characters/${characterId}`, {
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
    }, [projectId, toast]);

    const handleAddCharacter = useCallback(async (characterName?: string) => {
        const name = characterName?.trim() || "新角色";
        try {
            const res = await fetch(`/api/projects/${projectId}/characters`, {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ name }),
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
    }, [projectId, toast, onUpdate]);

    const allConfirmed = characters.length > 0 && characters.every((c) => c.referenceImage?.isConfirmed);
    const confirmedCount = characters.filter((c) => c.referenceImage?.isConfirmed).length;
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
    };
}
