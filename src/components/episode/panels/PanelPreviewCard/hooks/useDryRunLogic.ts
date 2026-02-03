import { useState } from "react";
import { useToast } from "@/components/ui";
import type { Panel } from "@/types/episode";

interface UseDryRunLogicProps {
    panel: Panel | undefined;
    selectedGenerationModel: string;
}

export function useDryRunLogic({ panel, selectedGenerationModel }: UseDryRunLogicProps) {
    const { error: toastError, success: toastSuccess } = useToast();
    const [isDryRunOpen, setIsDryRunOpen] = useState(false);
    const [dryRunData, setDryRunData] = useState<any>(null);
    const [isDryRunLoading, setIsDryRunLoading] = useState(false);

    const handleDryRun = async (type: 'image' | 'video') => {
        if (!panel || !panel.episodeId) return;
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
                    model: selectedGenerationModel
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
    };

    const handleRealRun = async (dryRunDataResult: any) => {
        if (!panel || !panel.episodeId) return;

        setIsDryRunLoading(true); // Keep loading state or show some indicator
        setIsDryRunOpen(false);   // Close dialog as we are now running for real

        try {
            // We need to call the same API but with dryRun: false and custom overrides
            const url = `/api/episodes/${panel.episodeId}/panels/generate`;
            const body = {
                panelId: panel.id,
                dryRun: false,
                customPrompt: dryRunDataResult.prompt,
                customReferenceImages: dryRunDataResult.referenceImages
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

            toastSuccess("已开始使用自定义配置生成图片 (Generation started)");

        } catch (error) {
            console.error("Real run error:", error);
            toastError("Generation Failed: " + (error as Error).message);
        } finally {
            setIsDryRunLoading(false);
        }
    };

    return {
        isDryRunOpen,
        setIsDryRunOpen,
        dryRunData,
        isDryRunLoading,
        handleDryRun,
        handleRealRun
    };
}
