import { Input } from "@/components/ui";
import { ChevronDown } from "lucide-react";
import { cn } from "@/lib/infra/utils";

interface Series {
    id: string;
    name: string;
}

interface SeriesSelectorProps {
    seriesList: Series[];
    seriesId: string | null;
    onSeriesChange: (seriesId: string | null) => void;
    episodeNumber: number | null;
    onEpisodeNumberChange: (num: number | null) => void;
    episodeConflict: boolean;
    isCheckingEpisode: boolean;
    suggestedEpisodeNumber: number | null;
    disabled?: boolean;
}

export function SeriesSelector({
    seriesList,
    seriesId,
    onSeriesChange,
    episodeNumber,
    onEpisodeNumberChange,
    episodeConflict,
    isCheckingEpisode,
    suggestedEpisodeNumber,
    disabled = false,
}: SeriesSelectorProps) {
    return (
        <div className="space-y-2 pt-2">
            <div className="space-y-1">
                <label className="text-xs text-muted-foreground">系列</label>
                <div className="relative">
                    <select
                        value={seriesId || ""}
                        onChange={(e) => onSeriesChange(e.target.value || null)}
                        disabled={disabled}
                        className="w-full h-8 px-2 pr-7 rounded border bg-background text-xs focus:ring-1 focus:ring-primary/30 appearance-none"
                    >
                        <option value="">选择系列</option>
                        {seriesList.map((series) => (
                            <option key={series.id} value={series.id}>
                                {series.name}
                            </option>
                        ))}
                    </select>
                    <ChevronDown className="absolute right-2 top-1/2 -translate-y-1/2 h-3 w-3 text-muted-foreground pointer-events-none" />
                </div>
            </div>
            <div className="space-y-1">
                <label className="text-xs text-muted-foreground">编号</label>
                <Input
                    type="number"
                    min={1}
                    value={episodeNumber || ""}
                    onChange={(e) => onEpisodeNumberChange(e.target.value ? parseInt(e.target.value) : null)}
                    placeholder="1"
                    disabled={disabled || !seriesId}
                    className="h-8 text-xs"
                />
                {seriesId && (
                    <p className={cn("text-[11px]", episodeConflict ? "text-red-600" : "text-muted-foreground")}>
                        {isCheckingEpisode ? "检查中..." : episodeConflict ? "已占用" : "可用"}
                        {suggestedEpisodeNumber && (
                            <button
                                type="button"
                                onClick={() => onEpisodeNumberChange(suggestedEpisodeNumber)}
                                className="ml-1 text-primary hover:underline"
                            >
                                (建议:{suggestedEpisodeNumber})
                            </button>
                        )}
                    </p>
                )}
            </div>
        </div>
    );
}
