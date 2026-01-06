"use client";

import { useState, useRef } from "react";
import { useRouter } from "next/navigation";
import {
    Button, useToast, Card, CardContent,
    Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter
} from "@/components/ui";
import { Loader2, Plus, Layers, ChevronRight, ChevronLeft } from "lucide-react";
import { SeriesCard } from "@/components/dashboard";

interface Series {
    id: string;
    name: string;
    description: string | null;
    _count?: {
        projects?: number;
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
                onCreateClick={() => setIsCreateDialogOpen(true)}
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
                />
            )}

            <CreateSeriesDialog
                isOpen={isCreateDialogOpen}
                onOpenChange={setIsCreateDialogOpen}
                name={newSeriesName}
                description={newSeriesDescription}
                onNameChange={setNewSeriesName}
                onDescriptionChange={setNewSeriesDescription}
                onSubmit={handleCreateSeries}
                isSubmitting={isCreating}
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
    onCreateClick: () => void;
}

function SeriesSectionHeader({
    count,
    showScrollControls,
    onScrollLeft,
    onScrollRight,
    onCreateClick,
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
}

function SeriesView({ series, viewMode, scrollContainerRef, onCreateClick, selectedId, onSelect }: SeriesViewProps) {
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
                        projectCount={s._count?.projects || 0}
                        characterCount={s._count?.characters || 0}
                        locationCount={s._count?.locations || 0}
                        animationDelay={index * 50}
                        className="w-full"
                        isSelected={selectedId === s.id}
                        onSelect={onSelect ? () => onSelect(s.id) : undefined}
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
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-6">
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
                        projectCount={s._count?.projects || 0}
                        characterCount={s._count?.characters || 0}
                        locationCount={s._count?.locations || 0}
                        animationDelay={(index + 1) * 50}
                        className="w-full"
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
                        projectCount={s._count?.projects || 0}
                        characterCount={s._count?.characters || 0}
                        locationCount={s._count?.locations || 0}
                        animationDelay={index * 100}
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
    onNameChange: (value: string) => void;
    onDescriptionChange: (value: string) => void;
    onSubmit: () => void;
    isSubmitting: boolean;
}

function CreateSeriesDialog({
    isOpen,
    onOpenChange,
    name,
    description,
    onNameChange,
    onDescriptionChange,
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
