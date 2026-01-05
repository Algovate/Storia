"use client";

import { useState, useEffect, useCallback, useRef } from "react";
import { useToast } from "@/components/ui";

interface UseSeriesTemplatesOptions {
    seriesId: string;
}

interface StoryTemplate {
    id: string;
    name: string;
    description?: string | null;
    genre?: string | null;
    toneGuidance?: string | null;
    requiredCharacters?: string | null;
    forbiddenElements?: string | null;
}

export function useSeriesTemplates({ seriesId }: UseSeriesTemplatesOptions) {
    const toast = useToast();
    const toastRef = useRef(toast);

    const [templates, setTemplates] = useState<StoryTemplate[]>([]);
    const [isLoading, setIsLoading] = useState(true);
    const [isAdding, setIsAdding] = useState(false);
    const [isDeletingId, setIsDeletingId] = useState<string | null>(null);

    useEffect(() => {
        toastRef.current = toast;
    }, [toast]);

    const fetchTemplates = useCallback(async () => {
        try {
            const res = await fetch(`/api/series/${seriesId}/templates`);
            if (res.ok) {
                const data = await res.json();
                setTemplates(data);
            }
        } catch (error) {
            console.error("Failed to fetch templates:", error);
            toastRef.current.error("加载模板失败");
        } finally {
            setIsLoading(false);
        }
    }, [seriesId]);

    useEffect(() => {
        fetchTemplates();
    }, [fetchTemplates]);

    const addTemplate = useCallback(async (
        data: { name: string; genre?: string; tone?: string }
    ): Promise<boolean> => {
        if (!data.name.trim()) {
            toastRef.current.error("模板名称不能为空");
            return false;
        }

        setIsAdding(true);
        try {
            const res = await fetch(`/api/series/${seriesId}/templates`, {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({
                    name: data.name.trim(),
                    genre: data.genre?.trim() || undefined,
                    toneGuidance: data.tone?.trim() || undefined,
                }),
            });

            if (!res.ok) throw new Error("Failed to add template");
            const newTemplate = await res.json();
            setTemplates(prev => [newTemplate, ...prev]);
            toastRef.current.success(`模板 "${data.name}" 已创建`);
            return true;
        } catch {
            toastRef.current.error("创建模板失败");
            return false;
        } finally {
            setIsAdding(false);
        }
    }, [seriesId]);

    const deleteTemplate = useCallback(async (templateId: string): Promise<boolean> => {
        setIsDeletingId(templateId);
        try {
            const res = await fetch(`/api/series/${seriesId}/templates/${templateId}`, {
                method: "DELETE",
            });

            if (!res.ok) throw new Error("Failed to delete template");
            setTemplates(prev => prev.filter(t => t.id !== templateId));
            toastRef.current.success("模板已删除");
            return true;
        } catch {
            toastRef.current.error("删除模板失败");
            return false;
        } finally {
            setIsDeletingId(null);
        }
    }, [seriesId]);

    return {
        templates,
        isLoading,
        isAdding,
        isDeletingId,
        addTemplate,
        deleteTemplate,
        refreshTemplates: fetchTemplates,
    };
}
