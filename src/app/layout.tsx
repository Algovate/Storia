import type { Metadata } from "next";
import { Inter, Noto_Serif_SC } from "next/font/google";
import "./globals.css";
import { ToastProvider } from "@/components/ui/Toast";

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
    preload: true,
});

export const metadata: Metadata = {
    title: "Storia - 让想象可见",
    description: "打造角色一致、画面精美的分镜故事",
    keywords: ["storyboard", "comic", "manga", "AI", "generation", "storytelling", "分镜", "创作"],
};

export default function RootLayout({
    children,
}: Readonly<{
    children: React.ReactNode;
}>) {
    return (
        <html lang="en" className={`${inter.variable} ${notoSerifSC.variable}`} suppressHydrationWarning>
            <body
                className={`${inter.className} min-h-screen bg-background font-sans antialiased`}
                suppressHydrationWarning
            >
                <div className="relative flex min-h-screen flex-col">
                    <ToastProvider>
                        {children}
                    </ToastProvider>
                </div>
            </body>
        </html>
    );
}
