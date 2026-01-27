
import { useState, useRef, useEffect, useCallback } from "react";

interface PortalPosition {
    top: number;
    left: number;
    width: number;
}

interface UsePortalPositionOptions {
    width?: number; // Width of the dropdown in px. Default 256
    offsetY?: number; // Vertical offset. Default 4
}

export function usePortalPosition({ width = 256, offsetY = 4 }: UsePortalPositionOptions = {}) {
    const [isOpen, setIsOpen] = useState(false);
    const [position, setPosition] = useState<PortalPosition | null>(null);
    const triggerRef = useRef<HTMLElement>(null);

    const toggle = useCallback(() => {
        if (isOpen) {
            setIsOpen(false);
            return;
        }

        if (triggerRef.current) {
            const rect = triggerRef.current.getBoundingClientRect();
            // Calculate position: align right edge of dropdown with right edge of button
            let left = rect.right - width;

            // If it goes off-screen to the left, align with left edge
            if (left < 10) left = rect.left;

            setPosition({
                top: rect.bottom + offsetY,
                left: left,
                width: width
            });
            setIsOpen(true);
        }
    }, [isOpen, width, offsetY]);

    const close = useCallback(() => setIsOpen(false), []);

    // Close on window resize to avoid detached dropdowns
    useEffect(() => {
        const handleResize = () => setIsOpen(false);
        window.addEventListener('resize', handleResize);
        return () => window.removeEventListener('resize', handleResize);
    }, []);

    // Close on scroll to avoid detached dropdowns (simpler than tracking all scroll parents)
    useEffect(() => {
        const handleScroll = () => setIsOpen(false);
        if (isOpen) {
            window.addEventListener('scroll', handleScroll, true);
        }
        return () => window.removeEventListener('scroll', handleScroll, true);
    }, [isOpen]);

    return {
        isOpen,
        position,
        triggerRef,
        toggle,
        close,
        setIsOpen // Exported in case manual control is needed
    };
}
