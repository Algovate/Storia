import { useState, useEffect, useCallback } from "react";
import { apiGet } from "@/lib/utils/apiClient";
import type { AppConfig, ProvidersConfig, AIConfig } from "@/lib/config/server";
import type { GitInfo } from "@/lib/utils/gitInfo";

export interface AdminConfigData {
    aiConfig: AIConfig;
    providersConfig: ProvidersConfig;
    appConfig: AppConfig;
    gitInfo: GitInfo;
}

export interface UseAdminConfigReturn {
    data: AdminConfigData | null;
    isLoading: boolean;
    error: string | null;
    refresh: () => Promise<void>;
}

/**
 * Custom hook to fetch admin configuration data
 */
export function useAdminConfig(): UseAdminConfigReturn {
    const [data, setData] = useState<AdminConfigData | null>(null);
    const [isLoading, setIsLoading] = useState(true);
    const [error, setError] = useState<string | null>(null);

    const fetchConfig = useCallback(async () => {
        setIsLoading(true);
        setError(null);

        try {
            const result = await apiGet<AdminConfigData>("/api/admin/config");

            if (result.success && result.data) {
                setData(result.data);
            } else {
                throw new Error(result.error || "Failed to load configuration");
            }
        } catch (err) {
            const errorMessage = err instanceof Error ? err.message : "Unknown error";
            setError(errorMessage);
            console.error("Failed to load admin config:", err);
        } finally {
            setIsLoading(false);
        }
    }, []);

    useEffect(() => {
        fetchConfig();
    }, [fetchConfig]);

    return {
        data,
        isLoading,
        error,
        refresh: fetchConfig,
    };
}
