"use client";

import { useEffect, useState } from "react";
import { useTheme } from "next-themes";
import { Moon, Sun, Monitor, Laptop } from "lucide-react";
import {
    Card,
    CardContent,
    CardDescription,
    CardHeader,
    CardTitle,
} from "@/components/ui/card";
import { Label } from "@/components/ui/Label";
import { Button } from "@/components/ui/Button";

export default function SettingsPage() {
    const { theme, setTheme } = useTheme();
    const [mounted, setMounted] = useState(false);

    // Prevent hydration mismatch by only rendering theme-dependent content after mount
    useEffect(() => {
        setMounted(true);
    }, []);

    return (
        <div className="space-y-6 max-w-4xl mx-auto pb-10">
            <div>
                <h2 className="text-3xl font-bold tracking-tight">设置</h2>
                <p className="text-muted-foreground">
                    管理应用偏好与外观。
                </p>
            </div>

            <div className="grid gap-6">
                {/* Appearance Settings */}
                <Card>
                    <CardHeader>
                        <CardTitle>外观</CardTitle>
                        <CardDescription>
                            自定义应用在设备上的显示效果。
                        </CardDescription>
                    </CardHeader>
                    <CardContent className="space-y-4">
                        <div className="space-y-2">
                            <Label>主题</Label>
                            <div className="grid grid-cols-3 gap-4 max-w-md">
                                <Button
                                    variant={mounted && theme === "light" ? "default" : "outline"}
                                    className="flex flex-col items-center justify-center h-24 gap-2"
                                    onClick={() => setTheme("light")}
                                >
                                    <Sun className="h-6 w-6" />
                                    <span>浅色</span>
                                </Button>
                                <Button
                                    variant={mounted && theme === "dark" ? "default" : "outline"}
                                    className="flex flex-col items-center justify-center h-24 gap-2"
                                    onClick={() => setTheme("dark")}
                                >
                                    <Moon className="h-6 w-6" />
                                    <span>深色</span>
                                </Button>
                                <Button
                                    variant={mounted && theme === "system" ? "default" : "outline"}
                                    className="flex flex-col items-center justify-center h-24 gap-2"
                                    onClick={() => setTheme("system")}
                                >
                                    <Laptop className="h-6 w-6" />
                                    <span>系统</span>
                                </Button>
                            </div>
                            <p className="text-xs text-muted-foreground pt-2">
                                选择你偏好的主题。系统模式将跟随设备设置。
                            </p>
                        </div>
                    </CardContent>
                </Card>

                {/* Language Settings (Future) */}
                <Card className="opacity-60">
                    <CardHeader>
                        <CardTitle>语言</CardTitle>
                        <CardDescription>
                            选择界面显示语言。
                        </CardDescription>
                    </CardHeader>
                    <CardContent>
                        <div className="flex items-center justify-between p-4 border rounded-lg bg-muted/50">
                            <div className="space-y-0.5">
                                <Label className="text-base">系统语言</Label>
                                <p className="text-sm text-muted-foreground">
                                    目前支持：英文、简体中文
                                </p>
                            </div>
                            <Button variant="outline" disabled>
                                自动检测：英文
                            </Button>
                        </div>
                    </CardContent>
                </Card>
            </div>
        </div>
    );
}
