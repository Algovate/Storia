"use client";

import React from "react";
import { Header } from "@/components/layout";
import { usePathname } from "next/navigation";
import Link from "next/link";
import { Button } from "@/components/ui/Button";

function LibraryHeaderRightContent() {
    return (
        <Link href="/">
            <Button variant="ghost">
                返回首页
            </Button>
        </Link>
    );
}

export default function MainLayout({
    children,
}: {
    children: React.ReactNode;
}) {
    const pathname = usePathname();
    
    // 为 library 路径配置特殊的 Header
    const isLibraryPath = pathname?.startsWith("/library");
    
    const headerProps = isLibraryPath
        ? {
              episodeName: "素材库",
              navItems: [{ label: "音效库", href: "/library/sfx" }],
              rightContent: <LibraryHeaderRightContent />,
          }
        : {};

    return (
        <div className="min-h-screen bg-background">
            <Header {...headerProps} />
            {children}
        </div>
    );
}