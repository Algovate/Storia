"use client";

import { X } from "lucide-react";
import { normalizeMediaUrl } from "@/lib/utils/pathUtils";

interface VideoPopupProps {
    videoUrl: string;
    posterUrl?: string | null;
    onClose: () => void;
}

export function VideoPopup({ videoUrl, posterUrl, onClose }: VideoPopupProps) {
    return (
        <div
            className="fixed inset-0 z-[100] bg-black/90 backdrop-blur-sm flex items-center justify-center p-4 animate-in fade-in duration-200"
            onClick={onClose}
        >
            {/* Close button */}
            <button
                onClick={onClose}
                className="absolute top-4 right-4 h-10 w-10 rounded-full bg-white/10 backdrop-blur-sm hover:bg-white/20 flex items-center justify-center transition-colors z-10"
                aria-label="关闭"
            >
                <X className="h-5 w-5 text-white" />
            </button>

            {/* Video container */}
            <div
                className="relative w-full max-w-6xl aspect-video bg-black rounded-lg overflow-hidden shadow-2xl"
                onClick={(e) => e.stopPropagation()}
            >
                <video
                    src={normalizeMediaUrl(videoUrl) ?? videoUrl}
                    poster={posterUrl || undefined}
                    className="w-full h-full object-contain"
                    style={{
                        filter: "contrast(1.15) saturate(1.2) brightness(1.05)",
                    }}
                    controls
                    autoPlay
                    onEnded={onClose}
                />
            </div>
        </div>
    );
}
