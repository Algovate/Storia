"use client";

import { Search, Grid3x3, List, X } from "lucide-react";
import { Button } from "@/components/ui";
import type { EpisodeFilters } from "@/lib/episode/filters";
import {
    STATUS_FILTER_OPTIONS,
    MODE_FILTER_OPTIONS,
    SORT_OPTIONS,
} from "@/lib/episode/filters";
import { FilterDropdown } from "./FilterDropdown";
import { useClickOutside } from "@/hooks/useClickOutside";
import { useState, useRef, useCallback } from "react";

interface EpisodeToolbarProps {
    filters: EpisodeFilters;
    seriesOptions: Array<{ value: string; label: string }>;
    onSearchChange: (search: string) => void;
    onStatusChange: (status: EpisodeFilters["status"]) => void;
    onModeChange: (mode: EpisodeFilters["mode"]) => void;
    onSeriesChange: (seriesId: string) => void;
    onSortChange: (sort: EpisodeFilters["sort"]) => void;
    viewMode: "grid" | "list";
    onViewModeChange: (mode: "grid" | "list") => void;
    onResetFilters: () => void;
    resultCount: number;
    totalCount: number;
}

export function EpisodeToolbar({
    filters,
    seriesOptions,
    onSearchChange,
    onStatusChange,
    onModeChange,
    onSeriesChange,
    onSortChange,
    viewMode,
    onViewModeChange,
    onResetFilters,
    resultCount,
    totalCount,
}: EpisodeToolbarProps) {
    const [showStatusMenu, setShowStatusMenu] = useState(false);
    const [showModeMenu, setShowModeMenu] = useState(false);
    const [showSeriesMenu, setShowSeriesMenu] = useState(false);
    const [showSortMenu, setShowSortMenu] = useState(false);
    const statusMenuRef = useRef<HTMLDivElement>(null);
    const modeMenuRef = useRef<HTMLDivElement>(null);
    const seriesMenuRef = useRef<HTMLDivElement>(null);
    const sortMenuRef = useRef<HTMLDivElement>(null);

    // Close menus when clicking outside
    const closeAllMenus = useCallback(() => {
        setShowStatusMenu(false);
        setShowModeMenu(false);
        setShowSeriesMenu(false);
        setShowSortMenu(false);
    }, []);

    useClickOutside([statusMenuRef, modeMenuRef, seriesMenuRef, sortMenuRef], closeAllMenus);

    const hasActiveFilters = filters.search || filters.status !== "all" || filters.mode !== "all" || (filters.seriesId && filters.seriesId !== "all");

    return (
        <div className="space-y-4">
            {/* Main toolbar */}
            <div className="flex flex-col sm:flex-row gap-3">
                {/* Search */}
                <div className="flex-1 relative">
                    <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                    <input
                        type="text"
                        placeholder="搜索剧集名称或描述..."
                        value={filters.search}
                        onChange={(e) => onSearchChange(e.target.value)}
                        className="w-full pl-10 pr-10 h-10 rounded-lg border border-input bg-background text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2"
                    />
                    {filters.search && (
                        <button
                            onClick={() => onSearchChange("")}
                            className="absolute right-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground hover:text-foreground"
                        >
                            <X className="h-4 w-4" />
                        </button>
                    )}
                </div>

                {/* Filter buttons */}
                <div className="flex items-center gap-2 flex-wrap">
                    {/* Status filter */}
                    <FilterDropdown
                        ref={statusMenuRef}
                        options={STATUS_FILTER_OPTIONS}
                        value={filters.status}
                        onChange={onStatusChange as (value: string) => void}
                        isOpen={showStatusMenu}
                        onToggle={() => setShowStatusMenu(!showStatusMenu)}
                        buttonLabel="状态"
                        showActiveIndicator
                        menuWidth="w-48"
                    />

                    {/* Mode filter */}
                    <FilterDropdown
                        ref={modeMenuRef}
                        options={MODE_FILTER_OPTIONS}
                        value={filters.mode}
                        onChange={onModeChange as (value: string) => void}
                        isOpen={showModeMenu}
                        onToggle={() => setShowModeMenu(!showModeMenu)}
                        buttonLabel="类型"
                        showActiveIndicator
                        menuWidth="w-40"
                    />

                    {/* Series filter */}
                    {seriesOptions.length > 1 && (
                        <FilterDropdown
                            ref={seriesMenuRef}
                            options={seriesOptions}
                            value={filters.seriesId || "all"}
                            onChange={onSeriesChange}
                            isOpen={showSeriesMenu}
                            onToggle={() => setShowSeriesMenu(!showSeriesMenu)}
                            buttonLabel="系列"
                            showActiveIndicator={!!filters.seriesId && filters.seriesId !== "all"}
                            menuWidth="w-48"
                        />
                    )}

                    {/* Sort */}
                    <FilterDropdown
                        ref={sortMenuRef}
                        options={SORT_OPTIONS}
                        value={filters.sort}
                        onChange={onSortChange as (value: string) => void}
                        isOpen={showSortMenu}
                        onToggle={() => setShowSortMenu(!showSortMenu)}
                        buttonLabel="排序"
                        menuWidth="w-40"
                    />

                    {/* View mode toggle */}
                    <div className="flex items-center border rounded-lg p-1">
                        <Button
                            variant={viewMode === "grid" ? "default" : "ghost"}
                            size="sm"
                            onClick={() => onViewModeChange("grid")}
                            className="h-8 px-3"
                        >
                            <Grid3x3 className="h-4 w-4" />
                        </Button>
                        <Button
                            variant={viewMode === "list" ? "default" : "ghost"}
                            size="sm"
                            onClick={() => onViewModeChange("list")}
                            className="h-8 px-3"
                        >
                            <List className="h-4 w-4" />
                        </Button>
                    </div>
                </div>
            </div>

            {/* Active filters and results count */}
            {(hasActiveFilters || resultCount !== totalCount) && (
                <div className="flex items-center justify-between text-sm">
                    <div className="flex items-center gap-2 flex-wrap">
                        <span className="text-muted-foreground">
                            显示 {resultCount} / {totalCount} 个剧集
                        </span>
                        {hasActiveFilters && (
                            <Button
                                variant="ghost"
                                size="sm"
                                onClick={onResetFilters}
                                className="h-7 px-2 text-xs"
                            >
                                <X className="h-3 w-3 mr-1" />
                                清除筛选
                            </Button>
                        )}
                    </div>
                </div>
            )}
        </div>
    );
}
