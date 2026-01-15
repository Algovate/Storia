import useSWR from 'swr';

export interface ModelDefinition {
    id: string;
    name: string;
    provider: string;
    type: "image" | "video" | "tts" | "text" | "image_edit";
    description?: string;
    badge?: string;
    enabled: boolean;
    detailedCapabilities?: Record<string, unknown>;
}

const fetcher = (url: string) => fetch(url).then((res) => res.json());

export function useActiveModels(type?: string, options?: { withCapabilities?: boolean }) {
    const url = type 
        ? `/api/models?type=${type}${options?.withCapabilities ? '&capabilities=true' : ''}`
        : `/api/models${options?.withCapabilities ? '?capabilities=true' : ''}`;
    
    const { data, error, isLoading } = useSWR<{ models: ModelDefinition[] }>(url, fetcher);

    return {
        models: data?.models || [],
        isLoading,
        isError: error,
    };
}
