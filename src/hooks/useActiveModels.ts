import useSWR from 'swr';

export interface ModelDefinition {
    id: string;
    name: string;
    provider: string;
    type: "image" | "video" | "tts" | "text" | "image_edit";
    description?: string;
    badge?: string;
    enabled: boolean;
}

const fetcher = (url: string) => fetch(url).then((res) => res.json());

export function useActiveModels(type?: string) {
    const { data, error, isLoading } = useSWR<{ models: ModelDefinition[] }>(
        type ? `/api/models?type=${type}` : '/api/models',
        fetcher
    );

    return {
        models: data?.models || [],
        isLoading,
        isError: error,
    };
}
