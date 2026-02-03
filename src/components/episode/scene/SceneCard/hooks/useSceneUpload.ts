import type { Scene, EpisodeLocation } from "@/types/episode";

interface UseSceneUploadProps {
    episodeId?: string;
    locations?: EpisodeLocation[];
    scene: Scene;
    onChange: (field: string | Partial<Scene>, value?: string | null) => void;
}

export function useSceneUpload({ episodeId, locations, scene, onChange }: UseSceneUploadProps) {
    const handleUpload = async (file: File) => {
        const formData = new FormData();
        formData.append("file", file);

        try {
            // Try to resolve episodeId from props or location data or scene structure if available
            // Use type assertion for properties that might exist on expanded objects but aren't in the base interface
            const targetEpisodeId = episodeId ||
                locations?.[0]?.episodeId ||
                (scene as any).story?.episodeId ||
                (scene as any).episodeId;

            if (!targetEpisodeId) {
                console.error("Episode ID missing for Scene upload");
                return;
            }

            const res = await fetch(`/api/episodes/${targetEpisodeId}/scenes/${scene.id}/image`, {
                method: "POST",
                body: formData,
            });

            if (!res.ok) throw new Error("Upload failed");

            // The original component generic onChange handler allows refreshing state
            if (onChange) {
                onChange({});
            }
        } catch (error) {
            console.error("Upload failed:", error);
        }
    };

    return { handleUpload };
}
