import { PageContainer } from "@/components/layout";
import { SeriesListClient } from "@/components/series";
import prisma from "@/lib/infra/db";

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
            <main className="relative overflow-hidden">
                <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_top,_rgba(14,165,233,0.12),_transparent_55%)]" />
                <div className="pointer-events-none absolute -left-24 top-32 h-72 w-72 rounded-full bg-[radial-gradient(circle,_rgba(14,165,233,0.16),_transparent_70%)] blur-3xl" />
                <div className="pointer-events-none absolute -right-40 top-10 h-80 w-80 rounded-full bg-[radial-gradient(circle,_rgba(16,185,129,0.12),_transparent_70%)] blur-3xl" />

                <PageContainer maxWidth="full" className="relative space-y-6 py-6">
                    <SeriesListClient
                        initialSeries={series}
                        viewMode="grid"
                    />
                </PageContainer>
            </main>
        </div>
    );
}
