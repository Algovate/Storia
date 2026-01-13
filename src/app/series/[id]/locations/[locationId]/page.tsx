"use client";

import { useState, useEffect, use } from "react";
import { useRouter } from "next/navigation";
import { useToast } from "@/components/ui";
import { SeriesLocationDetail } from "@/components/series/settings/SeriesLocationDetail";
import { SeriesLocationEditForm } from "@/components/series/settings/SeriesLocationEditForm";
import { Loader2 } from "lucide-react";
import type { SeriesLocation } from "@/types/episode";

interface PageProps {
    params: Promise<{
        id: string;
        locationId: string;
    }>;
}

export default function SeriesLocationPage({ params }: PageProps) {
    const { id: seriesId, locationId } = use(params);
    const router = useRouter();
    const toast = useToast();

    const [isLoading, setIsLoading] = useState(true);
    const [isSaving, setIsSaving] = useState(false);
    const [isEditing, setIsEditing] = useState(false);
    const [location, setLocation] = useState<any>(null);

    useEffect(() => {
        async function fetchDetail() {
            try {
                const res = await fetch(`/api/series/${seriesId}/locations/${locationId}`);
                if (!res.ok) throw new Error("Failed to fetch location");
                const data = await res.json();
                setLocation(data);
            } catch (error) {
                console.error("Failed to load location:", error);
                toast.error("无法获取场景详情");
                router.push(`/series/${seriesId}`);
            } finally {
                setIsLoading(false);
            }
        }
        fetchDetail();
    }, [seriesId, locationId, router, toast]);

    const handleSave = async (data: Partial<SeriesLocation>) => {
        setIsSaving(true);
        try {
            const res = await fetch(`/api/series/${seriesId}/locations/${locationId}`, {
                method: "PATCH",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify(data),
            });

            if (!res.ok) throw new Error("Failed to update location");

            const updated = await res.json();
            setLocation((prev: any) => (prev ? { ...prev, ...updated } : null));
            setIsEditing(false);
            toast.success("场景信息已更新");
        } catch (error) {
            console.error("Failed to save:", error);
            toast.error("无法更新场景信息");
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

    if (!location) return null;

    if (isEditing) {
        return (
            <div className="h-screen w-full bg-background overflow-hidden flex flex-col">
                <SeriesLocationEditForm
                    location={location}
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
            <SeriesLocationDetail
                location={location}
                onEdit={() => setIsEditing(true)}
                onBack={() => router.back()}
            />
        </div>
    );
}
