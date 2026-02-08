import { useState, useEffect } from "react";

export type TTSEngine = "minimax" | "volcengine" | "gemini";

interface TTSEngineResponse {
    engine: TTSEngine;
    model: string;
}

/**
 * Custom hook to fetch and cache the current TTS engine configuration
 * @returns The current TTS engine, loading state, and any error
 */
export function useTTSEngine() {
    const [engine, setEngine] = useState<TTSEngine | null>(null);
    const [isLoading, setIsLoading] = useState(true);
    const [error, setError] = useState<Error | null>(null);

    useEffect(() => {
        fetch("/api/tts-engine")
            .then((res) => {
                if (!res.ok) {
                    throw new Error(`HTTP ${res.status}: ${res.statusText}`);
                }
                return res.json();
            })
            .then((data: TTSEngineResponse) => {
                setEngine(data.engine);
                setError(null);
            })
            .catch((err) => {
                console.error("[useTTSEngine] Failed to fetch TTS engine:", err);
                setError(err);
                // Fallback to minimax as default
                setEngine("minimax");
            })
            .finally(() => {
                setIsLoading(false);
            });
    }, []);

    return { engine, isLoading, error };
}
