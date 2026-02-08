import { useMemo, useState } from "react";

interface Searchable {
    name: string;
    description?: string | null;
    storyRole?: string | null;
    appearance?: string | null;
}

interface UseCharacterSearchReturn<T extends Searchable> {
    searchQuery: string;
    setSearchQuery: (query: string) => void;
    filteredItems: T[];
    clearSearch: () => void;
}

/**
 * Custom hook for character search/filter functionality
 * @param items - Array of searchable items
 * @returns Search state and filtered results
 */
export function useCharacterSearch<T extends Searchable>(
    items: T[]
): UseCharacterSearchReturn<T> {
    const [searchQuery, setSearchQuery] = useState("");

    const filteredItems = useMemo(() => {
        if (!searchQuery) return items;
        const lower = searchQuery.toLowerCase();
        return items.filter(item =>
            item.name.toLowerCase().includes(lower) ||
            item.description?.toLowerCase().includes(lower) ||
            item.storyRole?.toLowerCase().includes(lower) ||
            item.appearance?.toLowerCase().includes(lower)
        );
    }, [items, searchQuery]);

    const clearSearch = () => setSearchQuery("");

    return {
        searchQuery,
        setSearchQuery,
        filteredItems,
        clearSearch,
    };
}
