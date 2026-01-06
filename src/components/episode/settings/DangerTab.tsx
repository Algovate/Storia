"use client";

import { Button } from "@/components/ui";
import { AlertTriangle } from "lucide-react";

interface DangerTabProps {
    onReset: () => void;
}

export function DangerTab({ onReset }: DangerTabProps) {
    return (
        <div className="space-y-6">
            <div>
                <h3 className="text-lg font-semibold text-red-600">危险区域</h3>
                <p className="text-sm text-muted-foreground">请谨慎执行以下操作</p>
            </div>

            <div className="p-6 rounded-xl bg-red-50/50 dark:bg-red-900/10 border border-red-200 dark:border-red-900/30">
                <div className="flex items-start justify-between gap-4">
                    <div className="space-y-1">
                        <h4 className="text-sm font-medium text-red-900 dark:text-red-300">重置剧集数据</h4>
                        <p className="text-xs text-red-600/80 dark:text-red-400/80 leading-relaxed max-w-md">
                            此操作将永久删除该剧集生成的所有分镜、图片、音效和视频文件。剧集设置和剧本将保留。此操作无法撤销。
                        </p>
                    </div>
                    <Button variant="destructive" onClick={onReset} className="flex-shrink-0">
                        <AlertTriangle className="h-4 w-4 mr-2" />
                        确认清空
                    </Button>
                </div>
            </div>
        </div>
    );
}
