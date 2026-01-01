"use client";

import { X, ChevronLeft, ChevronRight } from "lucide-react";
import type { Scene } from "@/types/project";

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

    if (!currentScene?.referenceImage?.imageUrl) return null;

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
                className="relative w-full max-w-5xl h-full max-h-[85vh] flex items-center justify-center"
                onClick={(e) => e.stopPropagation()}
            >
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                    src={currentScene.referenceImage.imageUrl}
                    alt={`Scene ${currentIndex + 1}`}
                    className="max-w-full max-h-full object-contain rounded-lg shadow-2xl"
                />

                <div className="absolute bottom-4 left-1/2 -translate-x-1/2 bg-black/70 backdrop-blur-sm text-white px-4 py-2 rounded-lg text-sm whitespace-nowrap">
                    场景 {currentIndex + 1} / {scenes.length}
                    {currentScene.setting && ` • ${currentScene.setting}`}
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
