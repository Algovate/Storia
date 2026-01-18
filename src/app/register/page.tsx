"use client";

import Link from "next/link";
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from "@/components/ui/Card";
import { Button } from "@/components/ui/Button";
import { AlertCircle } from "lucide-react";

/**
 * 注册页面
 * 
 * 注意：注册功能已禁用
 */
export default function RegisterPage() {
    return (
        <div className="min-h-screen flex items-center justify-center p-4 bg-muted/30">
            <div className="w-full max-w-md flex flex-col items-center gap-8">
                {/* Logo/Brand */}
                <div className="text-center space-y-2">
                    <h1 className="text-3xl font-bold tracking-tighter">好剧工坊</h1>
                    <p className="text-muted-foreground">让好故事动起来</p>
                </div>

                {/* Register Disabled Card */}
                <Card className="w-full shadow-lg border-border/50">
                    <CardHeader className="space-y-1 text-center">
                        <div className="flex justify-center mb-2">
                            <AlertCircle className="h-12 w-12 text-muted-foreground" />
                        </div>
                        <CardTitle className="text-2xl font-bold">注册已禁用</CardTitle>
                        <CardDescription>
                            用户注册功能当前不可用
                        </CardDescription>
                    </CardHeader>
                    <CardContent className="text-center space-y-4">
                        <p className="text-sm text-muted-foreground">
                            如需创建账号，请联系管理员。
                        </p>
                    </CardContent>
                    <CardFooter className="flex flex-col gap-2">
                        <Button asChild className="w-full">
                            <Link href="/login">
                                返回登录
                            </Link>
                        </Button>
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
