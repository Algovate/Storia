"use client";

import { useState, useRef } from "react";
import { useRouter } from "next/navigation";
import {
    Button, useToast, Card, CardContent,
    Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter
} from "@/components/ui";
import { Loader2, Plus, Layers, ChevronRight, ChevronLeft } from "lucide-react";
import { SeriesCard } from "@/components/dashboard";
import { DeleteSeriesDialog } from "./DeleteSeriesDialog";
import { REPRESENTATION_TYPES, STYLE_PRESET_CATALOG, type RepresentationType } from "@/lib/style/profiles";

interface Series {
    id: string;
    name: string;
    description: string | null;
    _count?: {
        episodes?: number;
        characters?: number;
        locations?: number;
    };
}

interface SeriesListClientProps {
    initialSeries: Series[];
    viewMode?: "carousel" | "list" | "grid";
    selectedId?: string | null;
    onSelect?: (id: string | null) => void;
}

export function SeriesListClient({ initialSeries, viewMode = "carousel", selectedId, onSelect }: SeriesListClientProps) {
    const router = useRouter();
    const toast = useToast();
    const scrollContainerRef = useRef<HTMLDivElement>(null);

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
                throw new Error(data.message || "创建失败");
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

            // Handle errors
            const data = await res.json();

            // If 400 and we weren't forcing, it might be a dependency error
            if (res.status === 400 && !force) {
                setDeleteDialogState(prev => ({
                    ...prev,
                    isDeleting: false,
                    requiresForce: true
                }));
            } else {
                throw new Error(data.message || "删除失败");
            }
        } catch (error) {
            const msg = error instanceof Error ? error.message : "删除失败";
            toast.error(msg);
            setDeleteDialogState(prev => ({ ...prev, isDeleting: false }));
        }
    }

    function openDeleteDialog(series: Series) {
        setDeleteDialogState({
            isOpen: true,
            seriesId: series.id,
            seriesName: series.name,
            requiresForce: false,
            isDeleting: false,
        });
    }

    const scrollLeft = () => {
        scrollContainerRef.current?.scrollBy({ left: -300, behavior: 'smooth' });
    };

    const scrollRight = () => {
        scrollContainerRef.current?.scrollBy({ left: 300, behavior: 'smooth' });
    };

    return (
        <>
            <SeriesSectionHeader
                count={series.length}
                showScrollControls={viewMode === "carousel" && series.length > 3}
                onScrollLeft={scrollLeft}
                onScrollRight={scrollRight}
            />

            {series.length === 0 ? (
                <EmptySeriesState onCreateClick={() => setIsCreateDialogOpen(true)} />
            ) : (
                <SeriesView
                    series={series}
                    viewMode={viewMode}
                    scrollContainerRef={scrollContainerRef}
                    onCreateClick={() => setIsCreateDialogOpen(true)}
                    selectedId={selectedId}
                    onSelect={onSelect}
                    onDelete={(id) => {
                        const s = series.find(s => s.id === id);
                        if (s) openDeleteDialog(s);
                    }}
                />
            )}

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

// --- Sub-components ---

interface SeriesSectionHeaderProps {
    count: number;
    showScrollControls: boolean;
    onScrollLeft: () => void;
    onScrollRight: () => void;
}

function SeriesSectionHeader({
    count,
    showScrollControls,
    onScrollLeft,
    onScrollRight,
}: SeriesSectionHeaderProps) {
    return (
        <div className="flex items-center justify-between mb-4">
            <div className="flex items-center gap-3">
                {/* Removed icon to keep it cleaner in new dashboard */}
                <div>
                    {/* <h2 className="text-lg font-semibold">我的系列</h2> */}
                    <span className="text-xs text-muted-foreground">{count} 个系列</span>
                </div>
            </div>
            <div className="flex items-center gap-2">
                {showScrollControls && (
                    <div className="hidden sm:flex items-center gap-1">
                        <Button variant="ghost" size="icon" className="h-8 w-8 rounded-full" onClick={onScrollLeft}>
                            <ChevronLeft className="h-4 w-4" />
                        </Button>
                        <Button variant="ghost" size="icon" className="h-8 w-8 rounded-full" onClick={onScrollRight}>
                            <ChevronRight className="h-4 w-4" />
                        </Button>
                    </div>
                )}
                {/* <Button onClick={onCreateClick} size="sm" className="gradient-primary text-white hover:opacity-90 transition-opacity">
                    <Plus className="h-4 w-4 mr-1" />
                    创建系列
                </Button> */}
            </div>
        </div>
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
    viewMode: "carousel" | "list" | "grid";
    scrollContainerRef: React.RefObject<HTMLDivElement | null>;
    onCreateClick: () => void;
    selectedId?: string | null;
    onSelect?: (id: string | null) => void;
    onDelete: (id: string) => void;
}

function SeriesView({ series, viewMode, scrollContainerRef, onCreateClick, selectedId, onSelect, onDelete }: SeriesViewProps) {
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

                {series.map((s, index) => (
                    <SeriesCard
                        key={s.id}
                        id={s.id}
                        name={s.name}
                        description={s.description}
                        episodeCount={s._count?.episodes || 0}
                        characterCount={s._count?.characters || 0}
                        locationCount={s._count?.locations || 0}
                        animationDelay={index * 50}
                        className="w-full"
                        isSelected={selectedId === s.id}
                        onSelect={onSelect ? () => onSelect(s.id) : undefined}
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

    if (viewMode === "grid") {
        return (
            <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 gap-6">
                <AddSeriesCard
                    onClick={onCreateClick}
                    animationDelay={0}
                    className="w-full"
                />

                {series.map((s, index) => (
                    <SeriesCard
                        key={s.id}
                        id={s.id}
                        name={s.name}
                        description={s.description}
                        episodeCount={s._count?.episodes || 0}
                        characterCount={s._count?.characters || 0}
                        locationCount={s._count?.locations || 0}
                        animationDelay={(index + 1) * 50}
                        className="w-full"
                        onDelete={onDelete}
                    />
                ))}
            </div>
        );
    }

    // Carousel view (default)
    return (
        <div className="relative">
            <div
                ref={scrollContainerRef}
                className="flex gap-4 overflow-x-auto pb-4 scrollbar-hide series-carousel -mx-4 px-4"
            >
                {series.map((s, index) => (
                    <SeriesCard
                        key={s.id}
                        id={s.id}
                        name={s.name}
                        description={s.description}
                        episodeCount={s._count?.episodes || 0}
                        characterCount={s._count?.characters || 0}
                        locationCount={s._count?.locations || 0}
                        animationDelay={index * 100}
                        onDelete={onDelete}
                    />
                ))}

                {/* Add new series card */}
                <AddSeriesCard
                    onClick={onCreateClick}
                    animationDelay={series.length * 100}
                />
            </div>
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
            className={`flex-shrink-0 w-[200px] sm:w-[240px] cursor-pointer animate-in-up ${className || ""}`}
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
                                    // Reset style to first option of new type or keep if compatible? 
                                    // Better to reset to safe default or first item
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
