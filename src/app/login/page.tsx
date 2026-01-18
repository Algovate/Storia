"use client";

import { useState, Suspense } from "react";
import { signIn } from "next-auth/react";
import { useRouter, useSearchParams } from "next/navigation";
import Link from "next/link";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";
import { Label } from "@/components/ui/Label";
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from "@/components/ui/Card";
import { Loader2, ArrowRight } from "lucide-react";
import { PageLayout, BrandLogo } from "@/components/landing";

/**
 * 验证和清理 callbackUrl，防止开放重定向攻击
 * - 如果 callbackUrl 是完整 URL，提取路径部分
 * - 确保路径是相对路径（以 / 开头）
 * - 如果路径无效，返回默认路径 "/"
 */
function sanitizeCallbackUrl(callbackUrl: string | null): string {
    if (!callbackUrl) {
        return "/";
    }

    try {
        // 如果包含协议（http:// 或 https://），说明是完整 URL
        if (callbackUrl.startsWith("http://") || callbackUrl.startsWith("https://")) {
            // 提取路径部分
            const url = new URL(callbackUrl);
            callbackUrl = url.pathname + url.search;
        }

        // 验证路径是否安全：必须以 / 开头，且不包含协议或域名
        if (callbackUrl.startsWith("/") && !callbackUrl.includes("://")) {
            // 确保路径不包含危险字符（基本验证）
            if (!callbackUrl.includes("<") && !callbackUrl.includes(">")) {
                return callbackUrl;
            }
        }
    } catch {
        // URL 解析失败，使用默认路径
    }

    // 如果验证失败，返回默认路径
    return "/";
}

/**
 * 登录表单组件 (需要 useSearchParams，必须放在 Suspense 中)
 */
function LoginForm() {
    const router = useRouter();
    const searchParams = useSearchParams();
    const rawCallbackUrl = searchParams.get("callbackUrl");
    const callbackUrl = sanitizeCallbackUrl(rawCallbackUrl);
    const error = searchParams.get("error");

    const [email, setEmail] = useState("");
    const [password, setPassword] = useState("");
    const [isLoading, setIsLoading] = useState(false);
    const [errorMessage, setErrorMessage] = useState(
        error === "CredentialsSignin" ? "邮箱或密码错误" : ""
    );

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        setIsLoading(true);
        setErrorMessage("");

        try {
            const result = await signIn("credentials", {
                email,
                password,
                redirect: false,
            });

            if (result?.error) {
                setErrorMessage("邮箱或密码错误");
            } else {
                router.push(callbackUrl);
                router.refresh();
            }
        } catch {
            setErrorMessage("登录失败，请稍后重试");
        } finally {
            setIsLoading(false);
        }
    };

    return (
        <Card className="w-full max-w-md glass-card shadow-xl border-border/50 animate-in-up">
            <CardHeader className="space-y-1 text-center pb-6">
                <CardTitle className="text-3xl md:text-4xl font-bold">
                    <span className="gradient-text">登录</span>
                </CardTitle>
                <CardDescription className="text-base">
                    欢迎回来，请使用您的邮箱登录
                </CardDescription>
            </CardHeader>
            <CardContent>
                <form onSubmit={handleSubmit} className="space-y-5">
                    <div className="space-y-2">
                        <Label htmlFor="email" className="text-sm font-medium">
                            邮箱
                        </Label>
                        <Input
                            id="email"
                            type="email"
                            value={email}
                            onChange={(e) => setEmail(e.target.value)}
                            required
                            placeholder="your@email.com"
                            className="h-11 bg-background/50 border-border/50 focus:border-primary/50 transition-all duration-300"
                        />
                    </div>
                    <div className="space-y-2">
                        <Label htmlFor="password" className="text-sm font-medium">
                            密码
                        </Label>
                        <Input
                            id="password"
                            type="password"
                            value={password}
                            onChange={(e) => setPassword(e.target.value)}
                            required
                            placeholder="••••••••"
                            className="h-11 bg-background/50 border-border/50 focus:border-primary/50 transition-all duration-300"
                        />
                    </div>

                    {errorMessage && (
                        <div className="text-sm font-medium text-destructive text-center p-3 bg-destructive/10 rounded-lg border border-destructive/20 animate-scale-in">
                            {errorMessage}
                        </div>
                    )}

                    <Button
                        className="ripple w-full h-11 text-base font-semibold gradient-animated text-white glow-primary hover:scale-[1.02] transition-all duration-300 shadow-lg shadow-primary/20"
                        type="submit"
                        disabled={isLoading}
                    >
                        {isLoading ? (
                            <>
                                <Loader2 className="mr-2 h-5 w-5 animate-spin" />
                                登录中...
                            </>
                        ) : (
                            <>
                                登录
                                <ArrowRight className="ml-2 h-5 w-5" />
                            </>
                        )}
                    </Button>
                </form>
            </CardContent>
            <CardFooter className="flex flex-col gap-2 text-center text-sm pt-6">
                <div className="text-muted-foreground">
                    如需创建账号，请联系管理员
                </div>
            </CardFooter>
        </Card>
    );
}

/**
 * 加载状态骨架
 */
function LoginFormSkeleton() {
    return (
        <Card className="w-full max-w-md glass-card shadow-xl border-border/50 animate-pulse">
            <CardHeader className="space-y-2 text-center pb-6">
                <div className="h-10 bg-muted/50 rounded w-1/3 mx-auto" />
                <div className="h-5 bg-muted/50 rounded w-2/3 mx-auto" />
            </CardHeader>
            <CardContent className="space-y-5">
                <div className="space-y-2">
                    <div className="h-4 bg-muted/50 rounded w-12" />
                    <div className="h-11 bg-muted/50 rounded" />
                </div>
                <div className="space-y-2">
                    <div className="h-4 bg-muted/50 rounded w-12" />
                    <div className="h-11 bg-muted/50 rounded" />
                </div>
                <div className="h-11 bg-muted/50 rounded mt-4" />
            </CardContent>
        </Card>
    );
}

/**
 * 登录页面
 */
export default function LoginPage() {
    return (
        <PageLayout backgroundVariant="minimal" backgroundOpacity={60}>
            <div className="min-h-screen flex items-center justify-center p-4">
                <div className="w-full max-w-md flex flex-col items-center gap-8 animate-in-up">
                    {/* Enhanced Logo/Brand */}
                    <div className="text-center space-y-3 animate-bounce-in">
                        <BrandLogo href="/" size="lg" />
                    </div>

                    {/* Login Card with Suspense */}
                    <Suspense fallback={<LoginFormSkeleton />}>
                        <LoginForm />
                    </Suspense>

                    {/* Enhanced Footer */}
                    <div className="text-center space-y-2 animate-in-up delay-300">
                        <p className="text-muted-foreground text-sm">
                            © 2026 好剧工坊. All rights reserved.
                        </p>
                        <Link
                            href="/landing"
                            className="text-sm text-primary hover:text-primary/80 transition-colors inline-flex items-center gap-1"
                        >
                            返回首页
                            <ArrowRight className="w-3 h-3" />
                        </Link>
                    </div>
                </div>
            </div>
        </PageLayout>
    );
}
