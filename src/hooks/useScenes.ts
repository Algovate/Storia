import { useState, useCallback, useEffect, useRef } from "react";
import { useToast } from "@/components/ui";
import { useAsyncTaskWaiter } from "@/hooks/useAsyncTaskWaiter";
import type { Scene } from "@/types/episode";
import { apiPatch, apiPost } from "@/lib/utils/apiClient";

interface UseScenesOptions {
    episodeId: string;
    initialScenes?: Scene[];
    onUpdate?: () => void;
    setTaskLastUpdate?: React.Dispatch<React.SetStateAction<number>>;
}

/**
 * Deep equality check for scenes array
 * Compares scenes by their IDs and key properties to avoid unnecessary updates
 */
function scenesEqual(a: Scene[], b: Scene[]): boolean {
    if (a.length !== b.length) return false;
    return a.every((sceneA, index) => {
        const sceneB = b[index];
        if (!sceneB || sceneA.id !== sceneB.id) return false;
        // Compare key properties that would indicate a meaningful change
        return (
            sceneA.description === sceneB.description &&
            sceneA.mood === sceneB.mood &&
            sceneA.episodeLocationId === sceneB.episodeLocationId &&
            sceneA.referenceImage?.imageUrl === sceneB.referenceImage?.imageUrl
        );
    });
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

    // Track previous initialScenes to avoid unnecessary updates
    const prevInitialScenesRef = useRef<Scene[]>(initialScenes);

    // Sync initialScenes changes to state (e.g., after image generation completes)
    useEffect(() => {
        // Only sync when not editing to avoid overwriting user's changes
        // Also check if scenes actually changed to prevent infinite loops
        if (!editingScene && initialScenes && !scenesEqual(prevInitialScenesRef.current, initialScenes)) {
            setScenes(initialScenes);
            setOriginalScenes(initialScenes);
            prevInitialScenesRef.current = initialScenes;
        }
    }, [initialScenes, editingScene]);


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
            const result = await apiPatch<Scene>(
                `/api/episodes/${episodeId}/scenes/${sceneId}`,
                {
                    description: scene.description,
                    mood: scene.mood,
                    // setting removed - location information is now in EpisodeLocation
                    evidenceRefs: scene.evidenceRefs ?? null,
                    evidenceNote: scene.evidenceNote ?? null,
                    sceneReason: scene.sceneReason ?? null,
                    episodeLocationId: scene.episodeLocationId ?? null,
                }
            );

            if (!result.success || !result.data) {
                throw new Error(result.error || "保存失败");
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
            // setting removed - location information is now in EpisodeLocation
            scene.evidenceRefs !== original.evidenceRefs ||
            scene.evidenceNote !== original.evidenceNote ||
            scene.sceneReason !== original.sceneReason ||
            scene.episodeLocationId !== original.episodeLocationId
        );
    }, [scenes, originalScenes]);

    const handleGenerateSceneRef = useCallback(async (sceneId: string) => {
        setGeneratingSceneRef(sceneId);
        try {
            const result = await apiPost<{ taskId?: string }>(
                `/api/episodes/${episodeId}/scenes/${sceneId}/reference`,
                {}
            );

            if (!result.success) {
                throw new Error(result.error || "生成失败");
            }

            const data = result.data || {};

            // If we got a task ID (202 Accepted), wait via WebSocket
            if (data.taskId) {
                toast.info("正在生成场景母图...");
                if (setTaskLastUpdate) setTaskLastUpdate(Date.now());
                await waitForTask(data.taskId);
                onUpdate?.();
                toast.success("场景母图生成成功");
            } else {
                throw new Error("场景母图生成未返回任务 ID");
            }

        } catch (err) {
            let message = err instanceof Error ? err.message : "生成场景母图失败";
            if (message.includes("Failed to fetch") || message.includes("Request cancelled")) {
                message = "请求超时，请稍后重试";
            }
            toast.error(message);
        } finally {
            setGeneratingSceneRef(null);
        }
    }, [episodeId, toast, onUpdate, waitForTask, setTaskLastUpdate]);

    const handleDryRunSceneRef = useCallback(async (sceneId: string): Promise<{ prompt?: string; referenceImages?: Array<{ data: string; mimeType?: string; label?: string }>; inputs?: Record<string, unknown>; error?: string } | null> => {
        try {
            const result = await apiPost<{ dryRun?: boolean; prompt?: string; referenceImages?: Array<{ data: string; mimeType?: string; label?: string }>; inputs?: Record<string, unknown> }>(
                `/api/episodes/${episodeId}/scenes/${sceneId}/reference`,
                { dryRun: true }
            );

            if (!result.success) {
                return { error: result.error || "预览失败" };
            }

            const data = result.data || {};
            return {
                prompt: data.prompt,
                referenceImages: data.referenceImages,
                inputs: data.inputs,
            };
        } catch (err) {
            const message = err instanceof Error ? err.message : "预览失败";
            return { error: message };
        }
    }, [episodeId]);

    const handleConfirmSceneRef = useCallback(async (sceneId: string) => {
        try {
            const result = await apiPatch(
                `/api/episodes/${episodeId}/scenes/${sceneId}/reference`,
                { isConfirmed: true }
            );

            if (!result.success) {
                throw new Error(result.error || "确认失败");
            }

            onUpdate?.();
            toast.success("场景母图已确认");
        } catch {
            toast.error("确认场景母图失败");
        }
    }, [episodeId, toast, onUpdate]);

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
                const result = await apiPost<{ taskId?: string }>(
                    `/api/episodes/${episodeId}/scenes/${scene.id}/reference`,
                    {}
                );

                if (result.success && result.data?.taskId) {
                    taskPromises.push(
                        waitForTask(result.data.taskId)
                            .catch(() => { /* Continue */ })
                    );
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
        const scenesToConfirm = scenes.filter(s => s.referenceImage?.imageUrl);
        if (scenesToConfirm.length === 0) {
            toast.info("所有场景母图都已确认");
            return;
        }

        let successCount = 0;
        for (const scene of scenesToConfirm) {
            try {
                const result = await apiPatch(
                    `/api/episodes/${episodeId}/scenes/${scene.id}/reference`,
                    { isConfirmed: true }
                );

                if (result.success) {
                    successCount++;
                }
            } catch (e) {
                console.error(`Failed to confirm scene ref for ${scene.id}:`, e);
            }
        }

        onUpdate?.();
        toast.success(`已确认 ${successCount}/${scenesToConfirm.length} 个场景母图`);
    }, [scenes, episodeId, toast, onUpdate]);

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
        handleDryRunSceneRef,
        handleConfirmSceneRef,
        handleBatchGenerateSceneRef,
        handleBatchConfirmSceneRef,
    };
}
