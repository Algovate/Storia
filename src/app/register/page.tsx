"use client";

import { useState } from "react";
import { signIn } from "next-auth/react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";
import { Label } from "@/components/ui/Label";
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from "@/components/ui/Card";
import { Loader2 } from "lucide-react";

/**
 * 注册页面
 */
export default function RegisterPage() {
    const router = useRouter();

    const [name, setName] = useState("");
    const [email, setEmail] = useState("");
    const [password, setPassword] = useState("");
    const [confirmPassword, setConfirmPassword] = useState("");
    const [isLoading, setIsLoading] = useState(false);
    const [errorMessage, setErrorMessage] = useState("");

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        setIsLoading(true);
        setErrorMessage("");

        // 验证密码匹配
        if (password !== confirmPassword) {
            setErrorMessage("两次输入的密码不一致");
            setIsLoading(false);
            return;
        }

        try {
            // 调用注册 API
            const response = await fetch("/api/auth/register", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ name, email, password }),
            });

            const data = await response.json();

            if (!response.ok) {
                setErrorMessage(data.error || "注册失败");
                setIsLoading(false);
                return;
            }

            // 注册成功，自动登录
            const result = await signIn("credentials", {
                email,
                password,
                redirect: false,
            });

            if (result?.error) {
                // 注册成功但登录失败，跳转到登录页
                router.push("/login");
            } else {
                router.push("/");
                router.refresh();
            }
        } catch {
            setErrorMessage("注册失败，请稍后重试");
        } finally {
            setIsLoading(false);
        }
    };

    return (
        <div className="min-h-screen flex items-center justify-center p-4 bg-muted/30">
            <div className="w-full max-w-md flex flex-col items-center gap-8">
                {/* Logo/Brand */}
                <div className="text-center space-y-2">
                    <h1 className="text-3xl font-bold tracking-tighter">好剧工坊</h1>
                    <p className="text-muted-foreground">让好故事动起来</p>
                </div>

                {/* Register Card */}
                <Card className="w-full shadow-lg border-border/50">
                    <CardHeader className="space-y-1 text-center">
                        <CardTitle className="text-2xl font-bold">创建账号</CardTitle>
                        <CardDescription>
                            填写以下信息完成注册
                        </CardDescription>
                    </CardHeader>
                    <CardContent>
                        <form onSubmit={handleSubmit} className="space-y-4">
                            <div className="space-y-2">
                                <Label htmlFor="name">昵称</Label>
                                <Input
                                    id="name"
                                    type="text"
                                    value={name}
                                    onChange={(e) => setName(e.target.value)}
                                    placeholder="选填"
                                />
                            </div>
                            <div className="space-y-2">
                                <Label htmlFor="email">
                                    邮箱 <span className="text-destructive">*</span>
                                </Label>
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
                                <Label htmlFor="password">
                                    密码 <span className="text-destructive">*</span>
                                </Label>
                                <Input
                                    id="password"
                                    type="password"
                                    value={password}
                                    onChange={(e) => setPassword(e.target.value)}
                                    required
                                    minLength={6}
                                    placeholder="至少6位"
                                />
                            </div>
                            <div className="space-y-2">
                                <Label htmlFor="confirmPassword">
                                    确认密码 <span className="text-destructive">*</span>
                                </Label>
                                <Input
                                    id="confirmPassword"
                                    type="password"
                                    value={confirmPassword}
                                    onChange={(e) => setConfirmPassword(e.target.value)}
                                    required
                                    placeholder="再次输入密码"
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
                                        注册中...
                                    </>
                                ) : (
                                    "注册"
                                )}
                            </Button>
                        </form>
                    </CardContent>
                    <CardFooter className="flex flex-col gap-2 text-center text-sm">
                        <div className="text-muted-foreground">
                            已有账号？{" "}
                            <Link
                                href="/login"
                                className="text-primary hover:underline underline-offset-4"
                            >
                                立即登录
                            </Link>
                        </div>
                    </CardFooter>
                </Card>

                {/* Footer */}
                <p className="text-muted-foreground text-sm">
                    © 2026 好剧工坊. All rights reserved.
                </p>
            </div>
        </div>
    );
}
