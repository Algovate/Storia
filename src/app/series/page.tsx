import { Header, PageContainer } from "@/components/layout";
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
            <Header
                navItems={[
                    { label: "工作台", href: "/" },
                    { label: "系列管理", href: "/series" },
                    { label: "素材库", href: "/library/sfx" },
                ]}
            />
            <main className="py-8">
                <PageContainer maxWidth="full" className="space-y-8">
                    <div className="flex items-center gap-2 mb-8">
                        <div className="p-2 rounded-lg bg-primary/10 text-primary">
                            <Layers className="h-6 w-6" />
                        </div>
                        <div>
                            <h1 className="text-2xl font-bold tracking-tight">系列管理</h1>
                            <p className="text-muted-foreground">管理所有的故事系列和世界观设定</p>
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
