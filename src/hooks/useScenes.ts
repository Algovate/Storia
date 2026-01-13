import { useState, useCallback } from "react";
import { useToast } from "@/components/ui";
import { useAsyncTaskWaiter } from "@/hooks/useAsyncTaskWaiter";
import type { Scene } from "@/types/episode";

interface UseScenesOptions {
    episodeId: string;
    initialScenes?: Scene[];
    onUpdate?: () => void;
    setTaskLastUpdate?: React.Dispatch<React.SetStateAction<number>>;
}

export function useScenes({ episodeId, initialScenes = [], onUpdate, setTaskLastUpdate }: UseScenesOptions) {
    const toast = useToast();
    const [scenes, setScenes] = useState<Scene[]>(initialScenes);
    const [originalScenes, setOriginalScenes] = useState<Scene[]>(initialScenes);
    const [editingScene, setEditingScene] = useState<string | null>(null);
    const [savingScene, setSavingScene] = useState<string | null>(null);
    const [generatingSceneRef, setGeneratingSceneRef] = useState<string | null>(null);
    const [isBatchSceneGenerating, setIsBatchSceneGenerating] = useState(false);

    // Use shared async task waiter hook with 3 minute timeout for scenes
    const { waitForTask } = useAsyncTaskWaiter({ episodeId, timeoutMs: 180000 });


    const handleSceneChange = useCallback((sceneId: string, field: string | Partial<Scene>, value?: string | null) => {
        setScenes((prev) =>
            prev.map((s) => {
                if (s.id !== sceneId) return s;
                if (typeof field === "object") {
                    return { ...s, ...field };
                }
                return { ...s, [field]: value };
            })
        );
    }, []);

    const handleCancelEdit = useCallback(() => {
        if (!editingScene) {
            return;
        }
        const original = originalScenes.find((s) => s.id === editingScene);
        if (original) {
            setScenes((prev) => prev.map((s) => (s.id === editingScene ? original : s)));
        }
        setEditingScene(null);
    }, [editingScene, originalScenes]);

    const handleSaveScene = useCallback(async (sceneId: string) => {
        const scene = scenes.find((s) => s.id === sceneId);
        if (!scene) return;

        setSavingScene(sceneId);
        try {
            const res = await fetch(`/api/episodes/${episodeId}/scenes/${sceneId}`, {
                method: "PATCH",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({
                    description: scene.description,
                    mood: scene.mood,
                    setting: scene.setting,
                    evidenceRefs: scene.evidenceRefs ?? null,
                    evidenceNote: scene.evidenceNote ?? null,
                    sceneReason: scene.sceneReason ?? null,
                    episodeLocationId: scene.episodeLocationId ?? null,
                }),
            });

            if (!res.ok) {
                throw new Error("保存失败");
            }

            setOriginalScenes((prev) => prev.map((s) => (s.id === sceneId ? { ...scene } : s)));
            setEditingScene(null);
            toast.success("场景已保存");
        } catch {
            toast.error("保存场景失败");
        } finally {
            setSavingScene(null);
        }
    }, [scenes, episodeId, toast]);

    const hasSceneChanges = useCallback((sceneId: string): boolean => {
        const scene = scenes.find((s) => s.id === sceneId);
        const original = originalScenes.find((s) => s.id === sceneId);
        if (!scene || !original) return false;
        return (
            scene.description !== original.description ||
            scene.mood !== original.mood ||
            scene.setting !== original.setting ||
            scene.evidenceRefs !== original.evidenceRefs ||
            scene.evidenceNote !== original.evidenceNote ||
            scene.sceneReason !== original.sceneReason ||
            scene.episodeLocationId !== original.episodeLocationId
        );
    }, [scenes, originalScenes]);

    const handleGenerateSceneRef = useCallback(async (sceneId: string) => {
        setGeneratingSceneRef(sceneId);
        try {
            const res = await fetch(`/api/episodes/${episodeId}/scenes/${sceneId}/reference`, {
                method: "POST",
                headers: { "Content-Type": "application/json" },
            });

            if (!res.ok) {
                const data = await res.json();
                throw new Error(data.error || "生成失败");
            }

            const data = await res.json();

            // If we got a task ID (202 Accepted), wait via WebSocket
            if (data.taskId) {
                toast.info("正在生成场景母图...");
                if (setTaskLastUpdate) setTaskLastUpdate(Date.now());
                await waitForTask(data.taskId);
                onUpdate?.();
                toast.success("场景母图生成成功");
            } else {
                // Backward compatibility (if synchronous) or immediate success
                onUpdate?.();
                toast.success("场景母图生成成功");
            }

        } catch (err) {
            let message = err instanceof Error ? err.message : "生成场景母图失败";
            if (message.includes("Failed to fetch")) {
                message = "请求超时，请稍后重试";
            }
            toast.error(message);
        } finally {
            setGeneratingSceneRef(null);
        }
    }, [episodeId, toast, onUpdate, waitForTask, setTaskLastUpdate]);

    const handleConfirmSceneRef = useCallback(async (sceneId: string) => {
        try {
            const res = await fetch(`/api/episodes/${episodeId}/scenes/${sceneId}/reference`, {
                method: "PATCH",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ isConfirmed: true }),
            });

            if (!res.ok) {
                throw new Error("确认失败");
            }

            setScenes((prev) =>
                prev.map((s) =>
                    s.id === sceneId && s.referenceImage
                        ? { ...s, referenceImage: { ...s.referenceImage, isConfirmed: true } }
                        : s
                )
            );
            toast.success("场景母图已确认");
        } catch {
            toast.error("确认场景母图失败");
        }
    }, [episodeId, toast]);

    const handleBatchGenerateSceneRef = useCallback(async () => {
        const scenesToGenerate = scenes.filter(s => !s.referenceImage?.imageUrl);
        if (scenesToGenerate.length === 0) {
            toast.info("所有场景都已有母图");
            return;
        }

        setIsBatchSceneGenerating(true);
        const taskPromises: Promise<void>[] = [];

        for (const scene of scenesToGenerate) {
            try {
                setGeneratingSceneRef(scene.id);
                const res = await fetch(`/api/episodes/${episodeId}/scenes/${scene.id}/reference`, {
                    method: "POST",
                    headers: { "Content-Type": "application/json" },
                });

                if (res.ok || res.status === 202) {
                    const data = await res.json();
                    if (data.taskId) {
                        taskPromises.push(
                            waitForTask(data.taskId)
                                .catch(() => { /* Continue */ })
                        );
                    }
                }
            } catch (e) {
                console.error(`Failed to generate scene ref for ${scene.id}:`, e);
            }
        }

        toast.info(`正在生成 ${taskPromises.length} 个场景母图...`);
        if (setTaskLastUpdate && taskPromises.length > 0) setTaskLastUpdate(Date.now());

        // Wait for all tasks to complete
        const results = await Promise.allSettled(taskPromises);
        const successCount = results.filter(r => r.status === "fulfilled").length;

        setGeneratingSceneRef(null);
        setIsBatchSceneGenerating(false);
        onUpdate?.();
        toast.success(`已生成 ${successCount}/${scenesToGenerate.length} 个场景母图`);
    }, [scenes, episodeId, toast, onUpdate, waitForTask, setTaskLastUpdate]);

    const handleBatchConfirmSceneRef = useCallback(async () => {
        const scenesToConfirm = scenes.filter(s => s.referenceImage?.imageUrl && !s.referenceImage?.isConfirmed);
        if (scenesToConfirm.length === 0) {
            toast.info("所有场景母图都已确认");
            return;
        }

        let successCount = 0;
        for (const scene of scenesToConfirm) {
            try {
                const res = await fetch(`/api/episodes/${episodeId}/scenes/${scene.id}/reference`, {
                    method: "PATCH",
                    headers: { "Content-Type": "application/json" },
                    body: JSON.stringify({ isConfirmed: true }),
                });

                if (res.ok) {
                    successCount++;
                }
            } catch (e) {
                console.error(`Failed to confirm scene ref for ${scene.id}:`, e);
            }
        }

        setScenes(prev => prev.map(s =>
            s.referenceImage?.imageUrl
                ? { ...s, referenceImage: { ...s.referenceImage, isConfirmed: true } }
                : s
        ));
        toast.success(`已确认 ${successCount}/${scenesToConfirm.length} 个场景母图`);
    }, [scenes, episodeId, toast]);

    const badge = scenes.length > 0 ? `${scenes.length} 个场景` : undefined;

    return {
        scenes,
        setScenes,
        originalScenes,
        setOriginalScenes,
        editingScene,
        setEditingScene,
        savingScene,
        generatingSceneRef,
        isBatchSceneGenerating,
        badge,
        handleSceneChange,
        handleCancelEdit,
        handleSaveScene,
        hasSceneChanges,
        handleGenerateSceneRef,
        handleConfirmSceneRef,
        handleBatchGenerateSceneRef,
        handleBatchConfirmSceneRef,
    };
}
