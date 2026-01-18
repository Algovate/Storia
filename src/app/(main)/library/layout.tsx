import React from "react";

export default function LibraryLayout({
    children,
}: {
    children: React.ReactNode;
}) {
    return (
        <main className="container py-6">{children}</main>
    );
}
