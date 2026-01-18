import { fetchDashboardData } from "@/lib/episode/dashboard";
import { DashboardClient } from "@/components/dashboard/DashboardClient";

export const dynamic = "force-dynamic";

export default async function DashboardPage() {
    const data = await fetchDashboardData();

    return (
        <div className="min-h-screen bg-background">
            <DashboardClient data={data} />
        </div>
    );
}
