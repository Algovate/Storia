/**
 * Character Import/Export Component
 *
 * Provides UI for importing and exporting characters with progress tracking
 */

"use client";

import React, { useState, useRef } from "react";
import { Download, Upload, Loader2, CheckCircle, XCircle, AlertCircle } from "lucide-react";
import { Button } from "@/components/ui/Button";
import { Progress } from "@/components/ui/Progress";
import { Alert, AlertDescription } from "@/components/ui/Alert";
import { useSocket } from "@/hooks/useSocket";

interface CharacterImportExportProps {
  type: "episode" | "series";
  id: string;
  characterIds?: string[]; // Optional: specific characters to export
  onImportComplete?: () => void;
  onExportComplete?: (url: string) => void;
}

type TaskStatus = "idle" | "pending" | "running" | "succeeded" | "failed";

interface ImportResult {
  imported: Array<{ originalName: string; importedName?: string; characterId?: string }>;
  skipped: Array<{ originalName: string }>;
  errors: Array<{ originalName: string; error: string }>;
  message: string;
}

export function CharacterImportExport({
  type,
  id,
  characterIds,
  onImportComplete,
  onExportComplete,
}: CharacterImportExportProps) {
  const [exportStatus, setExportStatus] = useState<TaskStatus>("idle");
  const [exportProgress, setExportProgress] = useState(0);
  const [exportError, setExportError] = useState<string | null>(null);
  const [exportTaskId, setExportTaskId] = useState<string | null>(null);

  const [importStatus, setImportStatus] = useState<TaskStatus>("idle");
  const [importProgress, setImportProgress] = useState(0);
  const [importError, setImportError] = useState<string | null>(null);
  const [importResult, setImportResult] = useState<ImportResult | null>(null);
  const [importTaskId, setImportTaskId] = useState<string | null>(null);

  const [conflictResolution, setConflictResolution] = useState<"skip" | "rename" | "replace">("rename");
  const fileInputRef = useRef<HTMLInputElement>(null);

  // Use socket for real-time updates
  useSocket({
    episodeId: id, // Required by hook
    enabled: true,
    onTaskUpdate: (data) => {
      if (data.taskId === exportTaskId) {
        setExportProgress(data.progress || 0);
        if (data.status === "RUNNING") {
          setExportStatus("running");
        }
      } else if (data.taskId === importTaskId) {
        setImportProgress(data.progress || 0);
        if (data.status === "RUNNING") {
          setImportStatus("running");
        }
      }
    },
    onTaskComplete: (data) => {
      if (data.taskId === exportTaskId) {
        if (data.status === "SUCCEEDED") {
          setExportStatus("succeeded");
          setExportProgress(100);
          if (data.resultUrl) {
            // Auto-download the file using a temporary anchor element
            const link = document.createElement('a');
            link.href = data.resultUrl;
            link.download = data.resultUrl.split('/').pop() || 'character_export.zip';
            document.body.appendChild(link);
            link.click();
            document.body.removeChild(link);
            onExportComplete?.(data.resultUrl);
          }
        } else if (data.status === "FAILED") {
          setExportStatus("failed");
          setExportError(data.error || "导出失败");
        }
      } else if (data.taskId === importTaskId) {
        if (data.status === "SUCCEEDED") {
          setImportStatus("succeeded");
          setImportProgress(100);

          // Fetch task details to get import results
          if (importTaskId) {
            fetchImportResults(importTaskId);
          }

          onImportComplete?.();
        } else if (data.status === "FAILED") {
          setImportStatus("failed");
          setImportError(data.error || "导入失败");
        }
      }
    },
  });

  // Fetch import results from task metadata
  const fetchImportResults = async (taskId: string) => {
    try {
      const response = await fetch(`/api/tasks/${taskId}`);
      if (response.ok) {
        const task = await response.json();
        if (task.metadata) {
          const metadata = JSON.parse(task.metadata);
          if (metadata.results) {
            setImportResult(metadata.results);
          }
        }
      }
    } catch (error) {
      // Silent fail - results will be shown from WebSocket update
    }
  };

  // Handle export
  const handleExport = async () => {
    setExportStatus("pending");
    setExportProgress(0);
    setExportError(null);

    try {
      const endpoint = type === "episode"
        ? `/api/episodes/${id}/characters/export`
        : `/api/series/${id}/characters/export`;

      const response = await fetch(endpoint, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          characterIds,
          format: "zip",
        }),
      });

      if (!response.ok) {
        const error = await response.json();
        throw new Error(error.error || "导出失败");
      }

      const { taskId, characterCount } = await response.json();
      setExportTaskId(taskId);
      setExportStatus("running");
    } catch (error) {
      setExportStatus("failed");
      setExportError(error instanceof Error ? error.message : "导出失败");
    }
  };

  // Handle import
  const handleImport = async (file: File) => {
    if (!file.name.endsWith(".zip")) {
      setImportError("请选择 ZIP 文件");
      return;
    }

    setImportStatus("pending");
    setImportProgress(0);
    setImportError(null);
    setImportResult(null);

    try {
      const formData = new FormData();
      formData.append("file", file);

      const endpoint = type === "episode"
        ? `/api/episodes/${id}/characters/import?conflictResolution=${conflictResolution}`
        : `/api/series/${id}/characters/import?conflictResolution=${conflictResolution}`;

      const response = await fetch(endpoint, {
        method: "POST",
        body: formData,
      });

      if (!response.ok) {
        const error = await response.json();
        throw new Error(error.error || "导入失败");
      }

      const { taskId } = await response.json();
      setImportTaskId(taskId);
      setImportStatus("running");
    } catch (error) {
      setImportStatus("failed");
      setImportError(error instanceof Error ? error.message : "导入失败");
    }
  };

  // Handle file selection
  const handleFileSelect = (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (file) {
      handleImport(file);
    }
    // Reset input so same file can be selected again
    if (fileInputRef.current) {
      fileInputRef.current.value = "";
    }
  };

  return (
    <div className="space-y-6">
      {/* 导出区域 */}
      <div className="border rounded-lg p-4 space-y-4">
        <div className="flex items-center justify-between">
          <div>
            <h3 className="text-lg font-semibold">导出角色</h3>
            <p className="text-sm text-muted-foreground">
              将{characterIds ? `已选中的 ${characterIds.length} 个` : "所有"}角色导出为 ZIP 文件
            </p>
          </div>
          <Button
            onClick={handleExport}
            disabled={exportStatus === "running" || exportStatus === "pending"}
          >
            {exportStatus === "running" || exportStatus === "pending" ? (
              <>
                <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                导出中...
              </>
            ) : (
              <>
                <Download className="mr-2 h-4 w-4" />
                导出
              </>
            )}
          </Button>
        </div>

        {(exportStatus === "running" || exportStatus === "pending") && (
          <div className="space-y-2">
            <Progress value={exportProgress} />
            <p className="text-sm text-muted-foreground text-center">
              {exportProgress}% - 正在创建导出包...
            </p>
          </div>
        )}

        {exportStatus === "succeeded" && (
          <Alert>
            <CheckCircle className="h-4 w-4" />
            <AlertDescription>
              导出完成！文件下载即将自动开始。
            </AlertDescription>
          </Alert>
        )}

        {exportStatus === "failed" && exportError && (
          <Alert variant="destructive">
            <XCircle className="h-4 w-4" />
            <AlertDescription>{exportError}</AlertDescription>
          </Alert>
        )}
      </div>

      {/* 导入区域 */}
      <div className="border rounded-lg p-4 space-y-4">
        <div>
          <h3 className="text-lg font-semibold">导入角色</h3>
          <p className="text-sm text-muted-foreground">
            上传角色导出的 ZIP 文件
          </p>
        </div>

        {/* 冲突解决策略 */}
        <div className="space-y-2">
          <label className="text-sm font-medium">冲突处理方式</label>
          <div className="flex gap-2">
            <Button
              variant={conflictResolution === "rename" ? "default" : "outline"}
              size="sm"
              onClick={() => setConflictResolution("rename")}
            >
              重命名
            </Button>
            <Button
              variant={conflictResolution === "skip" ? "default" : "outline"}
              size="sm"
              onClick={() => setConflictResolution("skip")}
            >
              跳过
            </Button>
            <Button
              variant={conflictResolution === "replace" ? "default" : "outline"}
              size="sm"
              onClick={() => setConflictResolution("replace")}
            >
              替换
            </Button>
          </div>
          <p className="text-xs text-muted-foreground">
            {conflictResolution === "rename" && "重名角色将自动重命名（如：角色名 (2)）"}
            {conflictResolution === "skip" && "重名角色将被跳过，不导入"}
            {conflictResolution === "replace" && "重名角色将被删除并替换为新角色"}
          </p>
        </div>

        {/* 文件上传 */}
        <div>
          <input
            ref={fileInputRef}
            type="file"
            accept=".zip"
            onChange={handleFileSelect}
            className="hidden"
            disabled={importStatus === "running" || importStatus === "pending"}
          />
          <Button
            onClick={() => fileInputRef.current?.click()}
            disabled={importStatus === "running" || importStatus === "pending"}
            variant="outline"
            className="w-full"
          >
            {importStatus === "running" || importStatus === "pending" ? (
              <>
                <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                导入中...
              </>
            ) : (
              <>
                <Upload className="mr-2 h-4 w-4" />
                选择 ZIP 文件
              </>
            )}
          </Button>
        </div>

        {(importStatus === "running" || importStatus === "pending") && (
          <div className="space-y-2">
            <Progress value={importProgress} />
            <p className="text-sm text-muted-foreground text-center">
              {importProgress}% - 正在导入角色...
            </p>
          </div>
        )}

        {importStatus === "succeeded" && importResult && (
          <Alert>
            <CheckCircle className="h-4 w-4" />
            <AlertDescription>
              <div className="space-y-2">
                <p className="font-medium">{importResult.message}</p>
                {importResult.imported.length > 0 && (
                  <div>
                    <p className="text-sm font-medium text-green-600">
                      已导入 ({importResult.imported.length}):
                    </p>
                    <ul className="text-sm list-disc list-inside">
                      {importResult.imported.map((item, i) => (
                        <li key={i}>
                          {item.originalName}
                          {item.importedName && item.importedName !== item.originalName && (
                            <span className="text-muted-foreground"> → {item.importedName}</span>
                          )}
                        </li>
                      ))}
                    </ul>
                  </div>
                )}
                {importResult.skipped.length > 0 && (
                  <div>
                    <p className="text-sm font-medium text-yellow-600">
                      已跳过 ({importResult.skipped.length}):
                    </p>
                    <ul className="text-sm list-disc list-inside">
                      {importResult.skipped.map((item, i) => (
                        <li key={i}>{item.originalName}</li>
                      ))}
                    </ul>
                  </div>
                )}
                {importResult.errors.length > 0 && (
                  <div>
                    <p className="text-sm font-medium text-red-600">
                      导入失败 ({importResult.errors.length}):
                    </p>
                    <ul className="text-sm list-disc list-inside">
                      {importResult.errors.map((item, i) => (
                        <li key={i}>
                          {item.originalName}: {item.error}
                        </li>
                      ))}
                    </ul>
                  </div>
                )}
              </div>
            </AlertDescription>
          </Alert>
        )}

        {importStatus === "failed" && importError && (
          <Alert variant="destructive">
            <XCircle className="h-4 w-4" />
            <AlertDescription>{importError}</AlertDescription>
          </Alert>
        )}
      </div>
    </div>
  );
}
