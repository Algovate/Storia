import { Search } from "lucide-react";
import { Input } from "@/components/ui/Input";
import { CompactSelect } from "@/components/ui/CompactSelect";

interface ModelFiltersProps {
    searchQuery: string;
    setSearchQuery: (query: string) => void;
    selectedProvider: string;
    setSelectedProvider: (provider: string) => void;
    providers: string[];
}

export function ModelFilters({
    searchQuery,
    setSearchQuery,
    selectedProvider,
    setSelectedProvider,
    providers,
}: ModelFiltersProps) {
    const providerOptions = [
        { value: "all", label: "所有提供商" },
        ...providers.map(p => ({ value: p, label: p }))
    ];

    return (
        <div className="flex gap-2 items-center w-full md:w-auto">
            <div className="relative w-full md:w-64">
                <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                <Input
                    placeholder="搜索模型..."
                    className="pl-9 bg-background h-10"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                />
            </div>
            <div className="w-full md:w-48">
                <CompactSelect
                    label=""
                    value={selectedProvider}
                    options={providerOptions}
                    onChange={setSelectedProvider}
                />
            </div>
        </div>
    );
}
