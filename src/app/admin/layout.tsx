"use client";

import { useState } from "react";
import Link from "next/link";
import { LayoutDashboard, ListCheck, Settings, ShieldAlert, Database, Play, ChevronLeft, ChevronRight, Users, Sparkles, KeyRound } from "lucide-react";
import { UserMenu } from "@/components/auth/UserMenu";
import { cn } from "@/lib/infra/utils";

export default function AdminLayout({
    children,
}: {
    children: React.ReactNode;
}) {
    const [isCollapsed, setIsCollapsed] = useState(false);

    return (
        <div className="min-h-screen flex bg-muted/20">
            {/* Sidebar */}
            <aside className={cn("bg-card border-r flex flex-col shrink-0 transition-all duration-300", isCollapsed ? "w-16" : "w-64")}>
                <div className="h-14 border-b flex items-center px-4 font-semibold gap-2 justify-between">
                    {!isCollapsed && (
                        <>
                            <div className="flex items-center gap-2">
                                <ShieldAlert className="h-5 w-5 text-primary" />
                                <span>系统管理</span>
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
                    {/* 好剧工坊工作台 */}
                    <Link
                        href="/"
                        className={cn(
                            "flex items-center gap-3 px-3 py-2.5 rounded-lg transition-all",
                            isCollapsed 
                                ? "justify-center hover:bg-muted" 
                                : "bg-primary/10 hover:bg-primary/15 border border-primary/20"
                        )}
                        title={isCollapsed ? "好剧工坊" : ""}
                    >
                        <div className={cn(
                            "rounded-lg bg-primary flex items-center justify-center shrink-0",
                            isCollapsed ? "w-8 h-8" : "w-10 h-10"
                        )}>
                            <Sparkles className={cn("text-white", isCollapsed ? "h-4 w-4" : "h-5 w-5")} />
                        </div>
                        {!isCollapsed && (
                            <div className="flex flex-col min-w-0">
                                <span className="text-sm font-semibold text-foreground">好剧工坊</span>
                                <span className="text-xs text-muted-foreground truncate">让好故事动起来</span>
                            </div>
                        )}
                    </Link>
                    
                    <Link
                        href="/admin"
                        className="flex items-center gap-3 px-3 py-2 text-sm font-medium rounded-md hover:bg-muted transition-colors text-foreground/80 hover:text-foreground"
                        title={isCollapsed ? "仪表盘" : ""}
                    >
                        <LayoutDashboard className="h-4 w-4 shrink-0" />
                        {!isCollapsed && <span>仪表盘</span>}
                    </Link>
                    <Link
                        href="/admin/tasks"
                        className="flex items-center gap-3 px-3 py-2 text-sm font-medium rounded-md hover:bg-muted transition-colors text-foreground/80 hover:text-foreground"
                        title={isCollapsed ? "任务队列" : ""}
                    >
                        <ListCheck className="h-4 w-4 shrink-0" />
                        {!isCollapsed && <span>任务队列</span>}
                    </Link>
                    <Link
                        href="/admin/settings"
                        className="flex items-center gap-3 px-3 py-2 text-sm font-medium rounded-md hover:bg-muted transition-colors text-foreground/80 hover:text-foreground"
                        title={isCollapsed ? "设置" : ""}
                    >
                        <Settings className="h-4 w-4 shrink-0" />
                        {!isCollapsed && <span>设置</span>}
                    </Link>
                    <Link
                        href="/admin/models"
                        className="flex items-center gap-3 px-3 py-2 text-sm font-medium rounded-md hover:bg-muted transition-colors text-foreground/80 hover:text-foreground"
                        title={isCollapsed ? "模型管理" : ""}
                    >
                        <Database className="h-4 w-4 shrink-0" />
                        {!isCollapsed && <span>模型管理</span>}
                    </Link>
                    <Link
                        href="/admin/playground"
                        className="flex items-center gap-3 px-3 py-2 text-sm font-medium rounded-md hover:bg-muted transition-colors text-foreground/80 hover:text-foreground"
                        title={isCollapsed ? "模型试验场" : ""}
                    >
                        <Play className="h-4 w-4 shrink-0" />
                        {!isCollapsed && <span>模型试验场</span>}
                    </Link>
                    <Link
                        href="/admin/audit"
                        className="flex items-center gap-3 px-3 py-2 text-sm font-medium rounded-md hover:bg-muted transition-colors text-foreground/80 hover:text-foreground"
                        title={isCollapsed ? "AI 审计日志" : ""}
                    >
                        <ShieldAlert className="h-4 w-4 shrink-0" />
                        {!isCollapsed && <span>AI 审计日志</span>}
                    </Link>
                    <Link
                        href="/admin/users"
                        className="flex items-center gap-3 px-3 py-2 text-sm font-medium rounded-md hover:bg-muted transition-colors text-foreground/80 hover:text-foreground"
                        title={isCollapsed ? "用户管理" : ""}
                    >
                        <Users className="h-4 w-4 shrink-0" />
                        {!isCollapsed && <span>用户管理</span>}
                    </Link>
                    <Link
                        href="/admin/api-tokens"
                        className="flex items-center gap-3 px-3 py-2 text-sm font-medium rounded-md hover:bg-muted transition-colors text-foreground/80 hover:text-foreground"
                        title={isCollapsed ? "API Token" : ""}
                    >
                        <KeyRound className="h-4 w-4 shrink-0" />
                        {!isCollapsed && <span>API Token</span>}
                    </Link>
                </nav>

                {!isCollapsed && (
                    <div className="p-4 border-t text-xs text-muted-foreground text-center">
                        Storia 管理台 v0.1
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
