import type { Metadata } from "next";
import localFont from "next/font/local";
import "./globals.css";
import { ToastProvider } from "@/components/ui";
import { SessionProvider } from "@/components/auth/SessionProvider";
import { ThemeProvider } from "@/components/ThemeProvider";

// Use local font files from public/fonts directory
// Run `npm run download-fonts:cdn` to download fonts from multiple CDN sources
const inter = localFont({
    src: [
        {
            path: "../../public/fonts/inter/Inter-Regular.woff2",
            weight: "400",
            style: "normal",
        },
        {
            path: "../../public/fonts/inter/Inter-Medium.woff2",
            weight: "500",
            style: "normal",
        },
        {
            path: "../../public/fonts/inter/Inter-SemiBold.woff2",
            weight: "600",
            style: "normal",
        },
        {
            path: "../../public/fonts/inter/Inter-Bold.woff2",
            weight: "700",
            style: "normal",
        },
    ],
    display: "swap",
    variable: "--font-inter",
    preload: false,
});

const notoSerifSC = localFont({
    src: [
        {
            path: "../../public/fonts/noto-serif-sc/Noto-Serif-SC-Regular.woff2",
            weight: "400",
            style: "normal",
        },
        {
            path: "../../public/fonts/noto-serif-sc/Noto-Serif-SC-Medium.woff2",
            weight: "500",
            style: "normal",
        },
        {
            path: "../../public/fonts/noto-serif-sc/Noto-Serif-SC-Bold.woff2",
            weight: "700",
            style: "normal",
        },
    ],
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
