import { useState, useCallback } from 'react';

export function useResizableSidebar(initialWidth: number = 450) {
    const [sidebarWidth, setSidebarWidth] = useState(initialWidth);
    const [isResizing, setIsResizing] = useState(false);

    const startResizing = useCallback((e: React.MouseEvent) => {
        setIsResizing(true);
        e.preventDefault();

        const startX = e.clientX;
        const startWidth = sidebarWidth;

        const onMouseMove = (e: MouseEvent) => {
            const newWidth = startWidth + (e.clientX - startX);
            // Clamp width between 300px and 800px (or 60% of screen)
            const maxWidth = Math.min(800, window.innerWidth * 0.6);
            setSidebarWidth(Math.max(300, Math.min(newWidth, maxWidth)));
        };

        const onMouseUp = () => {
            setIsResizing(false);
            document.removeEventListener('mousemove', onMouseMove);
            document.removeEventListener('mouseup', onMouseUp);
            document.body.style.cursor = 'default';
            document.body.style.userSelect = 'auto';
        };

        document.addEventListener('mousemove', onMouseMove);
        document.addEventListener('mouseup', onMouseUp);
        document.body.style.cursor = 'col-resize';
        document.body.style.userSelect = 'none';
    }, [sidebarWidth]);

    return {
        sidebarWidth,
        isResizing,
        startResizing
    };
}
