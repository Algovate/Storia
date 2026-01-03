import type { Metadata } from "next";
import { Inter } from "next/font/google";
import "./globals.css";

const inter = Inter({
    subsets: ["latin"],
    display: "swap",
    variable: "--font-inter",
});

export const metadata: Metadata = {
    title: "故事工坊 - AI 分镜创作助手",
    description: "使用 AI 打造角色一致、画面精美的分镜故事",
    keywords: ["storyboard", "comic", "manga", "AI", "generation", "storytelling", "分镜", "创作"],
};

export default function RootLayout({
    children,
}: Readonly<{
    children: React.ReactNode;
}>) {
    return (
        <html lang="en" className={inter.variable} suppressHydrationWarning>
            <body
                className={`${inter.className} min-h-screen bg-background font-sans antialiased`}
                suppressHydrationWarning
            >
                <div className="relative flex min-h-screen flex-col">
                    {children}
                </div>
            </body>
        </html>
    );
}
