"use client";

import { useState } from "react";
import Link from "next/link";
import { LayoutDashboard, ListCheck, Settings, ShieldAlert, Database, Play, ChevronLeft, ChevronRight, Users } from "lucide-react";
import { UserMenu } from "@/components/auth/UserMenu";

export default function AdminLayout({
    children,
}: {
    children: React.ReactNode;
}) {
    const [isCollapsed, setIsCollapsed] = useState(false);

    return (
        <div className="min-h-screen flex bg-muted/20">
            {/* Sidebar */}
            <aside className={`${isCollapsed ? 'w-16' : 'w-64'} bg-card border-r flex flex-col shrink-0 transition-all duration-300`}>
                <div className="h-14 border-b flex items-center px-4 font-semibold gap-2 justify-between">
                    {!isCollapsed && (
                        <>
                            <div className="flex items-center gap-2">
                                <ShieldAlert className="h-5 w-5 text-primary" />
                                <span>System Admin</span>
                            </div>
                        </>
                    )}
                    <button
                        onClick={() => setIsCollapsed(!isCollapsed)}
                        className="p-1.5 rounded-md hover:bg-muted transition-colors"
                        title={isCollapsed ? "展开侧边栏" : "收起侧边栏"}
                    >
                        {isCollapsed ? (
                            <ChevronRight className="h-4 w-4" />
                        ) : (
                            <ChevronLeft className="h-4 w-4" />
                        )}
                    </button>
                </div>

                <nav className="flex-1 p-4 space-y-1">
                    <Link
                        href="/admin"
                        className="flex items-center gap-3 px-3 py-2 text-sm font-medium rounded-md hover:bg-muted transition-colors text-foreground/80 hover:text-foreground"
                        title={isCollapsed ? "Dashboard" : ""}
                    >
                        <LayoutDashboard className="h-4 w-4 shrink-0" />
                        {!isCollapsed && <span>Dashboard</span>}
                    </Link>
                    <Link
                        href="/admin/tasks"
                        className="flex items-center gap-3 px-3 py-2 text-sm font-medium rounded-md hover:bg-muted transition-colors text-foreground/80 hover:text-foreground"
                        title={isCollapsed ? "Task Queue" : ""}
                    >
                        <ListCheck className="h-4 w-4 shrink-0" />
                        {!isCollapsed && <span>Task Queue</span>}
                    </Link>
                    <Link
                        href="/admin/settings"
                        className="flex items-center gap-3 px-3 py-2 text-sm font-medium rounded-md hover:bg-muted transition-colors text-foreground/80 hover:text-foreground"
                        title={isCollapsed ? "Settings" : ""}
                    >
                        <Settings className="h-4 w-4 shrink-0" />
                        {!isCollapsed && <span>Settings</span>}
                    </Link>
                    <Link
                        href="/admin/models"
                        className="flex items-center gap-3 px-3 py-2 text-sm font-medium rounded-md hover:bg-muted transition-colors text-foreground/80 hover:text-foreground"
                        title={isCollapsed ? "Model Management" : ""}
                    >
                        <Database className="h-4 w-4 shrink-0" />
                        {!isCollapsed && <span>Model Management</span>}
                    </Link>
                    <Link
                        href="/admin/playground"
                        className="flex items-center gap-3 px-3 py-2 text-sm font-medium rounded-md hover:bg-muted transition-colors text-foreground/80 hover:text-foreground"
                        title={isCollapsed ? "Model Playground" : ""}
                    >
                        <Play className="h-4 w-4 shrink-0" />
                        {!isCollapsed && <span>Model Playground</span>}
                    </Link>
                    <Link
                        href="/admin/audit"
                        className="flex items-center gap-3 px-3 py-2 text-sm font-medium rounded-md hover:bg-muted transition-colors text-foreground/80 hover:text-foreground"
                        title={isCollapsed ? "AI Audit Log" : ""}
                    >
                        <ShieldAlert className="h-4 w-4 shrink-0" />
                        {!isCollapsed && <span>AI Audit Log</span>}
                    </Link>
                    <Link
                        href="/admin/users"
                        className="flex items-center gap-3 px-3 py-2 text-sm font-medium rounded-md hover:bg-muted transition-colors text-foreground/80 hover:text-foreground"
                        title={isCollapsed ? "User Management" : ""}
                    >
                        <Users className="h-4 w-4 shrink-0" />
                        {!isCollapsed && <span>User Management</span>}
                    </Link>
                </nav>

                {!isCollapsed && (
                    <div className="p-4 border-t text-xs text-muted-foreground text-center">
                        Storia Admin v0.1
                    </div>
                )}
            </aside>

            {/* Main Content */}
            <main className="flex-1 flex flex-col min-w-0 overflow-hidden">
                <header className="h-14 border-b bg-background/95 backdrop-blur flex items-center justify-end px-6 sticky top-0 z-10">
                    <UserMenu />
                </header>
                <div className="flex-1 overflow-auto p-8">
                    {children}
                </div>
            </main>
        </div>
    );
}
