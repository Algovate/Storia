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
import {
  ArrowUpRight,
  ChevronRight,
  Clock3,
  Layers,
  ListFilter,
  Loader2,
  MapPin,
  Plus,
  Sparkles,
  Trash2,
  Users,
} from "lucide-react";
import { SeriesCard } from "@/components/dashboard";
import { DeleteSeriesDialog } from "./DeleteSeriesDialog";
import {
  REPRESENTATION_TYPES,
  STYLE_PRESET_CATALOG,
  type RepresentationType,
} from "@/lib/style/profiles";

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

interface SeriesComputed extends Series {
  episodes: number;
  characters: number;
  locations: number;
  updatedAtDate: Date;
  activityScore: number;
  assetDensity: number;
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
  const [newSeriesType, setNewSeriesType] =
    useState<RepresentationType>("three_d");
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
  const totalEpisodes = series.reduce(
    (sum, item) => sum + (item._count?.episodes || 0),
    0,
  );
  const totalCharacters = series.reduce(
    (sum, item) => sum + (item._count?.characters || 0),
    0,
  );
  const totalLocations = series.reduce(
    (sum, item) => sum + (item._count?.locations || 0),
    0,
  );
  const mostRecentSeries = series[0];
  const seriesComputed = useMemo<SeriesComputed[]>(() => {
    return series.map((item) => {
      const episodes = item._count?.episodes || 0;
      const characters = item._count?.characters || 0;
      const locations = item._count?.locations || 0;
      const updatedAtDate = parseSeriesDate(item.updatedAt);
      const activityScore = episodes * 3 + characters * 2 + locations;
      const assetDensity =
        episodes > 0 ? (characters + locations) / episodes : 0;

      return {
        ...item,
        episodes,
        characters,
        locations,
        updatedAtDate,
        activityScore,
        assetDensity,
      };
    });
  }, [series]);
  const needsAttentionCount = useMemo(
    () =>
      seriesComputed.filter((item) => getDaysSince(item.updatedAtDate) > 14)
        .length,
    [seriesComputed],
  );

  const statusCards = useMemo(
    () => [
      {
        label: "系列总量",
        value: seriesCount,
        helper: `${totalEpisodes} 部剧集已纳入`,
        icon: Layers,
        tone: "text-sky-700 bg-sky-500/15",
      },
      {
        label: "角色库",
        value: totalCharacters,
        helper: "跨系列角色资产",
        icon: Users,
        tone: "text-emerald-700 bg-emerald-500/15",
      },
      {
        label: "地点库",
        value: totalLocations,
        helper: "世界场景底座",
        icon: MapPin,
        tone: "text-amber-700 bg-amber-500/15",
      },
      {
        label: "待回顾",
        value: needsAttentionCount,
        helper: "14 天未更新系列",
        icon: Clock3,
        tone: "text-rose-700 bg-rose-500/15",
      },
    ],
    [
      needsAttentionCount,
      seriesCount,
      totalCharacters,
      totalEpisodes,
      totalLocations,
    ],
  );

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

    setDeleteDialogState((prev) => ({ ...prev, isDeleting: true }));

    try {
      const url = force ? `/api/series/${id}?force=true` : `/api/series/${id}`;
      const res = await fetch(url, { method: "DELETE" });

      if (res.ok) {
        toast.success("系列已删除");
        setDeleteDialogState((prev) => ({ ...prev, isOpen: false }));
        router.refresh();
        return;
      }

      const data = await res.json();

      if (res.status === 400 && !force) {
        setDeleteDialogState((prev) => ({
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
      setDeleteDialogState((prev) => ({ ...prev, isDeleting: false }));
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
      <section className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        {statusCards.map((item) => (
          <div
            key={item.label}
            className="relative overflow-hidden rounded-2xl border bg-card/60 p-4 transition-all duration-300 hover:border-primary/30 hover:bg-card/80"
          >
            <div className="absolute -right-6 -top-6 h-20 w-20 rounded-full bg-primary/10 blur-2xl" />
            <div className="relative flex items-start justify-between gap-3">
              <div>
                <p className="text-xs text-muted-foreground">{item.label}</p>
                <p className="mt-2 text-2xl font-semibold font-serif leading-none">
                  {item.value}
                </p>
              </div>
              <div
                className={`h-10 w-10 rounded-2xl flex items-center justify-center ${item.tone}`}
              >
                <item.icon className="h-5 w-5" />
              </div>
            </div>
            <p className="mt-3 text-xs text-muted-foreground">{item.helper}</p>
          </div>
        ))}
      </section>

      <div className="space-y-3 is-entry-animate">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <div className="rounded-xl bg-primary/10 p-2 text-primary">
              <Layers className="h-5 w-5" />
            </div>
            <div>
              <h2 className="text-lg font-semibold">系列总览</h2>
              <p className="text-xs text-muted-foreground">查看系列状态、资产分布与关键入口</p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <div className="inline-flex items-center gap-2 rounded-full border border-border/60 bg-background px-3 py-1 text-xs text-muted-foreground">
              <ListFilter className="h-3.5 w-3.5" />共 {seriesCount} 个系列
            </div>
            {!hideCreateAction && (
              <Button
                size="sm"
                onClick={() => setIsCreateDialogOpen(true)}
                className="gap-2 shadow-sm"
              >
                <Plus className="h-4 w-4" />
                新建系列
              </Button>
            )}
          </div>
        </div>

        <section className="grid gap-4 xl:grid-cols-[minmax(0,1.45fr)_minmax(360px,0.55fr)]">
        <div className="rounded-2xl border bg-card/70 p-6 shadow-sm space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border/70 pb-4">
            <div>
              <h3 className="text-lg font-semibold">系列列表</h3>
              <p className="text-xs text-muted-foreground">
                桌面模式下以表格管理全系列，便于横向比较与批量决策
              </p>
            </div>
          </div>

          {series.length === 0 ? (
            <EmptySeriesState
              onCreateClick={() => setIsCreateDialogOpen(true)}
            />
          ) : (
            <>
              <SeriesDesktopTable
                series={seriesComputed}
                selectedId={selectedId}
                onSelect={onSelect}
                onOpen={(id) => router.push(`/series/${id}`)}
                onDelete={(id) => {
                  const seriesItem = series.find((item) => item.id === id);
                  if (seriesItem) openDeleteDialog(seriesItem);
                }}
              />
              <div className="xl:hidden">
                <SeriesView
                  series={series}
                  viewMode={viewMode}
                  onCreateClick={() => setIsCreateDialogOpen(true)}
                  selectedId={selectedId}
                  onSelect={onSelect}
                  onDelete={(id) => {
                    const seriesItem = series.find((item) => item.id === id);
                    if (seriesItem) openDeleteDialog(seriesItem);
                  }}
                />
              </div>
            </>
          )}
        </div>

        <div className="space-y-4">
          <div className="rounded-2xl border bg-card/70 p-6 shadow-sm space-y-4">
            <h3 className="text-lg font-semibold">最新动态</h3>
            {mostRecentSeries ? (
              <div className="space-y-4">
                <div className="rounded-2xl border bg-background p-4">
                  <p className="text-xs text-muted-foreground">最近更新系列</p>
                  <p className="text-lg font-semibold mt-2">
                    {mostRecentSeries.name}
                  </p>
                  <p className="text-xs text-muted-foreground mt-1">
                    {mostRecentSeries.description || "暂无描述"}
                  </p>
                  <div className="flex items-center gap-2 text-xs text-muted-foreground mt-3">
                    <RelativeTime
                      date={mostRecentSeries.updatedAt ?? new Date()}
                      showIcon
                    />
                    <span>·</span>
                    <span>{mostRecentSeries._count?.episodes || 0} 个剧集</span>
                  </div>
                  <Button
                    variant="outline"
                    size="sm"
                    className="mt-4 w-full gap-2"
                    onClick={() =>
                      router.push(`/series/${mostRecentSeries.id}`)
                    }
                  >
                    <ArrowUpRight className="h-4 w-4" />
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

        </div>
        </section>
      </div>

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
            setDeleteDialogState((prev) => ({ ...prev, isOpen: false }));
          }
        }}
        seriesName={deleteDialogState.seriesName}
        onDelete={() =>
          deleteDialogState.seriesId &&
          handleDeleteSeries(deleteDialogState.seriesId, false)
        }
        onForceDelete={() =>
          deleteDialogState.seriesId &&
          handleDeleteSeries(deleteDialogState.seriesId, true)
        }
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
    <Card className="border-2 border-dashed border-primary/25 bg-gradient-to-br from-primary/10 to-transparent">
      <CardContent className="py-10 text-center">
        <div className="mb-3 h-11 w-11 rounded-xl gradient-primary flex items-center justify-center mx-auto">
          <Sparkles className="h-5 w-5 text-white" />
        </div>
        <h3 className="text-base font-semibold mb-1">还没有系列项目</h3>
        <p className="text-xs text-muted-foreground mb-4 max-w-sm mx-auto">
          创建首个系列后，你可以集中维护角色、地点和风格规范，作为后续剧集的统一基线。
        </p>
        <Button onClick={onCreateClick} size="sm">
          <Plus className="h-4 w-4 mr-2" />
          创建第一个系列
        </Button>
      </CardContent>
    </Card>
  );
}

interface SeriesDesktopTableProps {
  series: SeriesComputed[];
  selectedId?: string | null;
  onSelect?: (id: string | null) => void;
  onOpen: (id: string) => void;
  onDelete: (id: string) => void;
}

function SeriesDesktopTable({
  series,
  selectedId,
  onSelect,
  onOpen,
  onDelete,
}: SeriesDesktopTableProps) {
  return (
    <div className="hidden xl:block">
      <div className="overflow-hidden rounded-2xl border">
        <div className="grid grid-cols-[minmax(260px,2fr)_110px_95px_95px_95px_130px_130px] items-center bg-muted/35 px-4 py-2.5 text-xs font-medium text-muted-foreground">
          <div>系列</div>
          <div className="text-right">活跃分</div>
          <div className="text-right">剧集</div>
          <div className="text-right">角色</div>
          <div className="text-right">地点</div>
          <div className="text-right">资产密度</div>
          <div className="text-right">操作</div>
        </div>
        {series.map((item) => {
          const isSelected = selectedId === item.id;
          return (
            <div
              key={item.id}
              className={`grid grid-cols-[minmax(260px,2fr)_110px_95px_95px_95px_130px_130px] items-center border-t px-4 py-3 ${
                isSelected ? "bg-primary/10" : "bg-card hover:bg-muted/20"
              }`}
            >
              <button
                type="button"
                className="text-left"
                onClick={() => {
                  onSelect?.(item.id);
                  onOpen(item.id);
                }}
              >
                <p className="truncate text-sm font-medium">{item.name}</p>
                <p className="mt-1 truncate text-xs text-muted-foreground">
                  {item.description || "未填写描述"}
                </p>
                <div className="mt-1 text-xs text-muted-foreground">
                  <RelativeTime date={item.updatedAtDate} showIcon />
                </div>
              </button>
              <div className="text-right text-sm font-semibold">
                {item.activityScore}
              </div>
              <div className="text-right text-sm">{item.episodes}</div>
              <div className="text-right text-sm">{item.characters}</div>
              <div className="text-right text-sm">{item.locations}</div>
              <div className="text-right text-sm">
                {formatDensity(item.assetDensity)}
              </div>
              <div className="flex items-center justify-end gap-2">
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => onOpen(item.id)}
                  className="h-8 px-2.5"
                >
                  打开
                </Button>
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  onClick={() => onDelete(item.id)}
                  className="h-8 px-2.5 text-destructive hover:text-destructive"
                >
                  <Trash2 className="h-4 w-4" />
                </Button>
              </div>
            </div>
          );
        })}
      </div>
    </div>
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

function SeriesView({
  series,
  viewMode,
  onCreateClick,
  selectedId,
  onSelect,
  onDelete,
}: SeriesViewProps) {
  if (viewMode === "list") {
    return (
      <div className="space-y-3">
        {onSelect && (
          <div
            onClick={() => onSelect(null)}
            className={`w-full p-3 rounded-xl border flex items-center gap-3 cursor-pointer transition-all duration-300 ${!selectedId ? "bg-primary/10 border-primary ring-2 ring-primary/20" : "bg-card/50 border-border/50 hover:bg-card/80"}`}
          >
            <div
              className={`h-10 w-10 rounded-lg flex items-center justify-center ${!selectedId ? "bg-primary text-white" : "bg-muted text-muted-foreground"}`}
            >
              <Layers className="h-5 w-5" />
            </div>
            <div>
              <h3
                className={`font-semibold text-sm ${!selectedId ? "text-primary" : "text-foreground"}`}
              >
                全部系列
              </h3>
              <p className="text-xs text-muted-foreground">
                查看所有项目的统计
              </p>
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

function AddSeriesCard({
  onClick,
  animationDelay,
  className,
}: AddSeriesCardProps) {
  return (
    <button
      type="button"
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
    </button>
  );
}

function parseSeriesDate(value?: Date | string): Date {
  if (!value) return new Date(0);
  if (value instanceof Date) return value;
  const parsed = new Date(value);
  return Number.isNaN(parsed.getTime()) ? new Date(0) : parsed;
}

function getDaysSince(date: Date): number {
  return Math.floor((Date.now() - date.getTime()) / (1000 * 60 * 60 * 24));
}

function formatDensity(value: number): string {
  if (value === 0) return "-";
  return value.toFixed(1);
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
                  <option key={t.value} value={t.value}>
                    {t.label}
                  </option>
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
                  <option key={p.id} value={p.id}>
                    {p.label}
                  </option>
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
            {isSubmitting ? (
              <>
                <Loader2 className="h-4 w-4 mr-1 animate-spin" />
                创建中
              </>
            ) : (
              "创建系列"
            )}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
