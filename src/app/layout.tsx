import type { Metadata } from "next";
import { Inter, Noto_Serif_SC } from "next/font/google";
import "./globals.css";
import { ToastProvider } from "@/components/ui";
import { SessionProvider } from "@/components/auth/SessionProvider";
import { ThemeProvider } from "@/components/ThemeProvider";

const inter = Inter({
    subsets: ["latin"],
    weight: ["400", "500", "600", "700"],
    display: "swap",
    variable: "--font-inter",
    preload: false,
});

const notoSerifSC = Noto_Serif_SC({
    subsets: ["latin"],
    weight: ["400", "500", "700"],
    display: "swap",
    variable: "--font-noto-serif-sc",
    preload: false, // Only used in editor, not needed for initial page load
});

export async function generateMetadata(): Promise<Metadata> {
    return {
        title: "好剧工坊 - 让好故事动起来",
        description: "面向创作者的智能系列内容生产系统。理解故事、协助创作、支持系列化生产，让系统分担复杂，让创作者专注创作。",
        keywords: ["好剧工坊", "故事创作", "系列内容", "AI创作", "智能系统", "内容生产", "storyboard", "comic", "manga", "AI", "generation", "storytelling", "分镜", "创作"],
    };
}

export default function RootLayout({
    children,
}: Readonly<{
    children: React.ReactNode;
}>) {
    return (
        <html lang="en" className={`${inter.variable} ${notoSerifSC.variable}`} suppressHydrationWarning data-scroll-behavior="smooth">
            <body
                className={`${inter.className} min-h-screen bg-background font-sans antialiased`}
                suppressHydrationWarning
            >
                <div className="relative flex min-h-screen flex-col">
                    <SessionProvider>
                        <ThemeProvider
                            attribute="class"
                            defaultTheme="system"
                            enableSystem
                            disableTransitionOnChange
                        >
                            <ToastProvider>
                                {children}
                            </ToastProvider>
                        </ThemeProvider>
                    </SessionProvider>
                </div>
            </body>
        </html>
    );
}
