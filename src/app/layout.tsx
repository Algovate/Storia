import type { Metadata } from "next";
import { Inter } from "next/font/google";
import "./globals.css";

const inter = Inter({
    subsets: ["latin"],
    display: "swap",
    variable: "--font-inter",
});

export const metadata: Metadata = {
    title: "Storia - Consistent Comic Generation",
    description: "Transform your stories into consistent, beautiful comics with AI",
    keywords: ["comic", "manga", "AI", "generation", "storytelling"],
};

export default function RootLayout({
    children,
}: Readonly<{
    children: React.ReactNode;
}>) {
    return (
        <html lang="en" className={inter.variable} suppressHydrationWarning>
            <body className="min-h-screen bg-background font-sans antialiased" suppressHydrationWarning>
                <div className="relative flex min-h-screen flex-col">
                    {children}
                </div>
            </body>
        </html>
    );
}
