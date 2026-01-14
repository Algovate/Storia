"use client";

import Link from "next/link";
import { Card, CardContent, Button } from "@/components/ui";
import { ChevronRight, Trash2 } from "lucide-react";

interface SeriesCardProps {
    id: string;
    name: string;
    description: string | null;
    episodeCount: number;
    characterCount: number;
    locationCount: number;
    animationDelay?: number;
}

/**
 * Series card component for the dashboard carousel
 */
export function SeriesCard({
    id,
    name,
    description,
    episodeCount,
    characterCount,
    locationCount,
    animationDelay = 0,
    className,
    isSelected,
    onSelect,
    onDelete,
}: SeriesCardProps & { className?: string; isSelected?: boolean; onSelect?: (id: string) => void; onDelete?: (id: string) => void }) {
    const content = (
        <Card className={`h-full glass-card hover:border-primary/50 hover-lift transition-all duration-300 cursor-pointer group overflow-hidden ${isSelected ? "ring-2 ring-primary border-primary bg-primary/5" : ""}`}>
            {/* Gradient top bar */}
            <div className={`h-1.5 ${isSelected ? "bg-primary" : "gradient-primary"}`} />

            <CardContent className="p-5">
                <div className="flex items-start justify-between gap-3">
                    <div className="flex-1 min-w-0">
                        <h3 className={`font-semibold text-base truncate transition-colors ${isSelected ? "text-primary" : "group-hover:text-primary"}`}>
                            {name}
                        </h3>
                        <p className="text-xs text-muted-foreground mt-1.5 line-clamp-2 min-h-[2rem]">
                            {description || "暂无描述"}
                        </p>
                    </div>

                    <div className="flex flex-col gap-2" onClick={onSelect ? e => e.stopPropagation() : undefined}>
                        <div className="flex items-center gap-1">
                            {onDelete && (
                                <Button
                                    variant="ghost"
                                    size="icon"
                                    className="h-8 w-8 rounded-lg text-muted-foreground hover:text-destructive hover:bg-destructive/10 transition-colors opacity-0 group-hover:opacity-100"
                                    onClick={(e) => {
                                        e.preventDefault();
                                        e.stopPropagation();
                                        onDelete(id);
                                    }}
                                >
                                    <Trash2 className="h-4 w-4" />
                                </Button>
                            )}
                            {onSelect ? (
                                <Link href={`/series/${id}`}>
                                    <div className="h-8 w-8 rounded-lg bg-primary/10 flex items-center justify-center hover:bg-primary/20 transition-colors flex-shrink-0">
                                        <ChevronRight className="h-4 w-4 text-primary" />
                                    </div>
                                </Link>
                            ) : (
                                <div className="h-8 w-8 rounded-lg bg-primary/10 flex items-center justify-center hover:bg-primary/20 transition-colors flex-shrink-0">
                                    <ChevronRight className="h-4 w-4 text-primary" />
                                </div>
                            )}
                        </div>
                    </div>
                </div>

                {/* Stats */}
                <div className="flex items-center gap-4 mt-4 pt-4 border-t border-border/50">
                    <SeriesCardStat value={episodeCount} label="剧集" highlight={isSelected} />
                    <SeriesCardStat value={characterCount} label="角色" />
                    <SeriesCardStat value={locationCount} label="场景" />
                </div>
            </CardContent>
        </Card>
    );

    const commonClasses = `block animate-in-up ${className || "flex-shrink-0 w-[280px] sm:w-[320px]"}`;
    const animationStyle = { animationDelay: `${animationDelay}ms` };

    if (onSelect) {
        return (
            <div onClick={() => onSelect(id)} className={commonClasses} style={animationStyle}>
                {content}
            </div>
        );
    }

    return (
        <Link href={`/series/${id}`} className={commonClasses} style={animationStyle}>
            {content}
        </Link>
    );
}

interface SeriesCardStatProps {
    value: number;
    label: string;
    highlight?: boolean;
}

function SeriesCardStat({ value, label, highlight = false }: SeriesCardStatProps) {
    return (
        <div className="flex items-center gap-1.5">
            <span className={`text-lg font-bold ${highlight ? "text-primary" : ""}`}>
                {value}
            </span>
            <span className="text-xs text-muted-foreground">{label}</span>
        </div>
    );
}
