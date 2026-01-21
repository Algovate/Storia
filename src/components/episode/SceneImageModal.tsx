import Image from "next/image";
import { X, ChevronLeft, ChevronRight } from "lucide-react";
import type { Scene } from "@/types/episode";
import { getSceneLocationDisplay } from "@/lib/scene/utils";

interface SceneImageModalProps {
    scenes: Scene[];
    currentSceneId: string | null;
    onClose: () => void;
    onNavigate: (sceneId: string) => void;
}

export function SceneImageModal({
    scenes,
    currentSceneId,
    onClose,
    onNavigate,
}: SceneImageModalProps) {
    if (!currentSceneId) return null;

    const currentIndex = scenes.findIndex((s) => s.id === currentSceneId);
    if (currentIndex === -1) return null;

    const currentScene = scenes[currentIndex];
    const hasPrev = currentIndex > 0;
    const hasNext = currentIndex < scenes.length - 1;

    // Priority: referenceImage > episodeLocation
    const imageUrl = currentScene?.referenceImage?.imageUrl || currentScene?.episodeLocation?.imageUrl;
    if (!imageUrl) return null;

    return (
        <div
            className="fixed inset-0 z-50 bg-black/90 backdrop-blur-sm flex items-center justify-center p-4 animate-in fade-in duration-200"
            onClick={onClose}
        >
            <button
                onClick={onClose}
                className="absolute top-4 right-4 h-10 w-10 rounded-full bg-white/10 backdrop-blur-sm hover:bg-white/20 flex items-center justify-center transition-colors z-10"
            >
                <X className="h-5 w-5 text-white" />
            </button>

            <div
                className="relative w-full max-w-5xl h-[85vh] flex items-center justify-center"
                onClick={(e) => e.stopPropagation()}
            >
                <Image
                    src={imageUrl}
                    alt={`Scene ${currentIndex + 1}`}
                    fill
                    className="object-contain rounded-lg shadow-2xl"
                    sizes="90vw"
                    priority
                />

                <div className="absolute bottom-4 left-1/2 -translate-x-1/2 bg-black/70 backdrop-blur-sm text-white px-4 py-2 rounded-lg text-sm whitespace-nowrap z-10">
                    场景 {currentIndex + 1} / {scenes.length}
                    {getSceneLocationDisplay(currentScene) && ` • ${getSceneLocationDisplay(currentScene)}`}
                </div>
            </div>

            {hasPrev && (
                <button
                    onClick={(e) => {
                        e.stopPropagation();
                        onNavigate(scenes[currentIndex - 1].id);
                    }}
                    className="absolute left-4 top-1/2 -translate-y-1/2 h-12 w-12 rounded-full bg-white/10 backdrop-blur-sm hover:bg-white/20 flex items-center justify-center transition-colors"
                >
                    <ChevronLeft className="h-6 w-6 text-white" />
                </button>
            )}

            {hasNext && (
                <button
                    onClick={(e) => {
                        e.stopPropagation();
                        onNavigate(scenes[currentIndex + 1].id);
                    }}
                    className="absolute right-4 top-1/2 -translate-y-1/2 h-12 w-12 rounded-full bg-white/10 backdrop-blur-sm hover:bg-white/20 flex items-center justify-center transition-colors"
                >
                    <ChevronRight className="h-6 w-6 text-white" />
                </button>
            )}
        </div>
    );
}
