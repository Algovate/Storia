"use client";

import { Tabs, TabsList, TabsTrigger } from "@/components/ui/Tabs";
import { useRouter, useSearchParams } from "next/navigation";
import { Button } from "@/components/ui/Button";
import { ConfirmDialog } from "@/components/ui/ConfirmDialog";
import { CalendarClock, Trash2 } from "lucide-react";
import { useState } from "react";

const RANGE_OPTIONS = [
    { value: "1d", label: "24 小时" },
    { value: "7d", label: "近 7 天" },
    { value: "30d", label: "近 30 天" },
    { value: "all", label: "全部" },
];

export function AuditFilters({
    currentType,
    currentRange,
}: {
    currentType?: string;
    currentRange?: string;
}) {
    const router = useRouter();
    const searchParams = useSearchParams();

    function handleTabChange(value: string) {
        const params = new URLSearchParams(searchParams.toString());
        if (value === "all") {
            params.delete("type");
        } else {
            params.set("type", value);
        }
        router.push(`/admin/audit?${params.toString()}`);
    }

    function handleRangeChange(value: string) {
        const params = new URLSearchParams(searchParams.toString());
        if (value === "all") {
            params.delete("range");
        } else {
            params.set("range", value);
        }
        router.push(`/admin/audit?${params.toString()}`);
    }

    const value = currentType || "all";
    const rangeValue = currentRange || "7d";

    return (
        <div className="flex flex-col gap-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
                <Tabs value={value} onValueChange={handleTabChange} className="w-auto">
                    <TabsList>
                        <TabsTrigger value="all">全部</TabsTrigger>
                        <TabsTrigger value="story_director">故事</TabsTrigger>
                        <TabsTrigger value="image_director">图像</TabsTrigger>
                        <TabsTrigger value="video_director">视频</TabsTrigger>
                        <TabsTrigger value="audio_director">音频</TabsTrigger>
                        <TabsTrigger value="voice_director">配音</TabsTrigger>
                    </TabsList>
                </Tabs>

                <ClearLogsButton currentType={currentType} />
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="inline-flex items-center gap-2 text-xs text-muted-foreground">
                    <CalendarClock className="h-4 w-4" />
                    时间范围
                </div>
                <div className="flex flex-wrap gap-2">
                    {RANGE_OPTIONS.map(option => (
                        <Button
                            key={option.value}
                            type="button"
                            variant={rangeValue === option.value ? "default" : "outline"}
                            size="sm"
                            className="h-8"
                            onClick={() => handleRangeChange(option.value)}
                        >
                            {option.label}
                        </Button>
                    ))}
                </div>
            </div>
        </div>
    );
}

function ClearLogsButton({ currentType }: { currentType?: string }) {
    const router = useRouter();
    const [open, setOpen] = useState(false);
    const [isLoading, setIsLoading] = useState(false);

    const handleClear = async () => {
        try {
            setIsLoading(true);
            const params = new URLSearchParams();
            if (currentType && currentType !== "all") {
                params.set("type", currentType);
            }

            const res = await fetch(`/api/audit?${params.toString()}`, {
                method: "DELETE",
            });

            if (!res.ok) throw new Error("Failed to clear logs");

            const data = await res.json();
            console.log(data.message);

            setOpen(false);
            router.refresh();
        } catch (error) {
            console.error(error);
            alert("清理日志失败");
        } finally {
            setIsLoading(false);
        }
    };

    const typeLabel = currentType && currentType !== "all"
        ? currentType.replace("_director", "").toUpperCase()
        : "全部";

    return (
        <>
            <Button
                variant="ghost"
                size="sm"
                className="text-muted-foreground hover:text-destructive hover:bg-destructive/10 h-9"
                onClick={() => setOpen(true)}
            >
                <Trash2 className="h-4 w-4 mr-2" />
                清理 {typeLabel} 日志
            </Button>

            <ConfirmDialog
                open={open}
                onClose={() => setOpen(false)}
                onConfirm={handleClear}
                title={`清理${typeLabel}日志？`}
                message={`确认删除${typeLabel === "全部" ? "所有" : typeLabel}日志？此操作无法撤销。`}
                confirmText="删除日志"
                cancelText="取消"
                variant="destructive"
                isLoading={isLoading}
            />
        </>
    );
}
