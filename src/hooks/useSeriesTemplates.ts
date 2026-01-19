"use client";

import { useState, useEffect, useCallback, useRef } from "react";
import { useToast } from "@/components/ui";
import { apiGet, apiPost, apiDelete } from "@/lib/utils/apiClient";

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
            const result = await apiGet<StoryTemplate[]>(`/api/series/${seriesId}/templates`);
            if (result.success && result.data) {
                setTemplates(result.data);
            } else {
                throw new Error(result.error || "Failed to fetch templates");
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
            const result = await apiPost<StoryTemplate>(
                `/api/series/${seriesId}/templates`,
                {
                    name: data.name.trim(),
                    genre: data.genre?.trim() || undefined,
                    toneGuidance: data.tone?.trim() || undefined,
                }
            );

            if (!result.success || !result.data) {
                throw new Error(result.error || "Failed to add template");
            }

            setTemplates(prev => [result.data!, ...prev]);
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
            const result = await apiDelete(`/api/series/${seriesId}/templates/${templateId}`);

            if (!result.success) {
                throw new Error(result.error || "Failed to delete template");
            }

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
