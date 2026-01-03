import { useState, useCallback } from "react";
import { useRouter } from "next/navigation";
import type { RepresentationType } from "@/lib/styleProfiles";

interface UseNewProjectFormOptions {
    onSuccess?: (projectId: string) => void;
}

export function useNewProjectForm(options?: UseNewProjectFormOptions) {
    const router = useRouter();
    const [isLoading, setIsLoading] = useState(false);
    const [error, setError] = useState<string | null>(null);

    // Form state
    const [name, setName] = useState("");
    const [description, setDescription] = useState("");
    const [ttsModel, setTtsModel] = useState("volcengine");
    const [imageGenModel, setImageGenModel] = useState("doubao");
    const [representationType, setRepresentationType] = useState<RepresentationType>("comic");
    const [stylePreset, setStylePreset] = useState<string | null>(null);
    const [styleDetail, setStyleDetail] = useState("");
    const [targetDuration, setTargetDuration] = useState("180");

    const handleRepresentationTypeChange = useCallback((value: RepresentationType) => {
        setRepresentationType(value);
        setStylePreset(null); // Reset style preset when type changes
    }, []);

    const handleSubmit = useCallback(async (e: React.FormEvent<HTMLFormElement>) => {
        e.preventDefault();
        setIsLoading(true);
        setError(null);

        try {
            const response = await fetch("/api/projects", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({
                    name,
                    description,
                    ttsModel,
                    imageGenModel,
                    representationType,
                    stylePreset,
                    styleDetail,
                    targetDuration: parseInt(targetDuration),
                }),
            });

            if (!response.ok) {
                const data = await response.json();
                throw new Error(data.error || "创建项目失败");
            }

            const project = await response.json();

            if (options?.onSuccess) {
                options.onSuccess(project.id);
            } else {
                router.push(`/projects/${project.id}`);
            }
        } catch (err) {
            setError(err instanceof Error ? err.message : "创建项目失败");
        } finally {
            setIsLoading(false);
        }
    }, [name, description, ttsModel, imageGenModel, representationType, stylePreset, styleDetail, targetDuration, router, options]);

    const isValid = name.trim().length > 0;

    return {
        // State
        isLoading,
        error,
        isValid,

        // Form values
        name,
        setName,
        description,
        setDescription,
        ttsModel,
        setTtsModel,
        imageGenModel,
        setImageGenModel,
        representationType,
        handleRepresentationTypeChange,
        stylePreset,
        setStylePreset,
        styleDetail,
        setStyleDetail,
        targetDuration,
        setTargetDuration,

        // Actions
        handleSubmit,
    };
}
