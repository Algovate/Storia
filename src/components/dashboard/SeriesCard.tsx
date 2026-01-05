"use client";

import Link from "next/link";
import { Card, CardContent } from "@/components/ui";
import { ChevronRight } from "lucide-react";

interface SeriesCardProps {
    id: string;
    name: string;
    description: string | null;
    projectCount: number;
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
    projectCount,
    characterCount,
    locationCount,
    animationDelay = 0,
}: SeriesCardProps) {
    return (
        <Link
            href={`/series/${id}`}
            className="flex-shrink-0 w-[280px] sm:w-[320px] animate-in-up"
            style={{ animationDelay: `${animationDelay}ms` }}
        >
            <Card className="h-full glass-card hover:border-primary/50 hover-lift transition-all duration-300 cursor-pointer group overflow-hidden">
                {/* Gradient top bar */}
                <div className="h-1.5 gradient-primary" />

                <CardContent className="p-5">
                    <div className="flex items-start justify-between gap-3">
                        <div className="flex-1 min-w-0">
                            <h3 className="font-semibold text-base truncate group-hover:text-primary transition-colors">
                                {name}
                            </h3>
                            <p className="text-xs text-muted-foreground mt-1.5 line-clamp-2 min-h-[2rem]">
                                {description || "暂无描述"}
                            </p>
                        </div>
                        <div className="h-8 w-8 rounded-lg bg-primary/10 flex items-center justify-center group-hover:bg-primary/20 transition-colors flex-shrink-0">
                            <ChevronRight className="h-4 w-4 text-primary" />
                        </div>
                    </div>

                    {/* Stats */}
                    <div className="flex items-center gap-4 mt-4 pt-4 border-t border-border/50">
                        <SeriesCardStat value={projectCount} label="剧集" highlight />
                        <SeriesCardStat value={characterCount} label="角色" />
                        <SeriesCardStat value={locationCount} label="场景" />
                    </div>
                </CardContent>
            </Card>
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
