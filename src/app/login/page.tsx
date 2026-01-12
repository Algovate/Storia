"use client";

import { useState, Suspense } from "react";
import { signIn } from "next-auth/react";
import { useRouter, useSearchParams } from "next/navigation";
import Link from "next/link";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";
import { Label } from "@/components/ui/Label";
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from "@/components/ui/Card";
import { Loader2 } from "lucide-react";

/**
 * 登录表单组件 (需要 useSearchParams，必须放在 Suspense 中)
 */
function LoginForm() {
    const router = useRouter();
    const searchParams = useSearchParams();
    const callbackUrl = searchParams.get("callbackUrl") || "/";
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
        <Card className="w-full max-w-md shadow-lg border-border/50">
            <CardHeader className="space-y-1 text-center">
                <CardTitle className="text-2xl font-bold">登录</CardTitle>
                <CardDescription>
                    欢迎回来，请使用您的邮箱登录
                </CardDescription>
            </CardHeader>
            <CardContent>
                <form onSubmit={handleSubmit} className="space-y-4">
                    <div className="space-y-2">
                        <Label htmlFor="email">邮箱</Label>
                        <Input
                            id="email"
                            type="email"
                            value={email}
                            onChange={(e) => setEmail(e.target.value)}
                            required
                            placeholder="your@email.com"
                        />
                    </div>
                    <div className="space-y-2">
                        <Label htmlFor="password">密码</Label>
                        <Input
                            id="password"
                            type="password"
                            value={password}
                            onChange={(e) => setPassword(e.target.value)}
                            required
                            placeholder="••••••••"
                        />
                    </div>

                    {errorMessage && (
                        <div className="text-sm font-medium text-destructive text-center p-2 bg-destructive/10 rounded-md">
                            {errorMessage}
                        </div>
                    )}

                    <Button className="w-full" type="submit" disabled={isLoading}>
                        {isLoading ? (
                            <>
                                <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                                登录中...
                            </>
                        ) : (
                            "登录"
                        )}
                    </Button>
                </form>
            </CardContent>
            <CardFooter className="flex flex-col gap-2 text-center text-sm">
                <div className="text-muted-foreground">
                    还没有账号？{" "}
                    <Link
                        href="/register"
                        className="text-primary hover:underline underline-offset-4"
                    >
                        立即注册
                    </Link>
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
        <Card className="w-full max-w-md shadow-lg border-border/50 animate-pulse">
            <CardHeader className="space-y-2 text-center">
                <div className="h-8 bg-muted rounded w-1/3 mx-auto" />
                <div className="h-4 bg-muted rounded w-2/3 mx-auto" />
            </CardHeader>
            <CardContent className="space-y-4">
                <div className="space-y-2">
                    <div className="h-4 bg-muted rounded w-12" />
                    <div className="h-10 bg-muted rounded" />
                </div>
                <div className="space-y-2">
                    <div className="h-4 bg-muted rounded w-12" />
                    <div className="h-10 bg-muted rounded" />
                </div>
                <div className="h-10 bg-muted rounded mt-4" />
            </CardContent>
        </Card>
    );
}

/**
 * 登录页面
 */
export default function LoginPage() {
    return (
        <div className="min-h-screen flex items-center justify-center p-4 bg-muted/30">
            <div className="w-full max-w-md flex flex-col items-center gap-8">
                {/* Logo/Brand */}
                <div className="text-center space-y-2">
                    <h1 className="text-3xl font-bold tracking-tighter">好剧工坊</h1>
                    <p className="text-muted-foreground">让好故事动起来</p>
                </div>

                {/* Login Card with Suspense */}
                <Suspense fallback={<LoginFormSkeleton />}>
                    <LoginForm />
                </Suspense>

                {/* Footer */}
                <p className="text-muted-foreground text-sm">
                    © 2026 好剧工坊. All rights reserved.
                </p>
            </div>
        </div>
    );
}
