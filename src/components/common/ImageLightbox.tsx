"use client";

import { useEffect, useCallback } from "react";
import Image from "next/image";
import { X, ChevronLeft, ChevronRight } from "lucide-react";

export interface LightboxImage {
    src: string;
    alt: string;
    title?: string;
}

interface ImageLightboxProps {
    /** Current image to display, null to hide */
    image: LightboxImage | null;
    /** Called when lightbox should close */
    onClose: () => void;
    /** Optional: all images for navigation */
    images?: LightboxImage[];
    /** Optional: current index for navigation */
    currentIndex?: number;
    /** Optional: navigate to a specific index */
    onNavigate?: (index: number) => void;
}

/**
 * A generic image lightbox component for viewing full-size images.
 * Supports single image view or gallery navigation.
 */
export function ImageLightbox({
    image,
    onClose,
    images,
    currentIndex = 0,
    onNavigate,
}: ImageLightboxProps) {
    // Handle ESC key press
    const handleKeyDown = useCallback((e: KeyboardEvent) => {
        if (e.key === "Escape") {
            onClose();
        } else if (e.key === "ArrowLeft" && onNavigate && images && currentIndex > 0) {
            onNavigate(currentIndex - 1);
        } else if (e.key === "ArrowRight" && onNavigate && images && currentIndex < images.length - 1) {
            onNavigate(currentIndex + 1);
        }
    }, [onClose, onNavigate, images, currentIndex]);

    useEffect(() => {
        if (image) {
            document.addEventListener("keydown", handleKeyDown);
            // Prevent body scroll when lightbox is open
            document.body.style.overflow = "hidden";
            return () => {
                document.removeEventListener("keydown", handleKeyDown);
                document.body.style.overflow = "";
            };
        }
    }, [image, handleKeyDown]);

    if (!image) return null;

    const hasPrev = images && currentIndex > 0;
    const hasNext = images && currentIndex < images.length - 1;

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

            {/* Image container */}
            <div
                className="relative w-full max-w-6xl h-[90vh] flex items-center justify-center"
                onClick={(e) => e.stopPropagation()}
            >
                <Image
                    src={image.src}
                    alt={image.alt}
                    fill
                    className="object-contain rounded-lg shadow-2xl"
                    sizes="95vw"
                    priority
                />

                {/* Title / Info */}
                {(image.title || images) && (
                    <div className="absolute bottom-4 left-1/2 -translate-x-1/2 bg-black/70 backdrop-blur-sm text-white px-4 py-2 rounded-lg text-sm whitespace-nowrap z-10 max-w-[80%] truncate">
                        {image.title}
                        {images && images.length > 1 && (
                            <span className="ml-2 opacity-70">
                                {currentIndex + 1} / {images.length}
                            </span>
                        )}
                    </div>
                )}
            </div>

            {/* Navigation buttons */}
            {hasPrev && onNavigate && (
                <button
                    onClick={(e) => {
                        e.stopPropagation();
                        onNavigate(currentIndex - 1);
                    }}
                    className="absolute left-4 top-1/2 -translate-y-1/2 h-12 w-12 rounded-full bg-white/10 backdrop-blur-sm hover:bg-white/20 flex items-center justify-center transition-colors"
                    aria-label="上一张"
                >
                    <ChevronLeft className="h-6 w-6 text-white" />
                </button>
            )}

            {hasNext && onNavigate && (
                <button
                    onClick={(e) => {
                        e.stopPropagation();
                        onNavigate(currentIndex + 1);
                    }}
                    className="absolute right-4 top-1/2 -translate-y-1/2 h-12 w-12 rounded-full bg-white/10 backdrop-blur-sm hover:bg-white/20 flex items-center justify-center transition-colors"
                    aria-label="下一张"
                >
                    <ChevronRight className="h-6 w-6 text-white" />
                </button>
            )}
        </div>
    );
}
