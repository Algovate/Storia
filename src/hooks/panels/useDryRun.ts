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
    const [dryRunType, setDryRunType] = useState<'image' | 'video' | null>(null);
    const [videoModel, setVideoModel] = useState<string | undefined>(undefined);

    const handleDryRun = useCallback(async (panel: Panel, type: 'image' | 'video', model?: string) => {
        if (!panel || !panel.episodeId) return;

        setCurrentPanel(panel);
        setDryRunType(type);
        setVideoModel(model);
        setIsDryRunOpen(true);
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
            } else {
                url = `/api/episodes/${panel.episodeId}/shots/generate`;
                body = {
                    panelId: panel.id,
                    dryRun: true,
                    model: model
                };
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

        setIsDryRunLoading(true);
        setIsDryRunOpen(false); // Close dialog

        try {
            if (dryRunType === 'video') {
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

            } else {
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
