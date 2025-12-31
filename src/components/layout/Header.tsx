"use client";

import Link from "next/link";
import { Button } from "@/components/ui";
import { Sparkles, Plus, Settings, Menu, X } from "lucide-react";
import { useState } from "react";

interface HeaderProps {
    showNewProject?: boolean;
    projectName?: string;
    projectStatus?: string;
    onMenuClick?: () => void;
}

export interface NavItem {
    label: string;
    href: string;
}

interface HeaderProps {
    showNewProject?: boolean;
    projectName?: string;
    projectStatus?: string;
    onMenuClick?: () => void;
    navItems?: NavItem[];
    rightContent?: React.ReactNode;
}

export function Header({
    showNewProject = true,
    projectName,
    projectStatus,
    onMenuClick,
    navItems,
    rightContent
}: HeaderProps) {
    const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

    return (
        <header className="sticky top-0 z-50 w-full border-b bg-background/95 backdrop-blur supports-[backdrop-filter]:bg-background/60">
            <div className="container mx-auto px-4 sm:px-6 lg:px-8">
                <div className="flex h-16 items-center justify-between">
                    {/* Left: Logo/Brand */}
                    <div className="flex items-center gap-4">
                        <Link
                            href="/"
                            className="flex items-center gap-3 hover:opacity-80 transition-opacity"
                        >
                            <div className="h-9 w-9 rounded-xl gradient-primary flex items-center justify-center shadow-lg shadow-primary/20 ring-1 ring-white/20">
                                <Sparkles className="h-5 w-5 text-white" />
                            </div>
                            <span className="text-xl font-bold tracking-tight hidden sm:inline">
                                故事工坊
                            </span>
                        </Link>

                        <div className="hidden md:flex items-center ml-6 gap-6">
                            {navItems ? (
                                navItems.map((item) => (
                                    <Link
                                        key={item.href}
                                        href={item.href}
                                        className="text-sm font-medium text-muted-foreground transition-colors hover:text-foreground"
                                    >
                                        {item.label}
                                    </Link>
                                ))
                            ) : (
                                <Link
                                    href="/library/sfx"
                                    className="text-sm font-medium text-muted-foreground transition-colors hover:text-foreground"
                                >
                                    素材库
                                </Link>
                            )}
                        </div>

                        {/* Project context divider */}
                        {projectName && (
                            <>
                                <div className="h-4 w-px bg-border hidden sm:block" />
                                <div className="hidden sm:flex items-center gap-2">
                                    <span className="text-sm font-medium text-foreground truncate max-w-[200px]">
                                        {projectName}
                                    </span>
                                    {projectStatus && (
                                        <span className="text-xs px-2 py-0.5 rounded-full bg-muted text-muted-foreground">
                                            {projectStatus}
                                        </span>
                                    )}
                                </div>
                            </>
                        )}
                    </div>

                    {/* Right: Actions */}
                    <div className="flex items-center gap-3">
                        {rightContent ? (
                            rightContent
                        ) : (
                            <>
                                {showNewProject && (
                                    <Link href="/projects/new">
                                        <Button size="sm" className="hidden sm:flex">
                                            <Plus className="mr-2 h-4 w-4" />
                                            新建项目
                                        </Button>
                                    </Link>
                                )}

                                {onMenuClick && (
                                    <Button
                                        variant="ghost"
                                        size="icon"
                                        onClick={onMenuClick}
                                        className="hidden sm:flex"
                                    >
                                        <Settings className="h-4 w-4" />
                                    </Button>
                                )}
                            </>
                        )}

                        {/* Mobile menu button */}
                        <Button
                            variant="ghost"
                            size="icon"
                            className="sm:hidden"
                            onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
                        >
                            {mobileMenuOpen ? (
                                <X className="h-5 w-5" />
                            ) : (
                                <Menu className="h-5 w-5" />
                            )}
                        </Button>
                    </div>
                </div>

                {/* Mobile menu */}
                {mobileMenuOpen && (
                    <div className="border-t py-4 sm:hidden">
                        {navItems && navItems.map((item) => (
                            <Link key={item.href} href={item.href} className="block py-2">
                                <div className="text-sm font-medium text-muted-foreground hover:text-foreground">
                                    {item.label}
                                </div>
                            </Link>
                        ))}

                        {!rightContent && showNewProject && (
                            <Link href="/projects/new" className="block mt-2">
                                <Button variant="outline" className="w-full justify-start">
                                    <Plus className="mr-2 h-4 w-4" />
                                    新建项目
                                </Button>
                            </Link>
                        )}
                        {projectName && (
                            <div className="mt-3 px-2">
                                <div className="text-sm font-medium text-foreground">
                                    {projectName}
                                </div>
                                {projectStatus && (
                                    <div className="text-xs text-muted-foreground mt-1">
                                        {projectStatus}
                                    </div>
                                )}
                            </div>
                        )}
                    </div>
                )}
            </div>
        </header>
    );
}

