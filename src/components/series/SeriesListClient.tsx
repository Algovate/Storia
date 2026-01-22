"use client";

import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import {
    Button,
    Card,
    CardContent,
    Dialog,
    DialogContent,
    DialogFooter,
    DialogHeader,
    DialogTitle,
    RelativeTime,
    useToast,
} from "@/components/ui";
import { CalendarDays, ChevronRight, Layers, LineChart, ListFilter, Loader2, Plus, Sparkles } from "lucide-react";import { SeriesCard } from "@/components/dashboard";
import { DeleteSeriesDialog } from "./DeleteSeriesDialog";
import { REPRESENTATION_TYPES, STYLE_PRESET_CATALOG, type RepresentationType } from "@/lib/style/profiles";

interface Series {
    id: string;
    name: string;
    description: string | null;
    updatedAt?: Date | string;
    _count?: {
        episodes?: number;
        characters?: number;
        locations?: number;
    };
}

interface SeriesListClientProps {
    initialSeries: Series[];
    viewMode?: "list" | "grid";
    selectedId?: string | null;
    onSelect?: (id: string | null) => void;
    hideCreateAction?: boolean;
}

export function SeriesListClient({
    initialSeries,
    viewMode = "grid",
    selectedId,
    onSelect,
    hideCreateAction = false,
}: SeriesListClientProps) {
    const router = useRouter();
    const toast = useToast();

    const [isCreateDialogOpen, setIsCreateDialogOpen] = useState(false);
    const [isCreating, setIsCreating] = useState(false);
    const [newSeriesName, setNewSeriesName] = useState("");
    const [newSeriesDescription, setNewSeriesDescription] = useState("");
    const [newSeriesType, setNewSeriesType] = useState<RepresentationType>("three_d");
    const [newSeriesStyle, setNewSeriesStyle] = useState<string>("toy_plastic");

    const [deleteDialogState, setDeleteDialogState] = useState<{
        isOpen: boolean;
        seriesId: string | null;
        seriesName: string;
        requiresForce: boolean;
        isDeleting: boolean;
    }>({
        isOpen: false,
        seriesId: null,
        seriesName: "",
        requiresForce: false,
        isDeleting: false,
    });

    const series = initialSeries;
    const seriesCount = series.length;
    const totalEpisodes = series.reduce((sum, item) => sum + (item._count?.episodes || 0), 0);
    const totalCharacters = series.reduce((sum, item) => sum + (item._count?.characters || 0), 0);
    const totalLocations = series.reduce((sum, item) => sum + (item._count?.locations || 0), 0);
    const mostRecentSeries = series[0];

    const statusCards = useMemo(() => (
        [
            {
                label: "系列规模",
                value: seriesCount,
                helper: `${totalEpisodes} 部剧集`,
                icon: Layers,
                tone: "text-sky-600 bg-sky-500/10",
            },
            {
                label: "角色库",
                value: totalCharacters,
                helper: "已沉淀角色",
                icon: LineChart,
                tone: "text-emerald-600 bg-emerald-500/10",
            },
            {
                label: "地点库",
                value: totalLocations,
                helper: "沉淀世界设定",
                icon: CalendarDays,
                tone: "text-amber-600 bg-amber-500/10",
            },
        ]
    ), [seriesCount, totalCharacters, totalEpisodes, totalLocations]);

    async function handleCreateSeries() {
        if (!newSeriesName.trim()) {
            toast.error("请输入系列名称");
            return;
        }

        setIsCreating(true);
        try {
            const res = await fetch("/api/series", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({
                    name: newSeriesName.trim(),
                    description: newSeriesDescription.trim() || null,
                    representationType: newSeriesType,
                    stylePreset: newSeriesStyle,
                }),
            });

            if (!res.ok) {
                const data = await res.json();
                throw new Error(data.error || "创建失败");
            }

            const newSeries = await res.json();
            toast.success("系列创建成功");
            resetCreateForm();
            router.push(`/series/${newSeries.id}`);
        } catch (error) {
            const msg = error instanceof Error ? error.message : "创建失败";
            toast.error(msg);
        } finally {
            setIsCreating(false);
        }
    }

    function resetCreateForm() {
        setIsCreateDialogOpen(false);
        setNewSeriesName("");
        setNewSeriesDescription("");
        setNewSeriesType("three_d");
        setNewSeriesStyle("toy_plastic");
    }

    async function handleDeleteSeries(id: string, force = false) {
        if (!id) return;

        setDeleteDialogState(prev => ({ ...prev, isDeleting: true }));

        try {
            const url = force ? `/api/series/${id}?force=true` : `/api/series/${id}`;
            const res = await fetch(url, { method: "DELETE" });

            if (res.ok) {
                toast.success("系列已删除");
                setDeleteDialogState(prev => ({ ...prev, isOpen: false }));
                router.refresh();
                return;
            }

            const data = await res.json();

            if (res.status === 400 && !force) {
                setDeleteDialogState(prev => ({
                    ...prev,
                    isDeleting: false,
                    requiresForce: true,
                }));
            } else {
                throw new Error(data.error || "删除失败");
            }
        } catch (error) {
            const msg = error instanceof Error ? error.message : "删除失败";
            toast.error(msg);
            setDeleteDialogState(prev => ({ ...prev, isDeleting: false }));
        }
    }

    function openDeleteDialog(seriesItem: Series) {
        setDeleteDialogState({
            isOpen: true,
            seriesId: seriesItem.id,
            seriesName: seriesItem.name,
            requiresForce: false,
            isDeleting: false,
        });
    }

    return (
        <>
            <section className="relative overflow-hidden rounded-3xl border bg-card/70 p-6 shadow-sm">
                <div className="pointer-events-none absolute -left-16 top-6 h-32 w-32 rounded-full bg-[radial-gradient(circle,_rgba(14,165,233,0.18),_transparent_70%)] blur-2xl" />
                <div className="pointer-events-none absolute -right-12 bottom-6 h-32 w-32 rounded-full bg-[radial-gradient(circle,_rgba(16,185,129,0.16),_transparent_70%)] blur-2xl" />

                <div className="relative flex flex-col gap-6 lg:flex-row lg:items-center lg:justify-between">
                    <div className="space-y-3">
                        <div className="inline-flex items-center gap-2 rounded-full border border-primary/20 bg-primary/10 px-3 py-1 text-xs font-medium text-primary">
                            <Sparkles className="h-4 w-4" />
                            系列总控
                        </div>
                        <div className="space-y-2">
                            <h2 className="text-2xl font-semibold tracking-tight font-serif">系列管理工作台</h2>
                            <p className="text-sm text-muted-foreground max-w-xl">
                                以系列为单位统筹世界观与角色资产，快速定位高优先级项目。
                            </p>
                        </div>
                        <div className="flex flex-wrap gap-3">
                            {!hideCreateAction && (
                                <Button onClick={() => setIsCreateDialogOpen(true)} className="gap-2 shadow-lg shadow-primary/20">
                                    <Plus className="h-4 w-4" />
                                    创建系列
                                </Button>
                            )}
                            {mostRecentSeries && (
                                <Button variant="outline" onClick={() => router.push(`/series/${mostRecentSeries.id}`)} className="gap-2">
                                    <ChevronRight className="h-4 w-4" />
                                    最近更新: {mostRecentSeries.name}
                                </Button>
                            )}
                        </div>
                    </div>

                    <div className="grid w-full gap-4 sm:grid-cols-2 xl:max-w-xl">
                        {statusCards.map((item) => (
                            <div key={item.label} className="rounded-2xl border bg-background/80 p-4">
                                <div className="flex items-center justify-between">
                                    <div>
                                        <p className="text-xs text-muted-foreground">{item.label}</p>
                                        <p className="text-2xl font-semibold mt-2 font-serif">{item.value}</p>
                                    </div>
                                    <div className={`h-10 w-10 rounded-2xl flex items-center justify-center ${item.tone}`}>
                                        <item.icon className="h-5 w-5" />
                                    </div>
                                </div>
                                <p className="text-xs text-muted-foreground mt-2">{item.helper}</p>
                            </div>
                        ))}
                    </div>
                </div>
            </section>

            <section className="grid gap-4 lg:grid-cols-[minmax(0,1.2fr)_minmax(0,0.8fr)]">
                <div className="rounded-3xl border bg-card/70 p-6 shadow-sm space-y-6">
                    <div className="flex flex-wrap items-center justify-between gap-3">
                        <div>
                            <h3 className="text-lg font-semibold">系列清单</h3>
                            <p className="text-xs text-muted-foreground">按最新更新时间排序，优先查看高活跃项目</p>
                        </div>
                        <div className="flex items-center gap-2">
                            <div className="inline-flex items-center gap-2 rounded-full border border-border/60 bg-background px-3 py-1 text-xs text-muted-foreground">
                                <ListFilter className="h-3.5 w-3.5" />
                                共 {seriesCount} 个系列
                            </div>
                        </div>
                    </div>

                    {series.length === 0 ? (
                        <EmptySeriesState onCreateClick={() => setIsCreateDialogOpen(true)} />
                    ) : (
                        <SeriesView
                            series={series}
                            viewMode={viewMode}
                            onCreateClick={() => setIsCreateDialogOpen(true)}
                            selectedId={selectedId}
                            onSelect={onSelect}
                            onDelete={(id) => {
                                const seriesItem = series.find(item => item.id === id);
                                if (seriesItem) openDeleteDialog(seriesItem);
                            }}
                        />
                    )}
                </div>

                <div className="space-y-4">
                    <div className="rounded-3xl border bg-card/70 p-6 shadow-sm space-y-4">
                        <h3 className="text-lg font-semibold">最新动态</h3>
                        {mostRecentSeries ? (
                            <div className="space-y-4">
                                <div className="rounded-2xl border bg-background/80 p-4">
                                    <p className="text-xs text-muted-foreground">最近更新系列</p>
                                    <p className="text-lg font-semibold mt-2">{mostRecentSeries.name}</p>
                                    <p className="text-xs text-muted-foreground mt-1">
                                        {mostRecentSeries.description || "暂无描述"}
                                    </p>
                                    <div className="flex items-center gap-2 text-xs text-muted-foreground mt-3">
                                        <RelativeTime date={mostRecentSeries.updatedAt ?? new Date()} showIcon />
                                        <span>·</span>
                                        <span>{mostRecentSeries._count?.episodes || 0} 个剧集</span>
                                    </div>
                                    <Button
                                        variant="outline"
                                        size="sm"
                                        className="mt-4 w-full"
                                        onClick={() => router.push(`/series/${mostRecentSeries.id}`)}
                                    >
                                        进入系列
                                    </Button>
                                </div>
                                <div className="rounded-2xl border border-dashed bg-background/60 p-4 text-xs text-muted-foreground">
                                    建议在更新系列后，检查角色与场景库，保持一致性。
                                </div>
                            </div>
                        ) : (
                            <div className="text-sm text-muted-foreground">暂无系列动态</div>
                        )}
                    </div>

                    <div className="rounded-3xl border bg-card/70 p-6 shadow-sm space-y-3">
                        <h3 className="text-lg font-semibold">效率入口</h3>
                        <div className="space-y-2 text-sm">
                            <button
                                type="button"
                                className="w-full rounded-xl border bg-background/80 p-3 text-left transition hover:border-primary/40"
                                onClick={() => setIsCreateDialogOpen(true)}
                            >
                                <div className="flex items-center justify-between">
                                    <div>
                                        <p className="font-medium">创建新系列</p>
                                        <p className="text-xs text-muted-foreground">快速启动新世界观</p>
                                    </div>
                                    <ChevronRight className="h-4 w-4 text-muted-foreground" />
                                </div>
                            </button>
                            <button
                                type="button"
                                className="w-full rounded-xl border bg-background/80 p-3 text-left transition hover:border-primary/40"
                                onClick={() => router.push("/episodes/new")}
                            >
                                <div className="flex items-center justify-between">
                                    <div>
                                        <p className="font-medium">创建剧集</p>
                                        <p className="text-xs text-muted-foreground">从系列快速进入分镜</p>
                                    </div>
                                    <ChevronRight className="h-4 w-4 text-muted-foreground" />
                                </div>
                            </button>
                        </div>
                    </div>
                </div>
            </section>

            <CreateSeriesDialog
                isOpen={isCreateDialogOpen}
                onOpenChange={setIsCreateDialogOpen}
                name={newSeriesName}
                description={newSeriesDescription}
                representationType={newSeriesType}
                stylePreset={newSeriesStyle}
                onNameChange={setNewSeriesName}
                onDescriptionChange={setNewSeriesDescription}
                onTypeChange={setNewSeriesType}
                onStyleChange={setNewSeriesStyle}
                onSubmit={handleCreateSeries}
                isSubmitting={isCreating}
            />

            <DeleteSeriesDialog
                isOpen={deleteDialogState.isOpen}
                onOpenChange={(open) => {
                    if (!open) {
                        setDeleteDialogState(prev => ({ ...prev, isOpen: false }));
                    }
                }}
                seriesName={deleteDialogState.seriesName}
                onDelete={() => deleteDialogState.seriesId && handleDeleteSeries(deleteDialogState.seriesId, false)}
                onForceDelete={() => deleteDialogState.seriesId && handleDeleteSeries(deleteDialogState.seriesId, true)}
                isDeleting={deleteDialogState.isDeleting}
                requiresForceDelete={deleteDialogState.requiresForce}
            />
        </>
    );
}

interface EmptySeriesStateProps {
    onCreateClick: () => void;
}

function EmptySeriesState({ onCreateClick }: EmptySeriesStateProps) {
    return (
        <Card className="border-2 border-dashed border-primary/20 bg-gradient-to-br from-primary/5 to-transparent">
            <CardContent className="py-8 text-center">
                <div className="mb-2 h-10 w-10 rounded-lg gradient-primary flex items-center justify-center mx-auto">
                    <Layers className="h-5 w-5 text-white" />
                </div>
                <h3 className="text-sm font-medium mb-1">还没有系列</h3>
                <p className="text-xs text-muted-foreground mb-3 max-w-sm mx-auto">
                    创建系列以管理共享设定。
                </p>
                <Button onClick={onCreateClick} size="sm" variant="outline">
                    创建系列
                </Button>
            </CardContent>
        </Card>
    );
}

interface SeriesViewProps {
    series: Series[];
    viewMode: "list" | "grid";
    onCreateClick: () => void;
    selectedId?: string | null;
    onSelect?: (id: string | null) => void;
    onDelete: (id: string) => void;
}

function SeriesView({ series, viewMode, onCreateClick, selectedId, onSelect, onDelete }: SeriesViewProps) {
    if (viewMode === "list") {
        return (
            <div className="space-y-3">
                {onSelect && (
                    <div
                        onClick={() => onSelect(null)}
                        className={`w-full p-3 rounded-xl border flex items-center gap-3 cursor-pointer transition-all duration-300 ${!selectedId ? "bg-primary/10 border-primary ring-2 ring-primary/20" : "bg-card/50 border-border/50 hover:bg-card/80"}`}
                    >
                        <div className={`h-10 w-10 rounded-lg flex items-center justify-center ${!selectedId ? "bg-primary text-white" : "bg-muted text-muted-foreground"}`}>
                            <Layers className="h-5 w-5" />
                        </div>
                        <div>
                            <h3 className={`font-semibold text-sm ${!selectedId ? "text-primary" : "text-foreground"}`}>全部系列</h3>
                            <p className="text-xs text-muted-foreground">查看所有项目的统计</p>
                        </div>
                    </div>
                )}

                {series.map((item, index) => (
                    <SeriesCard
                        key={item.id}
                        id={item.id}
                        name={item.name}
                        description={item.description}
                        episodeCount={item._count?.episodes || 0}
                        characterCount={item._count?.characters || 0}
                        locationCount={item._count?.locations || 0}
                        animationDelay={index * 50}
                        className="w-full"
                        isSelected={selectedId === item.id}
                        onSelect={onSelect ? () => onSelect(item.id) : undefined}
                        onDelete={onDelete}
                    />
                ))}

                <div
                    onClick={onCreateClick}
                    className="w-full h-10 border-2 border-dashed border-muted-foreground/20 rounded-lg flex items-center justify-center text-sm text-muted-foreground hover:bg-muted/50 hover:text-foreground cursor-pointer transition-colors"
                >
                    <Plus className="h-4 w-4 mr-2" />
                    新建系列
                </div>
            </div>
        );
    }

    return (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-6">
            <AddSeriesCard
                onClick={onCreateClick}
                animationDelay={0}
                className="w-full"
            />

            {series.map((item, index) => (
                <SeriesCard
                    key={item.id}
                    id={item.id}
                    name={item.name}
                    description={item.description}
                    episodeCount={item._count?.episodes || 0}
                    characterCount={item._count?.characters || 0}
                    locationCount={item._count?.locations || 0}
                    animationDelay={(index + 1) * 50}
                    className="w-full"
                    onDelete={onDelete}
                />
            ))}
        </div>
    );
}

interface AddSeriesCardProps {
    onClick: () => void;
    animationDelay: number;
    className?: string;
}

function AddSeriesCard({ onClick, animationDelay, className }: AddSeriesCardProps) {
    return (
        <div
            className={`cursor-pointer animate-in-up ${className || "w-full"}`}
            style={{ animationDelay: `${animationDelay}ms` }}
            onClick={onClick}
        >
            <Card className="h-full border-2 border-dashed border-primary/20 hover:border-primary/40 hover:bg-primary/5 transition-all duration-300 flex items-center justify-center min-h-[140px]">
                <CardContent className="p-4 text-center">
                    <div className="h-10 w-10 rounded-full bg-primary/10 flex items-center justify-center mx-auto mb-2">
                        <Plus className="h-5 w-5 text-primary" />
                    </div>
                    <span className="text-sm text-muted-foreground">新建系列</span>
                </CardContent>
            </Card>
        </div>
    );
}

interface CreateSeriesDialogProps {
    isOpen: boolean;
    onOpenChange: (open: boolean) => void;
    name: string;
    description: string;
    representationType: RepresentationType;
    stylePreset: string;
    onNameChange: (value: string) => void;
    onDescriptionChange: (value: string) => void;
    onTypeChange: (value: RepresentationType) => void;
    onStyleChange: (value: string) => void;
    onSubmit: () => void;
    isSubmitting: boolean;
}

function CreateSeriesDialog({
    isOpen,
    onOpenChange,
    name,
    description,
    representationType,
    stylePreset,
    onNameChange,
    onDescriptionChange,
    onTypeChange,
    onStyleChange,
    onSubmit,
    isSubmitting,
}: CreateSeriesDialogProps) {
    return (
        <Dialog open={isOpen} onOpenChange={onOpenChange}>
            <DialogContent className="glass-card">
                <DialogHeader>
                    <DialogTitle className="flex items-center gap-2">
                        <div className="h-8 w-8 rounded-lg gradient-primary flex items-center justify-center">
                            <Layers className="h-4 w-4 text-white" />
                        </div>
                        创建新系列
                    </DialogTitle>
                </DialogHeader>
                <div className="space-y-4 py-4">
                    <div className="grid grid-cols-2 gap-4">
                        <div className="space-y-2">
                            <label className="text-sm font-medium">表现类型</label>
                            <select
                                value={representationType}
                                onChange={(e) => {
                                    const newType = e.target.value as RepresentationType;
                                    onTypeChange(newType);
                                    const catalog = STYLE_PRESET_CATALOG[newType];
                                    if (catalog && catalog.length > 0) {
                                        onStyleChange(catalog[0].id);
                                    }
                                }}
                                className="w-full h-10 px-3 rounded-lg border border-input bg-background/50 text-sm focus:ring-2 focus:ring-primary/20 focus:border-primary transition-all"
                            >
                                {REPRESENTATION_TYPES.map((t) => (
                                    <option key={t.value} value={t.value}>{t.label}</option>
                                ))}
                            </select>
                        </div>
                        <div className="space-y-2">
                            <label className="text-sm font-medium">风格预设</label>
                            <select
                                value={stylePreset}
                                onChange={(e) => onStyleChange(e.target.value)}
                                className="w-full h-10 px-3 rounded-lg border border-input bg-background/50 text-sm focus:ring-2 focus:ring-primary/20 focus:border-primary transition-all"
                            >
                                {STYLE_PRESET_CATALOG[representationType]?.map((p) => (
                                    <option key={p.id} value={p.id}>{p.label}</option>
                                ))}
                            </select>
                        </div>
                    </div>
                    <div className="space-y-2">
                        <label className="text-sm font-medium">系列名称 *</label>
                        <input
                            type="text"
                            value={name}
                            onChange={(e) => onNameChange(e.target.value)}
                            placeholder="例如：我的动漫系列"
                            className="w-full h-10 px-3 rounded-lg border border-input bg-background/50 text-sm focus:ring-2 focus:ring-primary/20 focus:border-primary transition-all"
                            autoFocus
                        />
                    </div>
                    <div className="space-y-2">
                        <label className="text-sm font-medium">描述 (可选)</label>
                        <textarea
                            value={description}
                            onChange={(e) => onDescriptionChange(e.target.value)}
                            placeholder="简要描述这个系列..."
                            className="w-full min-h-[80px] p-3 rounded-lg border border-input bg-background/50 text-sm focus:ring-2 focus:ring-primary/20 focus:border-primary transition-all resize-y"
                        />
                    </div>
                </div>
                <DialogFooter>
                    <Button variant="outline" onClick={() => onOpenChange(false)}>
                        取消
                    </Button>
                    <Button
                        onClick={onSubmit}
                        disabled={isSubmitting || !name.trim()}
                        className="gradient-primary text-white"
                    >
                        {isSubmitting ? <><Loader2 className="h-4 w-4 mr-1 animate-spin" />创建中</> : "创建系列"}
                    </Button>
                </DialogFooter>
            </DialogContent>
        </Dialog>
    );
}
