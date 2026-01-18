"use client";

import Link from "next/link";
import {
    Film,
    Palette,
    Rocket,
    Download,
    Users,
    Video,
    TrendingUp,
    ArrowRight,
    Sparkles,
    Play,
} from "lucide-react";
import { ProductDemo, useScrollReveal, PageLayout, BrandLogo } from "@/components/landing";

export default function LandingPage() {
    const heroReveal = useScrollReveal();
    const featuresReveal = useScrollReveal();
    const useCasesReveal = useScrollReveal();
    const ctaReveal = useScrollReveal();

    return (
        <PageLayout>
            {/* Enhanced Navigation with Sticky Support */}
            <nav className="relative z-50 flex items-center justify-between px-6 py-4 md:px-12 lg:px-24 backdrop-blur-sm bg-background/80 border-b border-border/50">
                <BrandLogo href="/" size="md" showTagline={false} />
                <div className="flex items-center gap-4">
                    <Link
                        href="/login"
                        className="px-4 py-2 text-sm text-muted-foreground hover:text-foreground transition-colors"
                    >
                        登录
                    </Link>
                    <Link
                        href="/register"
                        className="ripple px-5 py-2 text-sm font-medium rounded-lg gradient-animated text-white hover-glow hover:scale-105 transition-all duration-300"
                    >
                        免费开始
                    </Link>
                </div>
            </nav>

            {/* Enhanced Hero Section */}
            <section className="relative z-10 px-6 pt-12 md:pt-20 pb-20 md:pb-32 md:px-12 lg:px-24 text-center">
                <div
                    ref={heroReveal.ref}
                    className={`max-w-5xl mx-auto transition-all duration-700 ${
                        heroReveal.isRevealed ? "opacity-100 translate-y-0" : "opacity-0 translate-y-10"
                    }`}
                >
                    {/* Enhanced Badge */}
                    <div className="inline-flex items-center gap-2 px-5 py-2.5 rounded-full glass mb-8 animate-bounce-in">
                        <Sparkles className="w-4 h-4 text-primary icon-pulse" />
                        <span className="text-sm font-medium text-muted-foreground">AI 驱动的视频创作平台</span>
                    </div>

                    {/* Enhanced Main Title with Staggered Animation */}
                    <h1 className="text-6xl md:text-8xl lg:text-9xl font-bold mb-6 tracking-tight">
                        <span
                            className={`gradient-text inline-block transition-all duration-700 delay-100 ${
                                heroReveal.isRevealed ? "opacity-100 translate-y-0" : "opacity-0 translate-y-5"
                            }`}
                        >
                            好剧工坊
                        </span>
                    </h1>
                    <p
                        className={`text-2xl md:text-4xl lg:text-5xl text-muted-foreground mb-4 transition-all duration-700 delay-200 ${
                            heroReveal.isRevealed ? "opacity-100 translate-y-0" : "opacity-0 translate-y-5"
                        }`}
                    >
                        让好故事
                        <span className="text-primary font-semibold inline-block animate-shimmer-enhanced">
                            动
                        </span>
                        起来
                    </p>
                    <p
                        className={`text-lg md:text-xl text-muted-foreground/80 max-w-3xl mx-auto mb-12 transition-all duration-700 delay-300 ${
                            heroReveal.isRevealed ? "opacity-100 translate-y-0" : "opacity-0 translate-y-5"
                        }`}
                    >
                        面向创作者的智能系列内容生产系统。从构思到呈现，每一步都有 AI 智能协助。
                        把复杂的创作过程结构化、可视化，让创作更高效。
                    </p>

                    {/* Enhanced CTA Buttons */}
                    <div
                        className={`flex flex-col sm:flex-row items-center justify-center gap-4 mb-16 transition-all duration-700 delay-400 ${
                            heroReveal.isRevealed ? "opacity-100 translate-y-0" : "opacity-0 translate-y-5"
                        }`}
                    >
                        <Link
                            href="/register"
                            className="ripple group flex items-center gap-2 px-8 py-4 text-lg font-semibold rounded-xl gradient-animated text-white glow-primary hover:scale-105 transition-all duration-300 shadow-lg shadow-primary/30"
                        >
                            <Play className="w-5 h-5 icon-bounce" />
                            免费开始创作
                            <ArrowRight className="w-5 h-5 group-hover:translate-x-1 transition-transform" />
                        </Link>
                        <Link
                            href="#features"
                            className="flex items-center gap-2 px-8 py-4 text-lg font-medium rounded-xl glass hover:bg-white/10 hover:scale-105 transition-all duration-300 border border-border/50"
                        >
                            了解更多
                        </Link>
                    </div>
                </div>

                {/* Product Demo */}
                <div
                    className={`relative max-w-6xl mx-auto mt-12 md:mt-20 transition-all duration-700 delay-500 ${
                        heroReveal.isRevealed ? "opacity-100 translate-y-0" : "opacity-0 translate-y-10"
                    }`}
                >
                    <ProductDemo />
                </div>
            </section>

            {/* Enhanced Features Section */}
            <section
                id="features"
                className="relative z-10 px-6 py-24 md:py-32 md:px-12 lg:px-24"
            >
                <div className="max-w-6xl mx-auto">
                    <div
                        ref={featuresReveal.ref}
                        className={`text-center mb-16 transition-all duration-700 ${
                            featuresReveal.isRevealed ? "opacity-100 translate-y-0" : "opacity-0 translate-y-10"
                        }`}
                    >
                        <h2 className="text-4xl md:text-5xl lg:text-6xl font-bold mb-4">
                            <span className="gradient-text">核心特性</span>
                        </h2>
                        <p className="text-lg md:text-xl text-muted-foreground max-w-2xl mx-auto">
                            智能系统分担复杂，让创作者专注创作
                        </p>
                    </div>

                    <div className="grid grid-cols-1 md:grid-cols-2 gap-6 md:gap-8">
                        {/* Feature 1 */}
                        <div
                            className={`group glass-card rounded-2xl p-8 hover-lift cursor-default transition-all duration-700 delay-100 ${
                                featuresReveal.isRevealed
                                    ? "opacity-100 translate-y-0"
                                    : "opacity-0 translate-y-10"
                            }`}
                        >
                            <div className="w-14 h-14 rounded-xl gradient-primary flex items-center justify-center mb-6 group-hover:glow-primary group-hover:scale-110 transition-all duration-300 icon-rotate">
                                <Film className="w-7 h-7 text-white" />
                            </div>
                            <h3 className="text-xl md:text-2xl font-bold mb-3">智能故事解析</h3>
                            <p className="text-muted-foreground leading-relaxed">
                                将自然语言故事自动拆解为场景和分镜。自动识别故事中的角色及其特征，
                                智能选择最适合的生成模式。
                            </p>
                        </div>

                        {/* Feature 2 */}
                        <div
                            className={`group glass-card rounded-2xl p-8 hover-lift cursor-default transition-all duration-700 delay-200 ${
                                featuresReveal.isRevealed
                                    ? "opacity-100 translate-y-0"
                                    : "opacity-0 translate-y-10"
                            }`}
                        >
                            <div className="w-14 h-14 rounded-xl gradient-vibrant-2 flex items-center justify-center mb-6 group-hover:glow-primary group-hover:scale-110 transition-all duration-300 icon-bounce">
                                <Palette className="w-7 h-7 text-white" />
                            </div>
                            <h3 className="text-xl md:text-2xl font-bold mb-3">角色一致性保证</h3>
                            <p className="text-muted-foreground leading-relaxed">
                                自动生成角色参考图，确保视觉一致性。角色和场景可在系列内统一管理与复用，
                                自动检测生成图像的角色一致性。
                            </p>
                        </div>

                        {/* Feature 3 */}
                        <div
                            className={`group glass-card rounded-2xl p-8 hover-lift cursor-default transition-all duration-700 delay-300 ${
                                featuresReveal.isRevealed
                                    ? "opacity-100 translate-y-0"
                                    : "opacity-0 translate-y-10"
                            }`}
                        >
                            <div className="w-14 h-14 rounded-xl bg-gradient-to-br from-accent-500 to-chart-2 flex items-center justify-center mb-6 group-hover:glow-primary group-hover:scale-110 transition-all duration-300 icon-pulse">
                                <Rocket className="w-7 h-7 text-white" />
                            </div>
                            <h3 className="text-xl md:text-2xl font-bold mb-3">静态到动态升级</h3>
                            <p className="text-muted-foreground leading-relaxed">
                                系统理解内容所处的不同阶段，在适当时机从静态表达升级为动态呈现。
                                渐进式演进，无需推倒重来。
                            </p>
                        </div>

                        {/* Feature 4 */}
                        <div
                            className={`group glass-card rounded-2xl p-8 hover-lift cursor-default transition-all duration-700 delay-400 ${
                                featuresReveal.isRevealed
                                    ? "opacity-100 translate-y-0"
                                    : "opacity-0 translate-y-10"
                            }`}
                        >
                            <div className="w-14 h-14 rounded-xl gradient-vibrant-3 flex items-center justify-center mb-6 group-hover:glow-primary group-hover:scale-110 transition-all duration-300 icon-rotate">
                                <Download className="w-7 h-7 text-white" />
                            </div>
                            <h3 className="text-xl md:text-2xl font-bold mb-3">多格式导出</h3>
                            <p className="text-muted-foreground leading-relaxed">
                                Webtoon 格式适合移动端阅读，PNG/PDF 支持高质量打印。
                                静态漫视频和动态视频生成，适配多平台需求。
                            </p>
                        </div>
                    </div>
                </div>
            </section>

            {/* Enhanced Use Cases Section */}
            <section className="relative z-10 px-6 py-24 md:py-32 md:px-12 lg:px-24 bg-card/30 backdrop-blur-sm">
                <div className="max-w-6xl mx-auto">
                    <div
                        ref={useCasesReveal.ref}
                        className={`text-center mb-16 transition-all duration-700 ${
                            useCasesReveal.isRevealed ? "opacity-100 translate-y-0" : "opacity-0 translate-y-10"
                        }`}
                    >
                        <h2 className="text-4xl md:text-5xl lg:text-6xl font-bold mb-4">
                            <span className="gradient-text">应用场景</span>
                        </h2>
                        <p className="text-lg md:text-xl text-muted-foreground max-w-2xl mx-auto">
                            为不同类型的创作者提供智能支持
                        </p>
                    </div>

                    <div className="grid grid-cols-1 md:grid-cols-3 gap-6 md:gap-8">
                        {/* Use Case 1 */}
                        <div
                            className={`group glass-card rounded-2xl p-8 hover-lift cursor-default text-center transition-all duration-700 delay-100 ${
                                useCasesReveal.isRevealed
                                    ? "opacity-100 translate-y-0"
                                    : "opacity-0 translate-y-10"
                            }`}
                        >
                            <div className="w-16 h-16 mx-auto rounded-full gradient-primary-subtle flex items-center justify-center mb-6 group-hover:scale-110 transition-all duration-300 icon-bounce">
                                <Users className="w-8 h-8 text-primary" />
                            </div>
                            <h3 className="text-xl md:text-2xl font-bold mb-3">系列内容创作</h3>
                            <p className="text-muted-foreground text-sm md:text-base leading-relaxed">
                                将长剧本智能拆解为多集内容，统一管理系列角色和场景，系统协助下快速迭代每一集。
                            </p>
                        </div>

                        {/* Use Case 2 */}
                        <div
                            className={`group glass-card rounded-2xl p-8 hover-lift cursor-default text-center transition-all duration-700 delay-200 ${
                                useCasesReveal.isRevealed
                                    ? "opacity-100 translate-y-0"
                                    : "opacity-0 translate-y-10"
                            }`}
                        >
                            <div className="w-16 h-16 mx-auto rounded-full gradient-primary-subtle flex items-center justify-center mb-6 group-hover:scale-110 transition-all duration-300 icon-pulse">
                                <Video className="w-8 h-8 text-primary" />
                            </div>
                            <h3 className="text-xl md:text-2xl font-bold mb-3">短视频生产</h3>
                            <p className="text-muted-foreground text-sm md:text-base leading-relaxed">
                                输入故事文本自动生成分镜画面，批量生成多集内容，导出格式适配不同平台需求。
                            </p>
                        </div>

                        {/* Use Case 3 */}
                        <div
                            className={`group glass-card rounded-2xl p-8 hover-lift cursor-default text-center transition-all duration-700 delay-300 ${
                                useCasesReveal.isRevealed
                                    ? "opacity-100 translate-y-0"
                                    : "opacity-0 translate-y-10"
                            }`}
                        >
                            <div className="w-16 h-16 mx-auto rounded-full gradient-primary-subtle flex items-center justify-center mb-6 group-hover:scale-110 transition-all duration-300 icon-rotate">
                                <TrendingUp className="w-8 h-8 text-primary" />
                            </div>
                            <h3 className="text-xl md:text-2xl font-bold mb-3">内容升级演进</h3>
                            <p className="text-muted-foreground text-sm md:text-base leading-relaxed">
                                从静态漫画起步快速验证内容，在系统引导下逐步升级为动态视频，平滑演进内容形式。
                            </p>
                        </div>
                    </div>
                </div>
            </section>

            {/* Enhanced CTA Section */}
            <section className="relative z-10 px-6 py-32 md:py-40 md:px-12 lg:px-24 text-center">
                <div
                    ref={ctaReveal.ref}
                    className={`max-w-3xl mx-auto transition-all duration-700 ${
                        ctaReveal.isRevealed ? "opacity-100 translate-y-0" : "opacity-0 translate-y-10"
                    }`}
                >
                    <div className="glass-card rounded-3xl p-12 md:p-16 relative overflow-hidden">
                        {/* Enhanced Background glow */}
                        <div className="absolute inset-0 gradient-mesh opacity-40 animate-gradient" />

                        {/* Floating elements */}
                        <div className="absolute top-4 right-4 w-20 h-20 bg-primary/20 rounded-full blur-2xl animate-float" />
                        <div className="absolute bottom-4 left-4 w-24 h-24 bg-chart-2/20 rounded-full blur-2xl animate-float delay-200" />

                        <div className="relative z-10">
                            <h2 className="text-3xl md:text-5xl lg:text-6xl font-bold mb-6">
                                准备好让故事
                                <span className="gradient-text inline-block animate-shimmer-enhanced">动起来</span>
                                了吗？
                            </h2>
                            <p className="text-lg md:text-xl text-muted-foreground mb-10">
                                加入好剧工坊，让系统分担复杂，让创作者专注创作。
                            </p>
                            <Link
                                href="/register"
                                className="ripple group inline-flex items-center gap-2 px-10 py-5 text-lg font-semibold rounded-xl gradient-animated text-white glow-primary hover:scale-105 transition-all duration-300 shadow-lg shadow-primary/30"
                            >
                                <Sparkles className="w-5 h-5 icon-pulse" />
                                立即免费开始
                                <ArrowRight className="w-5 h-5 group-hover:translate-x-1 transition-transform" />
                            </Link>
                        </div>
                    </div>
                </div>
            </section>

            {/* Enhanced Footer */}
            <footer className="relative z-10 px-6 py-8 md:py-12 md:px-12 lg:px-24 border-t border-border/50 bg-card/30 backdrop-blur-sm">
                <div className="max-w-6xl mx-auto flex flex-col md:flex-row items-center justify-between gap-4">
                    <div className="flex items-center gap-2">
                        <div className="w-8 h-8 rounded-lg gradient-primary flex items-center justify-center">
                            <Film className="w-4 h-4 text-white" />
                        </div>
                        <span className="font-semibold gradient-text">好剧工坊</span>
                    </div>
                    <p className="text-sm text-muted-foreground">
                        © 2026 好剧工坊. 让系统分担复杂，让创作者专注创作。
                    </p>
                </div>
            </footer>
        </PageLayout>
    );
}
