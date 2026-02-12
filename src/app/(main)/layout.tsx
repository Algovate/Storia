"use client";

import React from "react";
import { Header } from "@/components/layout";

export default function MainLayout({
    children,
}: {
    children: React.ReactNode;
}) {
    return (
        <div className="min-h-screen bg-background">
            <Header />
            {children}
        </div>
    );
}
