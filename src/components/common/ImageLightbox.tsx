"use client";

import { useEffect, useState, useRef } from "react";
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
    // Opening protection period to prevent immediate closure from event bubbling
    const [isOpening, setIsOpening] = useState(true);
    // Use ref to track isOpening without causing dependency cycles
    const isOpeningRef = useRef(true);

    useEffect(() => {
        if (image) {
            // Set opening protection period - using RAF + timeout for reliable protection
            setIsOpening(true);
            isOpeningRef.current = true;
            let timeoutId: ReturnType<typeof setTimeout> | undefined;

            // Wait for DOM to be fully rendered before allowing close
            requestAnimationFrame(() => {
                requestAnimationFrame(() => {
                    // Double RAF to ensure rendering is complete
                    timeoutId = setTimeout(() => {
                        setIsOpening(false);
                        isOpeningRef.current = false;
                    }, 300); // 300ms protection period to prevent accidental closure
                });
            });

            // Handle keyboard events
            const handleKeyDown = (e: KeyboardEvent) => {
                if (e.key === "Escape") {
                    // Respect opening protection period - prevent closure during protection period
                    if (isOpeningRef.current) {
                        return;
                    }
                    onClose();
                } else if (e.key === "ArrowLeft" && onNavigate && images && currentIndex > 0) {
                    onNavigate(currentIndex - 1);
                } else if (e.key === "ArrowRight" && onNavigate && images && currentIndex < images.length - 1) {
                    onNavigate(currentIndex + 1);
                }
            };

            document.addEventListener("keydown", handleKeyDown);
            // Prevent body scroll when lightbox is open
            document.body.style.overflow = "hidden";
            return () => {
                if (timeoutId != null) clearTimeout(timeoutId);
                document.removeEventListener("keydown", handleKeyDown);
                document.body.style.overflow = "";
            };
        } else {
            // Reset opening state when lightbox closes
            setIsOpening(false);
            isOpeningRef.current = false;
        }
    }, [image, onClose, onNavigate, images, currentIndex]);

    if (!image) {
        return null;
    }

    const hasPrev = images && currentIndex > 0;
    const hasNext = images && currentIndex < images.length - 1;

    return (
        <div
            className="fixed inset-0 z-[100] bg-black/90 backdrop-blur-sm flex items-center justify-center p-4 animate-in fade-in duration-200"
            onClick={(e) => {
                // Ignore clicks during opening protection period
                if (isOpening) {
                    e.preventDefault();
                    e.stopPropagation();
                    return;
                }
                // Only close on background click, not on any child element
                if (e.target === e.currentTarget) {
                    onClose();
                }
            }}
        >
            {/* Close button */}
            <button
                onMouseDown={(e) => {
                    if (isOpening) {
                        e.preventDefault();
                        e.stopPropagation();
                    }
                }}
                onClick={(e) => {
                    e.stopPropagation();
                    if (isOpening) {
                        return;
                    }
                    onClose();
                }}
                disabled={isOpening}
                className="absolute top-4 right-4 h-10 w-10 rounded-full bg-white/10 backdrop-blur-sm hover:bg-white/20 flex items-center justify-center transition-colors z-10 disabled:opacity-50 disabled:cursor-not-allowed"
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
