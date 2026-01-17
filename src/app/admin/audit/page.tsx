import prisma from "@/lib/infra/db";
import { AuditLogTable } from "@/components/admin/AuditLogTable";
import { AuditFilters } from "@/components/admin/AuditFilters";
import { LayoutDashboard, Activity } from "lucide-react";

export const dynamic = "force-dynamic";

export default async function DirectorAuditPage(props: {
    searchParams: Promise<{ [key: string]: string | string[] | undefined }>;
}) {
    // Await searchParams before accessing properties
    const params = await props.searchParams;
    const typeFilter = typeof params.type === "string" ? params.type : undefined;
    const limit = typeof params.limit === "string" ? parseInt(params.limit) : 50;

    const logs = await prisma.directorAuditLog.findMany({
        where: {
            ...(typeFilter ? { type: typeFilter } : {}),
        },
        orderBy: {
            createdAt: "desc",
        },
        take: limit,
        include: {
            episode: {
                select: { name: true },
            },
        },
    });

    const formattedLogs = logs.map((log: typeof logs[0]) => ({
        ...log,
        input: safeJsonParse(log.input),
        output: safeJsonParse(log.output),
        metadata: safeJsonParse(log.metadata),
    }));

    return (
        <div className="flex flex-col h-full space-y-4">
            <div className="flex items-center justify-between">
                <div>
                    <h1 className="text-2xl font-bold tracking-tight flex items-center gap-2">
                        <LayoutDashboard className="h-6 w-6 text-primary" />
                        Generation Audit
                    </h1>
                    <p className="text-muted-foreground text-sm mt-1">
                        System-wide AI generation trace and performance monitoring.
                    </p>
                </div>
                <div className="flex items-center bg-muted/50 px-3 py-1 rounded-full text-xs text-muted-foreground border">
                    <Activity className="h-3.5 w-3.5 mr-2 text-green-500" />
                    Last {formattedLogs.length} Events
                </div>
            </div>

            <div className="flex flex-col gap-4">
                <AuditFilters currentType={typeFilter} />
                <div className="rounded-md border bg-card shadow-sm">
                    <AuditLogTable logs={formattedLogs} />
                </div>
            </div>
        </div>
    );
}

function safeJsonParse(val: string | null) {
    if (!val) return null;
    try {
        const parsed = JSON.parse(val);
        return parsed;
    } catch {
        return val;
    }
}
