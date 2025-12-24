import { useState, useEffect, useRef } from "react";
import { useToast } from "@/components/ui";
import type { Project } from "@/types/project";

export function useProject(projectId: string | null) {
    const [isLoading, setIsLoading] = useState(true);
    const [project, setProject] = useState<Project | null>(null);
    const toast = useToast();
    const toastRef = useRef(toast);

    useEffect(() => {
        toastRef.current = toast;
    }, [toast]);

    useEffect(() => {
        if (!projectId) return;

        async function fetchProject() {
            try {
                const res = await fetch(`/api/projects/${projectId}`);
                if (!res.ok) throw new Error("Failed to fetch project");
                const data = await res.json();
                setProject(data);
            } catch (err) {
                toastRef.current.error("加载项目失败");
            } finally {
                setIsLoading(false);
            }
        }
        fetchProject();
    }, [projectId]);

    const refreshProject = async () => {
        if (!projectId) return;
        try {
            const res = await fetch(`/api/projects/${projectId}`);
            if (!res.ok) throw new Error("Failed to fetch project");
            const data = await res.json();
            setProject(data);
            return data;
        } catch (err) {
            toastRef.current.error("刷新项目失败");
            throw err;
        }
    };

    return { project, isLoading, refreshProject, setProject };
}

