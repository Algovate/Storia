import { useState, useEffect } from 'react';

interface UseCollapsibleSidebarsProps {
    episodeId: string;
    defaultLeftOpen?: boolean;
    defaultRightOpen?: boolean;
}

export function useCollapsibleSidebars({
    episodeId,
    defaultLeftOpen = true,
    defaultRightOpen = true,
}: UseCollapsibleSidebarsProps) {
    // Storage keys
    const leftKey = `sidebar-left-${episodeId}`;
    const rightKey = `sidebar-right-${episodeId}`;

    // Initialize from localStorage or defaults
    const [isLeftOpen, setIsLeftOpen] = useState(() => {
        if (typeof window === 'undefined') return defaultLeftOpen;
        const stored = localStorage.getItem(leftKey);
        return stored !== null ? JSON.parse(stored) : defaultLeftOpen;
    });

    const [isRightOpen, setIsRightOpen] = useState(() => {
        if (typeof window === 'undefined') return defaultRightOpen;
        const stored = localStorage.getItem(rightKey);
        return stored !== null ? JSON.parse(stored) : defaultRightOpen;
    });

    // Persist to localStorage
    useEffect(() => {
        localStorage.setItem(leftKey, JSON.stringify(isLeftOpen));
    }, [isLeftOpen, leftKey]);

    useEffect(() => {
        localStorage.setItem(rightKey, JSON.stringify(isRightOpen));
    }, [isRightOpen, rightKey]);

    // Keyboard shortcuts
    useEffect(() => {
        const handleKeyDown = (e: KeyboardEvent) => {
            // Cmd/Ctrl + B: Toggle left sidebar
            if ((e.metaKey || e.ctrlKey) && e.key === 'b') {
                e.preventDefault();
                setIsLeftOpen((prev: boolean) => !prev);
            }
            // Cmd/Ctrl + \: Toggle right sidebar
            if ((e.metaKey || e.ctrlKey) && e.key === '\\') {
                e.preventDefault();
                setIsRightOpen((prev: boolean) => !prev);
            }
        };

        window.addEventListener('keydown', handleKeyDown);
        return () => window.removeEventListener('keydown', handleKeyDown);
    }, []);

    return {
        isLeftOpen,
        setIsLeftOpen,
        toggleLeft: () => setIsLeftOpen((prev: boolean) => !prev),
        isRightOpen,
        setIsRightOpen,
        toggleRight: () => setIsRightOpen((prev: boolean) => !prev),
    };
}
