import { useState, useCallback } from "react";
import type { Panel } from "@/types/episode";
import { useToast } from "@/components/ui";

interface UseDryRunProps {
    episodeId: string;
}

export function useDryRun({ episodeId }: UseDryRunProps) {
    const { error: toastError, success: toastSuccess } = useToast();
    const [isDryRunOpen, setIsDryRunOpen] = useState(false);
    const [dryRunData, setDryRunData] = useState<any>(null);
    const [isDryRunLoading, setIsDryRunLoading] = useState(false);
    const [currentPanel, setCurrentPanel] = useState<Panel | null>(null);
    const [dryRunType, setDryRunType] = useState<'image' | 'video' | 'grid_generation' | null>(null);
    const [videoModel, setVideoModel] = useState<string | undefined>(undefined);

    const handleDryRun = useCallback(async (
        panel: Panel,
        type: 'image' | 'video' | 'grid_generation',
        model?: string,
        existingData?: any
    ) => {
        if (!panel || !panel.episodeId) return;

        setCurrentPanel(panel);
        setDryRunType(type);
        setVideoModel(model);
        setIsDryRunOpen(true);

        if (existingData) {
            setDryRunData(existingData);
            setIsDryRunLoading(false);
            return;
        }

        setIsDryRunLoading(true);
        setDryRunData(null);

        try {
            let url = '';
            let body = {};

            if (type === 'image') {
                url = `/api/episodes/${panel.episodeId}/panels/generate`;
                body = {
                    panelId: panel.id,
                    dryRun: true
                };
            } else if (type === 'video') {
                url = `/api/episodes/${panel.episodeId}/shots/generate`;
                body = {
                    panelId: panel.id,
                    dryRun: true,
                    model: model
                };
            } else if (type === 'grid_generation') {
                // If no existing data provided, we normally wouldn't be here or would need to fetch
                // But typically grid generation dry run result is passed in.
                setIsDryRunLoading(false);
                return;
            }

            const res = await fetch(url, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(body)
            });

            if (!res.ok) {
                const err = await res.json();
                throw new Error(err.error || 'Dry run failed');
            }

            const data = await res.json();

            // DEBUG: Log the dry run response
            console.log('[DryRun] API Response:', data);
            console.log('[DryRun] Metadata:', data.metadata);
            console.log('[DryRun] MediaType:', data.mediaType);

            // Normalize result for Dialog
            if (type === 'video' && data.results && data.results[0]) {
                setDryRunData(data.results[0]);
            } else {
                setDryRunData(data);
            }

        } catch (error) {
            console.error("Dry run error:", error);
            setDryRunData({ error: (error as Error).message });
            toastError("Dry Run Failed: " + (error as Error).message);
        } finally {
            setIsDryRunLoading(false);
        }
    }, [toastError]);

    const handleRealRun = useCallback(async (customData: any) => {
        if (!currentPanel || !currentPanel.episodeId) return;

        // specific handler for grid generation not here, usually external
        if (dryRunType === 'grid_generation') {
            setIsDryRunOpen(false);
            toastSuccess("请直接点击生成按钮 (暂不支持从 Dry Run 修改后生成 Grid)");
            return;
        }

        setIsDryRunLoading(true);
        setIsDryRunOpen(false); // Close dialog

        try {
            if (dryRunType === 'video') {
                if (!currentPanel.imageUrl) {
                    throw new Error("请先生成分镜图片");
                }
                const url = `/api/episodes/${currentPanel.episodeId}/shots/generate`;
                const body = {
                    panelId: currentPanel.id,
                    dryRun: false,
                    model: videoModel,
                    // Video generally doesn't support custom prompt override via API yet for same-step generation unless supported
                    // But assume api might support it or we just trigger generation
                };

                const res = await fetch(url, {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify(body)
                });

                if (!res.ok) {
                    const err = await res.json();
                    throw new Error(err.error || 'Generation failed');
                }
                toastSuccess("已开始生成视频");

            } else if (dryRunType === 'image') {
                const url = `/api/episodes/${currentPanel.episodeId}/panels/generate`;
                const body = {
                    panelId: currentPanel.id,
                    dryRun: false,
                    customPrompt: customData.prompt,
                    customReferenceImages: customData.referenceImages
                };

                const res = await fetch(url, {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify(body)
                });

                if (!res.ok) {
                    const err = await res.json();
                    throw new Error(err.error || 'Generation failed');
                }
                toastSuccess("已开始使用自定义配置生成图片");
            }

        } catch (error) {
            console.error("Real run error:", error);
            toastError("Generation Failed: " + (error as Error).message);
        } finally {
            setIsDryRunLoading(false);
        }
    }, [currentPanel, dryRunType, videoModel, toastError, toastSuccess]);

    return {
        isDryRunOpen,
        setIsDryRunOpen,
        dryRunData,
        isDryRunLoading,
        handleDryRun,
        handleRealRun,
    };
}
