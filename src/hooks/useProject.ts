import { useState, useEffect, useCallback, useRef } from "react";
import { useToast } from "@/components/ui";
import type { Project } from "@/types/project";

interface UseProjectOptions {
    projectId: string;
    onDataLoaded?: (data: Project) => void;
}

export function useProject({ projectId, onDataLoaded }: UseProjectOptions) {
    const toast = useToast();
    const [project, setProject] = useState<Project | null>(null);
    const [isLoading, setIsLoading] = useState(true);
    const [error, setError] = useState<string | null>(null);
    const onDataLoadedRef = useRef(onDataLoaded);
    const toastRef = useRef(toast);

    // Update refs when they change (but don't trigger re-fetch)
    useEffect(() => {
        onDataLoadedRef.current = onDataLoaded;
    }, [onDataLoaded]);

    useEffect(() => {
        toastRef.current = toast;
    }, [toast]);

    const refreshProject = useCallback(async (): Promise<Project | null> => {
        try {
            const res = await fetch(`/api/projects/${projectId}`);
            if (!res.ok) throw new Error("Failed to fetch project");
            const data = await res.json();
            setProject(data);
            setError(null);
            onDataLoadedRef.current?.(data);
            return data;
        } catch (err) {
            const errorMessage = err instanceof Error ? err.message : "加载项目失败";
            setError(errorMessage);
            toastRef.current.error(errorMessage);
            return null;
        }
    }, [projectId]);

    useEffect(() => {
        if (!projectId) return;

        let cancelled = false;

        async function fetchProject() {
            setIsLoading(true);
            try {
                const res = await fetch(`/api/projects/${projectId}`);
                if (!res.ok) throw new Error("Failed to fetch project");
                const data = await res.json();
                if (!cancelled) {
                    setProject(data);
                    setError(null);
                    setIsLoading(false);
                    onDataLoadedRef.current?.(data);
                }
            } catch (err) {
                if (!cancelled) {
                    const errorMessage = err instanceof Error ? err.message : "加载项目失败";
                    setError(errorMessage);
                    setIsLoading(false);
                    toastRef.current.error(errorMessage);
                }
            }
        }

        fetchProject();

        return () => {
            cancelled = true;
        };
    }, [projectId]);

    return {
        project,
        isLoading,
        error,
        refreshProject,
    };
}
