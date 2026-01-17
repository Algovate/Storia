import { useState, useCallback, useRef, useEffect } from "react";
import type { Panel } from "@/types/episode";
import type { ExportFormat } from "@/lib/config/constants";

interface UsePanelExportProps {
    episodeId: string;
    panels: Panel[];
    toast: {
        success: (msg: string) => void;
        error: (msg: string) => void;
        info: (msg: string) => void;
        warning: (msg: string) => void;
    };
    setTaskLastUpdate?: React.Dispatch<React.SetStateAction<number>>;
}

export function usePanelExport({
    episodeId,
    panels,
    toast,
    setTaskLastUpdate,
}: UsePanelExportProps) {
    const [isExporting, setIsExporting] = useState(false);

    const toastRef = useRef(toast);
    useEffect(() => {
        toastRef.current = toast;
    }, [toast]);

    const handleExport = useCallback(async (
        format: ExportFormat,
        options?: { version?: string; width?: number; height?: number; panelIds?: string[] }
    ) => {
        if (panels.length === 0) {
            toastRef.current.error("没有可导出的分镜");
            return;
        }

        setIsExporting(true);
        try {
            const res = await fetch(`/api/episodes/${episodeId}/export`, {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({
                    format,
                    version: options?.version || "clean",
                    width: options?.width || 1920,
                    height: options?.height || 1080,
                    panelIds: options?.panelIds,
                }),
            });

            if (!res.ok) {
                const errorData = await res.json();
                toastRef.current.error(`导出失败: ${errorData.error || "未知错误"}`);
                return;
            }

            const result = await res.json();

            // Handle async tasks
            if (result.async || res.status === 202 || result.taskId) {
                toastRef.current.success(result.message || "任务已提交");
                if (setTaskLastUpdate) setTaskLastUpdate(Date.now());
                return;
            }

            // Handle sync tasks (fallback)
            if (result.exportUrl) {
                if (format === "webtoon") {
                    window.open(result.exportUrl, "_blank");
                    toastRef.current.success("已在新窗口打开预览");
                } else {
                    window.location.href = result.exportUrl;
                    setTimeout(() => toastRef.current.success("下载已开始"), 500);
                }
            }
        } catch {
            toastRef.current.error("导出过程中出现错误");
        } finally {
            setIsExporting(false);
        }
    }, [episodeId, panels.length, setTaskLastUpdate]);

    return {
        isExporting,
        handleExport,
    };
}
