
import { useState, useCallback, useEffect } from "react";
import { useToast } from "@/components/ui";
import { useResourceImage } from "@/hooks/resources/useResourceImage";

interface UseResourceFormProps<T> {
    resourceId: string;
    resourceType: "episode-item" | "episode-location" | "episode-character";
    initialData: T & {
        name: string;
        description?: string | null;
        imageUrl?: string | null;
        thumbnailUrl?: string | null;
    };
    onUpdate: (id: string, updates: Partial<T>) => Promise<any>;
    episodeId?: string;
    validate?: (data: T) => string | null; // Optional validation function returning error message
}

export function useResourceForm<T>({
    resourceId,
    resourceType,
    initialData,
    onUpdate,
    episodeId,
    validate
}: UseResourceFormProps<T>) {
    const toast = useToast();
    const [formData, setFormData] = useState<T>(initialData);
    const [isSaving, setIsSaving] = useState(false);

    // Sync formData with initialData if it changes externally
    // This is crucial for things like background image generation completing
    // and the parent re-rendering with new character data
    useEffect(() => {
        setFormData(initialData);
    }, [initialData]);

    // Image Hook Integration
    const imageState = useResourceImage({
        episodeId: episodeId || "",
        resourceId,
        resourceType,
        initialImageUrl: initialData.imageUrl || initialData.thumbnailUrl || "",
        onImageUpdated: (newUrl, thumbnailUrl) => {
            // Optimistically update the local form state if image changes
            // Note: The actual backend update for image happen inside useResourceImage usually,
            // but we might want to sync here if T includes imageUrl
            onUpdate(resourceId, { imageUrl: newUrl, thumbnailUrl } as unknown as Partial<T>);
        },
        toast: toast // Pass toast instance
    });

    const handleChange = useCallback((field: keyof T, value: any) => {
        setFormData(prev => ({ ...prev, [field]: value }));
    }, []);

    const handleSave = async () => {
        if (validate) {
            const error = validate(formData);
            if (error) {
                toast.error(error);
                return;
            }
        }

        setIsSaving(true);
        try {
            await onUpdate(resourceId, formData as unknown as Partial<T>);
            toast.success("更新成功");
        } catch (error) {
            console.error(error);
            toast.error("更新失败");
        } finally {
            setIsSaving(false);
        }
    };

    return {
        formData,
        setFormData,
        handleChange,
        handleSave,
        isSaving,
        ...imageState
    };
}
