import Link from "next/link";
import { LayoutDashboard, ListCheck, Settings, ShieldAlert, Database, Play } from "lucide-react";

export default function AdminLayout({
    children,
}: {
    children: React.ReactNode;
}) {
    return (
        <div className="min-h-screen flex bg-muted/20">
            {/* Sidebar */}
            <aside className="w-64 bg-card border-r flex flex-col shrink-0">
                <div className="h-14 border-b flex items-center px-6 font-semibold gap-2">
                    <ShieldAlert className="h-5 w-5 text-primary" />
                    <span>System Admin</span>
                </div>

                <nav className="flex-1 p-4 space-y-1">
                    <Link
                        href="/admin"
                        className="flex items-center gap-3 px-3 py-2 text-sm font-medium rounded-md hover:bg-muted transition-colors text-foreground/80 hover:text-foreground"
                    >
                        <LayoutDashboard className="h-4 w-4" />
                        Dashboard
                    </Link>
                    <Link
                        href="/admin/tasks"
                        className="flex items-center gap-3 px-3 py-2 text-sm font-medium rounded-md hover:bg-muted transition-colors text-foreground/80 hover:text-foreground"
                    >
                        <ListCheck className="h-4 w-4" />
                        Task Queue
                    </Link>
                    <Link
                        href="/admin/settings"
                        className="flex items-center gap-3 px-3 py-2 text-sm font-medium rounded-md hover:bg-muted transition-colors text-foreground/80 hover:text-foreground"
                    >
                        <Settings className="h-4 w-4" />
                        Settings
                    </Link>
                    <Link
                        href="/admin/models"
                        className="flex items-center gap-3 px-3 py-2 text-sm font-medium rounded-md hover:bg-muted transition-colors text-foreground/80 hover:text-foreground"
                    >
                        <Database className="h-4 w-4" />
                        Model Management
                    </Link>
                    <Link
                        href="/admin/playground"
                        className="flex items-center gap-3 px-3 py-2 text-sm font-medium rounded-md hover:bg-muted transition-colors text-foreground/80 hover:text-foreground"
                    >
                        <Play className="h-4 w-4" />
                        Model Playground
                    </Link>
                    <Link
                        href="/admin/audit"
                        className="flex items-center gap-3 px-3 py-2 text-sm font-medium rounded-md hover:bg-muted transition-colors text-foreground/80 hover:text-foreground"
                    >
                        <ShieldAlert className="h-4 w-4" />
                        AI Audit Log
                    </Link>
                </nav>

                <div className="p-4 border-t text-xs text-muted-foreground text-center">
                    Storia Admin v0.1
                </div>
            </aside>

            {/* Main Content */}
            <main className="flex-1 flex flex-col min-w-0 overflow-hidden">
                <div className="flex-1 overflow-auto p-8">
                    {children}
                </div>
            </main>
        </div>
    );
}
