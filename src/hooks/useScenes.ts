import { useState, useCallback } from "react";
import { useToast } from "@/components/ui";
import type { Scene } from "@/types/project";

interface UseScenesOptions {
    projectId: string;
    initialScenes?: Scene[];
    onUpdate?: () => void;
}

export function useScenes({ projectId, initialScenes = [], onUpdate }: UseScenesOptions) {
    const toast = useToast();
    const [scenes, setScenes] = useState<Scene[]>(initialScenes);
    const [originalScenes, setOriginalScenes] = useState<Scene[]>(initialScenes);
    const [editingScene, setEditingScene] = useState<string | null>(null);
    const [savingScene, setSavingScene] = useState<string | null>(null);
    const [generatingSceneRef, setGeneratingSceneRef] = useState<string | null>(null);
    const [isBatchSceneGenerating, setIsBatchSceneGenerating] = useState(false);

    const handleSceneChange = useCallback((sceneId: string, field: string, value: string | null) => {
        setScenes((prev) =>
            prev.map((s) => (s.id === sceneId ? { ...s, [field]: value } : s))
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
            const res = await fetch(`/api/projects/${projectId}/scenes/${sceneId}`, {
                method: "PATCH",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({
                    description: scene.description,
                    mood: scene.mood,
                    setting: scene.setting,
                    evidenceRefs: scene.evidenceRefs ?? null,
                    evidenceNote: scene.evidenceNote ?? null,
                    sceneReason: scene.sceneReason ?? null,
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
    }, [scenes, projectId, toast]);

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
            scene.sceneReason !== original.sceneReason
        );
    }, [scenes, originalScenes]);

    const pollTask = useCallback(async (taskId: string, options?: { maxAttempts?: number }): Promise<boolean> => {
        let attempts = 0;
        const maxAttempts = options?.maxAttempts ?? 30; // 60 seconds

        while (attempts < maxAttempts) {
            try {
                // Call POST to trigger task processing and get results
                const res = await fetch(`/api/projects/${projectId}/tasks`, {
                    method: "POST",
                });

                if (res.ok) {
                    const data = await res.json();

                    // Check if our task is in the results (completed/failed in this tick)
                    const result = data.results?.find((r: { taskId: string }) => r.taskId === taskId);

                    if (result) {
                        if (result.status === "SUCCEEDED") {
                            return true;
                        } else if (result.status === "FAILED") {
                            throw new Error(result.error || "任务执行失败");
                        }
                    } else {
                        // Not finished yet or already finished previously?
                        // Double check status specifically if not in results
                        const taskRes = await fetch(`/api/projects/${projectId}/tasks?type=IMAGE_GENERATION`, { method: "GET" });
                        if (taskRes.ok) {
                            const taskData = await taskRes.json();
                            const task = taskData.tasks?.find((t: { id: string }) => t.id === taskId);
                            if (task) {
                                if (task.status === "SUCCEEDED") return true;
                                if (task.status === "FAILED") throw new Error(task.error || "Execution failed");
                            }
                        }
                    }
                }
            } catch (e) {
                console.warn("Polling error (retrying):", e);
                // Continue polling even if request fails (e.g. timeout)
                // The task might still be running on server
            }

            await new Promise(resolve => setTimeout(resolve, 2000));
            attempts++;
        }
        throw new Error("Task timeout");
    }, [projectId]);

    const handleGenerateSceneRef = useCallback(async (sceneId: string) => {
        setGeneratingSceneRef(sceneId);
        try {
            const res = await fetch(`/api/projects/${projectId}/scenes/${sceneId}/reference`, {
                method: "POST",
                headers: { "Content-Type": "application/json" },
            });

            if (!res.ok) {
                const data = await res.json();
                throw new Error(data.error || "生成失败");
            }

            const data = await res.json();

            // If we got a task ID (202 Accepted), poll for completion
            if (data.taskId) {
                // toast.info("任务已开始，请稍候..."); // Optional: let user know async
                await pollTask(data.taskId);

                // Fetch updated scene data (or entire scenes list)
                // Since this hook doesn't have a single-scene fetcher, we might trigger full update
                if (onUpdate) {
                    onUpdate();
                } else {
                    // Fallback: manually fetch scene
                    // Implementation detail: we rely on onUpdate (refetch) usually.
                    // But for good UX let's fetch list again if onUpdate is missing or just rely on parent.
                }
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
    }, [projectId, toast, onUpdate, pollTask]);

    const handleConfirmSceneRef = useCallback(async (sceneId: string) => {
        try {
            const res = await fetch(`/api/projects/${projectId}/scenes/${sceneId}/reference`, {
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
    }, [projectId, toast]);

    const handleBatchGenerateSceneRef = useCallback(async () => {
        const scenesToGenerate = scenes.filter(s => !s.referenceImage?.imageUrl);
        if (scenesToGenerate.length === 0) {
            toast.info("所有场景都已有母图");
            return;
        }

        setIsBatchSceneGenerating(true);
        let successCount = 0;
        let needsRefresh = false;
        const maxAttempts = Math.max(30, scenesToGenerate.length * 30);

        for (const scene of scenesToGenerate) {
            try {
                setGeneratingSceneRef(scene.id);
                const res = await fetch(`/api/projects/${projectId}/scenes/${scene.id}/reference`, {
                    method: "POST",
                    headers: { "Content-Type": "application/json" },
                });

                if (res.ok) {
                    const data = await res.json();
                    if (data.taskId) {
                        successCount++;
                        needsRefresh = true;
                        await pollTask(data.taskId, { maxAttempts });
                    } else {
                        successCount++;
                        if (data.referenceImage) {
                            setScenes(prev => prev.map(s =>
                                s.id === scene.id
                                    ? { ...s, referenceImage: data.referenceImage }
                                : s
                            ));
                        } else {
                            needsRefresh = true;
                        }
                    }
                }
            } catch (e) {
                console.error(`Failed to generate scene ref for ${scene.id}:`, e);
                // We don't toast here to avoid spamming, but we could add a status indicator
            }
        }

        setGeneratingSceneRef(null);
        setIsBatchSceneGenerating(false);
        if (needsRefresh) {
            onUpdate?.();
        }
        toast.success(`已生成 ${successCount}/${scenesToGenerate.length} 个场景母图`);
    }, [scenes, projectId, toast, onUpdate, pollTask, setScenes]);

    const handleBatchConfirmSceneRef = useCallback(async () => {
        const scenesToConfirm = scenes.filter(s => s.referenceImage?.imageUrl && !s.referenceImage?.isConfirmed);
        if (scenesToConfirm.length === 0) {
            toast.info("所有场景母图都已确认");
            return;
        }

        let successCount = 0;
        for (const scene of scenesToConfirm) {
            try {
                const res = await fetch(`/api/projects/${projectId}/scenes/${scene.id}/reference`, {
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
    }, [scenes, projectId, toast]);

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
