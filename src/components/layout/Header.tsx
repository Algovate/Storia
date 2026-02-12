"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Button } from "@/components/ui";
import { Plus, Settings, Menu, X } from "lucide-react";
import { useState } from "react";
import { UnifiedTopBar, TopBarDivider, Branding } from "./";
import { UserMenu } from "@/components/auth/UserMenu";

export interface NavItem {
    label: string;
    href: string;
}

interface HeaderProps {
    showNewEpisode?: boolean;
    episodeName?: string;
    episodeStatus?: string;
    onMenuClick?: () => void;
    navItems?: NavItem[];
    rightContent?: React.ReactNode;
}

export function Header({
    showNewEpisode = true,
    episodeName,
    episodeStatus,
    onMenuClick,
    navItems,
    rightContent
}: HeaderProps) {
    const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
    const pathname = usePathname();
    const shouldShowNewEpisodeButton = showNewEpisode && pathname !== "/" && !pathname.startsWith("/series");

    const leftContent = (
        <Branding variant="full" />
    );

    const defaultNavItems: NavItem[] = [
        { label: "剧集", href: "/" },
        { label: "系列", href: "/series" },
    ];

    const currentNavItems = navItems || defaultNavItems;

    const centerContent = (
        <div className="hidden md:flex items-center gap-6">
            {currentNavItems.map((item) => (
                <Link
                    key={item.href}
                    href={item.href}
                    className="text-sm font-medium text-muted-foreground transition-colors hover:text-foreground"
                >
                    {item.label}
                </Link>
            ))}

            {episodeName && (
                <>
                    <TopBarDivider />
                    <div className="hidden sm:flex items-center gap-2">
                        <span className="text-sm font-medium text-foreground truncate max-w-[200px]">
                            {episodeName}
                        </span>
                        {episodeStatus && (
                            <span className="text-xs px-2 py-0.5 rounded-full bg-muted text-muted-foreground">
                                {episodeStatus}
                            </span>
                        )}
                    </div>
                </>
            )}
        </div>
    );

    const rightActions = (
        <div className="flex items-center gap-3">
            {rightContent ? (
                rightContent
            ) : (
                <>
                    {shouldShowNewEpisodeButton && (
                        <Link href="/episodes/new">
                            <Button size="sm" className="hidden sm:flex">
                                <Plus className="mr-2 h-4 w-4" />
                                新建剧集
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

            {/* User Menu */}
            <div className="hidden sm:block">
                <UserMenu />
            </div>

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
    );

    return (
        <>
            <UnifiedTopBar
                left={leftContent}
                center={centerContent}
                right={rightActions}
            />

            {/* Mobile menu */}
            {mobileMenuOpen && (
                <div className="border-b bg-background p-4 sm:hidden">
                    {currentNavItems.map((item) => (
                        <Link key={item.href} href={item.href} className="block py-2">
                            <div className="text-sm font-medium text-muted-foreground hover:text-foreground">
                                {item.label}
                            </div>
                        </Link>
                    ))}

                    {!rightContent && shouldShowNewEpisodeButton && (
                        <Link href="/episodes/new" className="block mt-2">
                            <Button variant="outline" className="w-full justify-start">
                                <Plus className="mr-2 h-4 w-4" />
                                新建剧集
                            </Button>
                        </Link>
                    )}
                    {episodeName && (
                        <div className="mt-3 px-2">
                            <div className="text-sm font-medium text-foreground">
                                {episodeName}
                            </div>
                            {episodeStatus && (
                                <div className="text-xs text-muted-foreground mt-1">
                                    {episodeStatus}
                                </div>
                            )}
                        </div>
                    )}
                </div>
            )}
        </>
    );
}
