"use client";

import { useState, useEffect, use } from "react";
import { useRouter } from "next/navigation";
import { useToast } from "@/components/ui";
import { SeriesItemDetail } from "@/components/series/settings/SeriesItemDetail";
import { SeriesItemEditForm } from "@/components/series/settings/SeriesItemEditForm";
import { Loader2 } from "lucide-react";
import type { SeriesItem } from "@/types/episode";

interface PageProps {
    params: Promise<{
        id: string;
        itemId: string;
    }>;
}

export default function SeriesItemPage({ params }: PageProps) {
    const { id: seriesId, itemId } = use(params);
    const router = useRouter();
    const toast = useToast();

    const [isLoading, setIsLoading] = useState(true);
    const [isSaving, setIsSaving] = useState(false);
    const [isEditing, setIsEditing] = useState(false);
    const [item, setItem] = useState<any>(null);

    useEffect(() => {
        async function fetchDetail() {
            try {
                const res = await fetch(`/api/series/${seriesId}/items/${itemId}`);
                if (!res.ok) throw new Error("Failed to fetch item");
                const data = await res.json();
                setItem(data);
            } catch (error) {
                console.error("Failed to load item:", error);
                toast.error("无法获取物品详情");
                router.push(`/series/${seriesId}`);
            } finally {
                setIsLoading(false);
            }
        }
        fetchDetail();
    }, [seriesId, itemId, router, toast]);

    const handleSave = async (data: Partial<SeriesItem>) => {
        setIsSaving(true);
        try {
            const res = await fetch(`/api/series/${seriesId}/items/${itemId}`, {
                method: "PATCH",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify(data),
            });

            if (!res.ok) throw new Error("Failed to update item");

            const updated = await res.json();
            setItem((prev: any) => (prev ? { ...prev, ...updated } : null));
            setIsEditing(false);
            toast.success("物品信息已更新");
        } catch (error) {
            console.error("Failed to save:", error);
            toast.error("无法更新物品信息");
        } finally {
            setIsSaving(false);
        }
    };

    if (isLoading) {
        return (
            <div className="h-screen w-full flex items-center justify-center bg-background">
                <Loader2 className="h-8 w-8 animate-spin text-primary" />
            </div>
        );
    }

    if (!item) return null;

    if (isEditing) {
        return (
            <div className="h-screen w-full bg-background overflow-hidden flex flex-col">
                <SeriesItemEditForm
                    item={item}
                    seriesId={seriesId}
                    onSave={handleSave}
                    onCancel={() => setIsEditing(false)}
                    isSaving={isSaving}
                />
            </div>
        );
    }

    return (
        <div className="h-screen w-full bg-background overflow-hidden">
            <SeriesItemDetail
                item={item}
                onEdit={() => setIsEditing(true)}
                onBack={() => router.back()}
            />
        </div>
    );
}
