import { useCallback, useEffect, useRef, useState } from "react";
import type { ExportFormat } from "@/lib/config/constants";
import type { VideoExportMode } from "@/components/episode/toolbar/VideoAssetsExportModal";
import type { Panel } from "@/types/episode";
import { downloadFromUrl } from "@/lib/utils/fileDownload";
import { useAsyncTaskWaiter } from "@/hooks/useAsyncTaskWaiter";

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
    const isMountedRef = useRef(true);

    useEffect(() => {
        toastRef.current = toast;
    }, [toast]);

    useEffect(() => {
        isMountedRef.current = true;
        return () => {
            isMountedRef.current = false;
        };
    }, []);

    const { waitForTask } = useAsyncTaskWaiter<string | undefined>({
        episodeId,
        resolveResult: (p) => p.resultUrl ?? undefined,
        taskType: "导出",
        timeoutMs: 600_000,
    });

    const handleExport = useCallback(
        async (
            format: ExportFormat,
            options?: { version?: string; width?: number; height?: number; panelIds?: string[]; mode?: VideoExportMode; jsonOnly?: boolean }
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
                        mode: options?.mode,
                        jsonOnly: options?.jsonOnly,
                    }),
                });

                if (!res.ok) {
                    const errorData = await res.json();
                    toastRef.current.error(`导出失败：${errorData.error || "未知错误"}`);
                    return;
                }

                const result = await res.json();

                if (result.async || res.status === 202 || result.taskId) {
                    const taskId = result.taskId as string;
                    const fmt = (result.format ?? format) as ExportFormat;
                    if (setTaskLastUpdate) setTaskLastUpdate(Date.now());
                    toastRef.current.info(
                        fmt === "webtoon"
                            ? "正在导出，完成后将打开预览"
                            : "正在导出，完成后将自动下载"
                    );
                    try {
                        const resultUrl = await waitForTask(taskId);
                        if (!isMountedRef.current) return;
                        if (!resultUrl) {
                            toastRef.current.error("导出完成但无法获取下载链接");
                            return;
                        }
                        if (fmt === "webtoon") {
                            window.open(resultUrl, "_blank");
                            toastRef.current.success("已在新窗口打开预览");
                        } else {
                            downloadFromUrl(resultUrl);
                            toastRef.current.success("导出完成，正在下载");
                        }
                    } catch (e) {
                        if (isMountedRef.current) {
                            toastRef.current.error(
                                e instanceof Error ? e.message : "导出过程中出现错误"
                            );
                        }
                    }
                    return;
                }

                if (result.exportUrl) {
                    if (format === "webtoon") {
                        window.open(result.exportUrl, "_blank");
                        toastRef.current.success("已在新窗口打开预览");
                    } else {
                        downloadFromUrl(result.exportUrl);
                        setTimeout(() => toastRef.current.success("下载已开始"), 500);
                    }
                }
            } catch {
                toastRef.current.error("导出过程中出现错误");
            } finally {
                setIsExporting(false);
            }
        },
        [episodeId, panels.length, setTaskLastUpdate, waitForTask]
    );

    return {
        isExporting,
        handleExport,
    };
}
