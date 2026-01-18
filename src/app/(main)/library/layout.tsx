import React from "react";
import Link from "next/link";
import { Button } from "@/components/ui/Button";
import { Header } from "@/components/layout/Header";

export default function LibraryLayout({
    children,
}: {
    children: React.ReactNode;
}) {
    return (
        <>
            <Header
                episodeName="素材库"
                navItems={[{ label: "音效库", href: "/library/sfx" }]}
                rightContent={
                    <Link href="/">
                        <Button variant="ghost">
                            返回首页
                        </Button>
                    </Link>
                }
            />
            <main className="container py-6">{children}</main>
        </>
    );
}
