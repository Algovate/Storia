"use client";

import { useState, useMemo } from "react";
import { EpisodeBrief } from "@/types/planning";
import { StoryArc } from "@/lib/ai/story/types";
import {
    Button, Badge
} from "@/components/ui";
import {
    Table, TableBody, TableCell, TableHead, TableHeader, TableRow
} from "@/components/ui/table";
import { Edit, Trash2, Video, FileText, Search, X, ChevronDown, ChevronUp, ArrowUpDown, CheckSquare, Square, Minus, Wand2 } from "lucide-react";
import { cn } from "@/lib/infra/utils";
import { useBulkSelection } from "@/hooks/useBulkSelection";

interface EpisodeListViewProps {
    briefs: EpisodeBrief[];
    arcs: StoryArc[];
    onEditBrief: (brief: EpisodeBrief) => void;
    onDeleteBrief: (id: string) => void;
    onCreateEpisode: (brief: EpisodeBrief) => void;
    onExpandToStory?: (brief: EpisodeBrief) => void;
    onBulkCreateEpisodes?: (briefIds: string[]) => Promise<void>;
    onBulkDelete?: (briefIds: string[]) => Promise<void>;
}

type SortField = "episodeNumber" | "title" | "status";
type SortDirection = "asc" | "desc";

export function EpisodeListView({
    briefs,
    arcs,
    onEditBrief,
    onDeleteBrief,
    onCreateEpisode,
    onExpandToStory,
    onBulkCreateEpisodes,
    onBulkDelete
}: EpisodeListViewProps) {
    // Filter and sort state
    const [statusFilter, setStatusFilter] = useState<string>("all");
    const [searchQuery, setSearchQuery] = useState("");
    const [sortField, setSortField] = useState<SortField>("episodeNumber");
    const [sortDirection, setSortDirection] = useState<SortDirection>("asc");
    const [isBulkActionLoading, setIsBulkActionLoading] = useState(false);

    const getArcName = (arcId?: string | null) => {
        if (!arcId) return "-";
        const arc = arcs.find(a => a.id === arcId);
        return arc ? arc.name : "未知剧情弧";
    };

    const getStatusBadge = (brief: EpisodeBrief) => {
        if (brief.linkedEpisode) {
            return (
                <Badge variant="secondary" className="bg-green-100 text-green-800 hover:bg-green-100 border-green-200">
                    <Video className="w-3 h-3 mr-1" />
                    已生成剧集
                </Badge>
            );
        }

        switch (brief.status) {
            case "generated":
                return <Badge variant="outline" className="border-blue-200 text-blue-700 bg-blue-50">AI 生成</Badge>;
            case "approved":
                return <Badge variant="outline" className="border-green-200 text-green-700 bg-green-50">已确认</Badge>;
            default:
                return <Badge variant="outline" className="border-gray-200 text-gray-500">草稿</Badge>;
        }
    };

    const handleSort = (field: SortField) => {
        if (sortField === field) {
            setSortDirection(sortDirection === "asc" ? "desc" : "asc");
        } else {
            setSortField(field);
            setSortDirection("asc");
        }
    };

    const getSortIcon = (field: SortField) => {
        if (sortField !== field) return <ArrowUpDown className="w-3.5 h-3.5 ml-1 text-muted-foreground" />;
        return sortDirection === "asc"
            ? <ChevronUp className="w-3.5 h-3.5 ml-1" />
            : <ChevronDown className="w-3.5 h-3.5 ml-1" />;
    };

    // Filter and sort briefs
    const filteredAndSortedBriefs = useMemo(() => {
        let filtered = briefs;

        // Status filter
        if (statusFilter !== "all") {
            if (statusFilter === "created") {
                filtered = filtered.filter(b => !!b.linkedEpisode);
            } else {
                filtered = filtered.filter(b => !b.linkedEpisode && b.status === statusFilter);
            }
        }

        // Search filter
        if (searchQuery.trim()) {
            const query = searchQuery.toLowerCase();
            filtered = filtered.filter(b =>
                b.title?.toLowerCase().includes(query) ||
                b.synopsis?.toLowerCase().includes(query)
            );
        }

        // Sort
        const sorted = [...filtered].sort((a, b) => {
            let comparison = 0;

            switch (sortField) {
                case "episodeNumber":
                    comparison = a.episodeNumber - b.episodeNumber;
                    break;
                case "title":
                    comparison = (a.title || "").localeCompare(b.title || "");
                    break;
                case "status":
                    const statusValue = (brief: EpisodeBrief) => {
                        if (brief.linkedEpisode) return 4;
                        if (brief.status === "approved") return 3;
                        if (brief.status === "generated") return 2;
                        return 1;
                    };
                    comparison = statusValue(a) - statusValue(b);
                    break;
            }

            return sortDirection === "asc" ? comparison : -comparison;
        });

        return sorted;
    }, [briefs, statusFilter, searchQuery, sortField, sortDirection]);

    // Bulk selection
    const {
        selectedIds,
        selectedCount,
        toggleSelection,
        toggleAll,
        clearSelection,
        isSelected,
        isAllSelected,
        isSomeSelected
    } = useBulkSelection(filteredAndSortedBriefs);

    const activeFilterCount = (statusFilter !== "all" ? 1 : 0) + (searchQuery ? 1 : 0);

    const handleBulkCreate = async () => {
        if (!onBulkCreateEpisodes || selectedCount === 0) return;

        setIsBulkActionLoading(true);
        try {
            await onBulkCreateEpisodes(Array.from(selectedIds));
            clearSelection();
        } finally {
            setIsBulkActionLoading(false);
        }
    };

    const handleBulkDeleteClick = async () => {
        if (!onBulkDelete || selectedCount === 0) return;

        if (!confirm(`确定要删除选中的 ${selectedCount} 个分集吗？此操作无法撤销。`)) return;

        setIsBulkActionLoading(true);
        try {
            await onBulkDelete(Array.from(selectedIds));
            clearSelection();
        } finally {
            setIsBulkActionLoading(false);
        }
    };

    // Count briefs without linked episodes for bulk create
    const selectedWithoutEpisodes = filteredAndSortedBriefs
        .filter(b => selectedIds.has(b.id) && !b.linkedEpisode)
        .length;

    return (
        <div className="space-y-4">
            {/* Filter Toolbar */}
            <div className="flex items-center gap-3 p-4 rounded-lg border bg-card">
                {/* Search */}
                <div className="relative flex-1 max-w-sm">
                    <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" aria-hidden="true" />
                    <input
                        type="text"
                        placeholder="搜索标题或剧情..."
                        value={searchQuery}
                        onChange={(e) => setSearchQuery(e.target.value)}
                        className="w-full h-9 pl-9 pr-9 text-sm border rounded-md bg-background focus:outline-none focus:ring-2 focus:ring-ring"
                        aria-label="搜索分集"
                    />
                    {searchQuery && (
                        <button
                            onClick={() => setSearchQuery("")}
                            className="absolute right-2 top-1/2 -translate-y-1/2 p-1 hover:bg-muted rounded"
                            aria-label="清除搜索"
                        >
                            <X className="h-3.5 w-3.5 text-muted-foreground" aria-hidden="true" />
                        </button>
                    )}
                </div>

                {/* Status Filter */}
                <select
                    value={statusFilter}
                    onChange={(e) => setStatusFilter(e.target.value)}
                    className="h-9 px-3 text-sm border rounded-md bg-background focus:outline-none focus:ring-2 focus:ring-ring"
                    aria-label="按状态筛选"
                >
                    <option value="all">全部状态</option>
                    <option value="draft">草稿</option>
                    <option value="approved">已确认</option>
                    <option value="generated">AI 生成</option>
                    <option value="created">已生成剧集</option>
                </select>

                {/* Active Filters Indicator */}
                {activeFilterCount > 0 && (
                    <div className="flex items-center gap-2 text-sm text-muted-foreground">
                        <Badge variant="secondary" className="bg-primary/10 text-primary hover:bg-primary/10">
                            {activeFilterCount} 个筛选
                        </Badge>
                        <button
                            onClick={() => {
                                setStatusFilter("all");
                                setSearchQuery("");
                            }}
                            className="text-xs text-primary hover:underline"
                        >
                            清除
                        </button>
                    </div>
                )}
            </div>

            {/* Bulk Action Bar */}
            {selectedCount > 0 && (
                <div className="flex items-center justify-between p-3 rounded-lg border bg-primary/5 border-primary/20">
                    <div className="flex items-center gap-3">
                        <span className="text-sm font-medium">
                            已选中 {selectedCount} 个分集
                        </span>
                        <Button
                            variant="ghost"
                            size="sm"
                            onClick={clearSelection}
                            className="h-7 text-xs"
                        >
                            清除选择
                        </Button>
                    </div>
                    <div className="flex items-center gap-2">
                        {selectedWithoutEpisodes > 0 && onBulkCreateEpisodes && (
                            <Button
                                variant="default"
                                size="sm"
                                onClick={handleBulkCreate}
                                disabled={isBulkActionLoading}
                                className="h-8"
                            >
                                <FileText className="w-3.5 h-3.5 mr-1.5" />
                                创建剧集 ({selectedWithoutEpisodes})
                            </Button>
                        )}
                        {onBulkDelete && (
                            <Button
                                variant="destructive"
                                size="sm"
                                onClick={handleBulkDeleteClick}
                                disabled={isBulkActionLoading}
                                className="h-8"
                            >
                                <Trash2 className="w-3.5 h-3.5 mr-1.5" />
                                删除 ({selectedCount})
                            </Button>
                        )}
                    </div>
                </div>
            )}

            {/* Table */}
            <div className="rounded-md border bg-card">
                <Table>
                    <TableHeader>
                        <TableRow>
                            <TableHead className="w-[40px]">
                                <button
                                    onClick={toggleAll}
                                    className="flex items-center justify-center w-full"
                                    title={isAllSelected ? "取消全选" : "全选"}
                                >
                                    {isAllSelected ? (
                                        <CheckSquare className="w-4 h-4 text-primary" />
                                    ) : isSomeSelected ? (
                                        <Minus className="w-4 h-4 text-primary" />
                                    ) : (
                                        <Square className="w-4 h-4 text-muted-foreground" />
                                    )}
                                </button>
                            </TableHead>
                            <TableHead className="w-[80px]">
                                <button
                                    onClick={() => handleSort("episodeNumber")}
                                    className="flex items-center hover:text-foreground"
                                >
                                    集数
                                    {getSortIcon("episodeNumber")}
                                </button>
                            </TableHead>
                            <TableHead className="w-[200px]">
                                <button
                                    onClick={() => handleSort("title")}
                                    className="flex items-center hover:text-foreground"
                                >
                                    标题
                                    {getSortIcon("title")}
                                </button>
                            </TableHead>
                            <TableHead className="min-w-[300px]">剧情梗概</TableHead>
                            <TableHead className="w-[150px]">剧情弧</TableHead>
                            <TableHead className="w-[120px]">
                                <button
                                    onClick={() => handleSort("status")}
                                    className="flex items-center hover:text-foreground"
                                >
                                    状态
                                    {getSortIcon("status")}
                                </button>
                            </TableHead>
                            <TableHead className="text-right">操作</TableHead>
                        </TableRow>
                    </TableHeader>
                    <TableBody>
                        {filteredAndSortedBriefs.length === 0 ? (
                            <TableRow>
                                <TableCell colSpan={7} className="h-32 text-center">
                                    <div className="flex flex-col items-center gap-2 text-muted-foreground">
                                        <Search className="h-8 w-8 opacity-50" />
                                        <p className="text-sm">
                                            {searchQuery || statusFilter !== "all"
                                                ? "没有匹配的分集"
                                                : "暂无分集规划，请点击右上角添加。"}
                                        </p>
                                    </div>
                                </TableCell>
                            </TableRow>
                        ) : (
                            filteredAndSortedBriefs.map((brief) => (
                                <TableRow key={brief.id} className="group">
                                    <TableCell>
                                        <button
                                            onClick={() => toggleSelection(brief.id)}
                                            className="flex items-center justify-center w-full"
                                        >
                                            {isSelected(brief.id) ? (
                                                <CheckSquare className="w-4 h-4 text-primary" />
                                            ) : (
                                                <Square className="w-4 h-4 text-muted-foreground opacity-0 group-hover:opacity-100 transition-opacity" />
                                            )}
                                        </button>
                                    </TableCell>
                                    <TableCell className="font-medium">
                                        <span className="inline-flex items-center justify-center w-8 h-8 rounded-full bg-secondary/50 text-xs font-bold text-muted-foreground">
                                            {brief.episodeNumber}
                                        </span>
                                    </TableCell>
                                    <TableCell className="font-medium">
                                        {brief.title || "未命名剧集"}
                                    </TableCell>
                                    <TableCell>
                                        <p className="line-clamp-2 text-sm text-muted-foreground" title={brief.synopsis}>
                                            {brief.synopsis}
                                        </p>
                                    </TableCell>
                                    <TableCell>
                                        <span className="text-sm text-muted-foreground">
                                            {getArcName(brief.arcId)}
                                        </span>
                                    </TableCell>
                                    <TableCell>
                                        {getStatusBadge(brief)}
                                    </TableCell>
                                    <TableCell className="text-right">
                                        <div className="flex items-center justify-end gap-2 opacity-0 group-hover:opacity-100 transition-opacity">
                                            {brief.linkedEpisode ? (
                                                <Button
                                                    variant="outline"
                                                    size="sm"
                                                    className="h-8"
                                                    href={`/episodes/${brief.linkedEpisode.id}`}
                                                >
                                                    <Video className="w-3.5 h-3.5 mr-1.5" />
                                                    去制作
                                                </Button>
                                            ) : (
                                                <Button
                                                    variant="secondary"
                                                    size="sm"
                                                    className="h-8"
                                                    onClick={() => onCreateEpisode(brief)}
                                                >
                                                    <FileText className="w-3.5 h-3.5 mr-1.5" />
                                                    创建剧集
                                                </Button>
                                            )}
                                            {onExpandToStory && (
                                                <Button
                                                    type="button"
                                                    variant="outline"
                                                    size="sm"
                                                    className="h-8"
                                                    onClick={() => onExpandToStory(brief)}
                                                >
                                                    <Wand2 className="w-3.5 h-3.5 mr-1.5" />
                                                    AI 展开
                                                </Button>
                                            )}

                                            <Button
                                                variant="ghost"
                                                size="icon"
                                                className="h-8 w-8"
                                                onClick={() => onEditBrief(brief)}
                                            >
                                                <Edit className="h-4 w-4 text-muted-foreground" />
                                            </Button>

                                            <Button
                                                variant="ghost"
                                                size="icon"
                                                className="h-8 w-8 hover:bg-destructive/10 hover:text-destructive"
                                                onClick={() => onDeleteBrief(brief.id)}
                                            >
                                                <Trash2 className="h-4 w-4" />
                                            </Button>
                                        </div>
                                    </TableCell>
                                </TableRow>
                            ))
                        )}
                    </TableBody>
                </Table>
            </div>

            {/* Results summary */}
            <div className="text-xs text-muted-foreground text-center">
                显示 {filteredAndSortedBriefs.length} / {briefs.length} 个分集
            </div>
        </div>
    );
}
