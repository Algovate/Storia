"use client";

import { useState, useEffect, use } from "react";
import { useRouter } from "next/navigation";
import { useToast } from "@/components/ui";
import { SeriesCharacterDetail } from "@/components/series/settings/SeriesCharacterDetail";
import { SeriesCharacterEditForm } from "@/components/series/settings/SeriesCharacterEditForm";
import { Loader2 } from "lucide-react";
import type { SeriesCharacter } from "@/types/episode";

interface PageProps {
    params: Promise<{
        id: string;
        charId: string;
    }>;
}

export default function SeriesCharacterPage({ params }: PageProps) {
    const { id: seriesId, charId } = use(params);
    const router = useRouter();
    const toast = useToast();

    const [isLoading, setIsLoading] = useState(true);
    const [isSaving, setIsSaving] = useState(false);
    const [isEditing, setIsEditing] = useState(false);
    const [character, setCharacter] = useState<any>(null); // Using any for now to match the detail data structure which extends SeriesCharacter

    useEffect(() => {
        async function fetchDetail() {
            try {
                const res = await fetch(`/api/series/${seriesId}/characters/${charId}`);
                if (!res.ok) {
                    const text = await res.text();
                    console.error(`Fetch failed: ${res.status} ${res.statusText}`, text);
                    throw new Error(`Failed to fetch character: ${res.status}`);
                }
                const data = await res.json();
                setCharacter(data);
            } catch (error) {
                console.error("Failed to load character:", error);
                toast.error(`无法获取角色详情: ${error instanceof Error ? error.message : "未知错误"}`);
                router.push(`/series/${seriesId}`);
            } finally {
                setIsLoading(false);
            }
        }
        fetchDetail();
    }, [seriesId, charId, router, toast]);

    const handleSave = async (data: Partial<SeriesCharacter>) => {
        setIsSaving(true);
        try {
            const res = await fetch(`/api/series/${seriesId}/characters/${charId}`, {
                method: "PATCH",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify(data),
            });

            if (!res.ok) throw new Error("Failed to update character");

            const updated = await res.json();
            setCharacter((prev: any) => (prev ? { ...prev, ...updated } : null));
            setIsEditing(false);
            toast.success("角色信息已更新");
        } catch (error) {
            console.error("Failed to save:", error);
            toast.error("无法更新角色信息");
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

    if (!character) return null;

    if (isEditing) {
        return (
            <div className="h-screen w-full bg-background overflow-hidden flex flex-col">
                <SeriesCharacterEditForm
                    character={character}
                    onSave={handleSave}
                    onCancel={() => setIsEditing(false)}
                    isSaving={isSaving}
                />
            </div>
        );
    }

    return (
        <div className="h-screen w-full bg-background overflow-hidden">
            <SeriesCharacterDetail
                character={character}
                onEdit={() => setIsEditing(true)}
                onBack={() => router.back()} // Or router.push(`/series/${seriesId}`) to be safer if deep linking
            />
        </div>
    );
}
