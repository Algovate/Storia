import { PageContainer } from "@/components/layout";
import { SeriesListClient } from "@/components/series";
import prisma from "@/lib/infra/db";
import { Layers } from "lucide-react";

export const dynamic = "force-dynamic";

export default async function SeriesPage() {
    const series = await prisma.series.findMany({
        orderBy: { updatedAt: "desc" },
        include: {
            _count: {
                select: {
                    episodes: true,
                    characters: true,
                    locations: true,
                },
            },
        },
    });

    return (
        <div className="min-h-screen bg-background">
            <main className="relative py-10">
                <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_top,_rgba(14,165,233,0.12),_transparent_55%)]" />
                <div className="pointer-events-none absolute -left-24 top-32 h-72 w-72 rounded-full bg-[radial-gradient(circle,_rgba(14,165,233,0.16),_transparent_70%)] blur-3xl" />
                <div className="pointer-events-none absolute -right-40 top-10 h-80 w-80 rounded-full bg-[radial-gradient(circle,_rgba(16,185,129,0.12),_transparent_70%)] blur-3xl" />

                <PageContainer maxWidth="full" className="relative space-y-8">
                    <div className="flex items-center gap-3">
                        <div className="p-2.5 rounded-xl bg-primary/10 text-primary">
                            <Layers className="h-6 w-6" />
                        </div>
                        <div>
                            <p className="text-xs uppercase tracking-[0.2em] text-muted-foreground">Series Hub</p>
                            <h1 className="text-3xl font-semibold tracking-tight font-serif">系列管理</h1>
                        </div>
                    </div>

                    <SeriesListClient
                        initialSeries={series}
                        viewMode="grid"
                    />
                </PageContainer>
            </main>
        </div>
    );
}
