import { Button, Card, CardContent, Badge } from "@/components/ui";
import { ArrowRight, Edit } from "lucide-react";
import Link from "next/link";
import { ReactNode } from "react";
import type { AssetUsage } from "@/types/episode";
import { cn } from "@/lib/infra/utils";

export function InfoTile({ title, content, className }: { title: string; content?: string | null; className?: string }) {
    return (
        <div className={cn("rounded-lg border border-border/60 bg-gradient-to-br from-muted/70 to-muted/40 p-3 min-h-[70px]", className)}>
            <div className="text-[11px] uppercase tracking-[0.08em] text-muted-foreground mb-1.5">{title}</div>
            <div className="text-sm text-foreground/85 leading-relaxed">
                {content || <span className="text-muted-foreground">未填写</span>}
            </div>
        </div>
    );
}

interface SeriesAssetHeaderProps {
    name: string;
    imageUrl?: string | null;
    icon: ReactNode;
    description?: string | null;
    showDescription?: boolean;
    useGradient?: boolean;
    usageCount?: number;
    tags?: ReactNode; // Extra tags like Setting, Mood, Role
    actions?: ReactNode; // Edit/Back buttons
    onEdit?: () => void;
    onBack?: () => void;
}

export function SeriesAssetHeader({
    name,
    imageUrl,
    icon,
    description,
    showDescription = true,
    useGradient = true,
    usageCount,
    tags,
    actions,
    onEdit,
    onBack
}: SeriesAssetHeaderProps) {
    return (
        <div className="relative overflow-hidden border-b shrink-0">
            {useGradient && (
                <>
                    <div className="absolute inset-0 bg-gradient-to-r from-slate-900/70 via-background to-background" />
                    {imageUrl && (
                        <div
                            className="absolute inset-y-0 right-[-12%] w-1/2 opacity-20 blur-3xl"
                            style={{ backgroundImage: `url(${imageUrl})`, backgroundSize: "cover" }}
                        />
                    )}
                </>
            )}
            <div className="relative px-6 py-5 lg:px-8 lg:py-6 flex items-start justify-between gap-6">
                <div className="flex items-start gap-4">
                    <div className="h-12 w-12 rounded-xl flex items-center justify-center border shadow-sm bg-muted/20 backdrop-blur-sm border-border/50">
                        {icon}
                    </div>
                    <div className="space-y-2">
                        <div className="flex flex-wrap items-center gap-3">
                            <h3 className="text-xl lg:text-2xl font-bold tracking-tight">{name}</h3>
                            {tags}
                            {usageCount !== undefined && (
                                <span className="text-[12px] text-muted-foreground">出现 {usageCount} 次</span>
                            )}
                        </div>
                        {showDescription && (
                            <p className="text-sm text-muted-foreground max-w-3xl leading-relaxed">
                                {description || "暂无描述，点击编辑完善设定，保证系列故事的一致性。"}
                            </p>
                        )}
                    </div>
                </div>
                <div className="flex gap-2 shrink-0">
                    {actions || (
                        <>
                            {onBack && (
                                <Button variant="outline" size="sm" onClick={onBack} className="h-9 border-border/70">
                                    返回
                                </Button>
                            )}
                            {onEdit && (
                                <Button size="sm" onClick={onEdit} className="h-9 shadow-sm">
                                    <Edit className="h-3.5 w-3.5 mr-1.5" />
                                    编辑
                                </Button>
                            )}
                        </>
                    )}
                </div>
            </div>
        </div>
    );
}

interface SeriesKeyInfoCardProps {
    items: { label: string; value?: string | null }[];
    title?: string;
}

export function SeriesKeyInfoCard({ items, title = "关键信息" }: SeriesKeyInfoCardProps) {
    const validItems = items.filter(item => item.value);
    if (validItems.length === 0) return null;

    return (
        <Card className="bg-card/70 border-border/60 shadow-sm">
            <CardContent className="p-4 space-y-3">
                <div className="text-xs font-semibold text-muted-foreground uppercase flex items-center gap-2">
                    {title}
                    <span className="h-px flex-1 bg-border" />
                </div>
                <div className="flex flex-wrap gap-2">
                    {validItems.map((item, idx) => (
                        <span
                            key={`${item.label} -${idx} `}
                            className="px-3 py-1.5 rounded-full bg-muted text-xs text-foreground border border-border/70"
                        >
                            <span className="text-muted-foreground mr-1">{item.label}</span>
                            {item.value}
                        </span>
                    ))}
                </div>
            </CardContent>
        </Card>
    );
}

interface SeriesAssetUsageCardProps {
    usages: AssetUsage[];
    title?: string;
}

export function SeriesAssetUsageCard({ usages, title = "出场记录" }: SeriesAssetUsageCardProps) {
    return (
        <Card className="border-border/60 bg-card/70 shadow-sm">
            <CardContent className="p-4 space-y-3">
                <div className="text-xs font-semibold text-muted-foreground uppercase flex items-center gap-2">
                    {title}
                    <span className="h-px flex-1 bg-border" />
                    <Badge variant="secondary" className="h-5 px-2 text-[11px]">{usages.length}</Badge>
                </div>
                {usages.length === 0 ? (
                    <div className="text-center py-6 text-sm text-muted-foreground">
                        暂无关联剧集
                    </div>
                ) : (
                    <div className="space-y-2 max-h-[220px] overflow-y-auto pr-1">
                        {usages.map((usage, idx) => (
                            <Link
                                key={idx}
                                href={`/episodes/${usage.episodeId}/story`}
                                className="flex items-center justify-between p-3 rounded-lg border bg-card hover:bg-muted/60 transition-colors"
                            >
                                <div className="flex items-center gap-3">
                                    <div className="h-7 w-7 rounded-lg bg-primary/10 text-primary text-[11px] font-semibold flex items-center justify-center">
                                        E{usage.episodeNumber || "1"}
                                    </div>
                                    <div className="flex flex-col">
                                        <span className="text-sm font-medium leading-tight">{usage.episodeName}</span>
                                    </div>
                                </div>
                                <ArrowRight className="h-3.5 w-3.5 text-muted-foreground" />
                            </Link>
                        ))}
                    </div>
                )}
            </CardContent>
        </Card>
    );
}
