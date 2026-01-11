"use client";

import { Tabs, TabsList, TabsTrigger } from "@/components/ui/Tabs";
import { useRouter, useSearchParams } from "next/navigation";
import { Button } from "@/components/ui/Button";
import { ConfirmDialog } from "@/components/ui/ConfirmDialog";
import { Trash2 } from "lucide-react";
import { useState } from "react";

export function AuditFilters({ currentType }: { currentType?: string }) {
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

    const value = currentType || "all";

    return (
        <div className="flex items-center justify-between gap-4">
            <Tabs value={value} onValueChange={handleTabChange} className="w-auto">
                <TabsList>
                    <TabsTrigger value="all">All Events</TabsTrigger>
                    <TabsTrigger value="story_director">Story</TabsTrigger>
                    <TabsTrigger value="image_director">Image</TabsTrigger>
                    <TabsTrigger value="video_director">Video</TabsTrigger>
                    <TabsTrigger value="audio_director">Audio</TabsTrigger>
                    <TabsTrigger value="voice_director">Voice</TabsTrigger>
                </TabsList>
            </Tabs>

            <div className="flex items-center gap-2">
                {/* Only show clear button if there are logs (optional, but for now always show) */}
                <ClearLogsButton currentType={currentType} />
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
            alert("Failed to clear logs");
        } finally {
            setIsLoading(false);
        }
    };

    const typeLabel = currentType && currentType !== "all"
        ? currentType.replace("_director", "").toUpperCase()
        : "ALL";

    return (
        <>
            <Button
                variant="ghost"
                size="sm"
                className="text-muted-foreground hover:text-destructive hover:bg-destructive/10 h-9"
                onClick={() => setOpen(true)}
            >
                <Trash2 className="h-4 w-4 mr-2" />
                Clear {typeLabel !== "ALL" ? typeLabel : ""} Logs
            </Button>

            <ConfirmDialog
                open={open}
                onClose={() => setOpen(false)}
                onConfirm={handleClear}
                title={`Clear ${typeLabel} Logs?`}
                message={`Are you sure you want to delete ${typeLabel === "ALL" ? "all audit logs" : `all ${typeLabel} logs`}? This action cannot be undone.`}
                confirmText="Delete Logs"
                cancelText="Cancel"
                variant="destructive"
                isLoading={isLoading}
            />
        </>
    );
}
