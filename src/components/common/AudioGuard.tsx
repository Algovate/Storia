"use client";

import { useAudioSettings } from "@/hooks/useAudioSettings";
import type { ReactNode } from "react";

/**
 * AudioGuard - Conditionally renders children only when audio is enabled
 * 
 * @example
 * <AudioGuard>
 *   <AudioGenerationButton />
 * </AudioGuard>
 */
interface AudioGuardProps {
    children: ReactNode;
    fallback?: ReactNode;
}

export function AudioGuard({ children, fallback = null }: AudioGuardProps) {
    const { audioEnabled } = useAudioSettings();
    
    if (!audioEnabled) {
        return <>{fallback}</>;
    }
    
    return <>{children}</>;
}
