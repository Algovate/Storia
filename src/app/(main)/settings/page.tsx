"use client";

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

    return (
        <div className="space-y-6 max-w-4xl mx-auto pb-10">
            <div>
                <h2 className="text-3xl font-bold tracking-tight">Settings</h2>
                <p className="text-muted-foreground">
                    Manage your application preferences and appearance.
                </p>
            </div>

            <div className="grid gap-6">
                {/* Appearance Settings */}
                <Card>
                    <CardHeader>
                        <CardTitle>Appearance</CardTitle>
                        <CardDescription>
                            Customize how the application looks on your device.
                        </CardDescription>
                    </CardHeader>
                    <CardContent className="space-y-4">
                        <div className="space-y-2">
                            <Label>Theme</Label>
                            <div className="grid grid-cols-3 gap-4 max-w-md">
                                <Button
                                    variant={theme === "light" ? "default" : "outline"}
                                    className="flex flex-col items-center justify-center h-24 gap-2"
                                    onClick={() => setTheme("light")}
                                >
                                    <Sun className="h-6 w-6" />
                                    <span>Light</span>
                                </Button>
                                <Button
                                    variant={theme === "dark" ? "default" : "outline"}
                                    className="flex flex-col items-center justify-center h-24 gap-2"
                                    onClick={() => setTheme("dark")}
                                >
                                    <Moon className="h-6 w-6" />
                                    <span>Dark</span>
                                </Button>
                                <Button
                                    variant={theme === "system" ? "default" : "outline"}
                                    className="flex flex-col items-center justify-center h-24 gap-2"
                                    onClick={() => setTheme("system")}
                                >
                                    <Laptop className="h-6 w-6" />
                                    <span>System</span>
                                </Button>
                            </div>
                            <p className="text-xs text-muted-foreground pt-2">
                                Select your preferred theme. System will match your device settings.
                            </p>
                        </div>
                    </CardContent>
                </Card>

                {/* Language Settings (Future) */}
                <Card className="opacity-60">
                    <CardHeader>
                        <CardTitle>Language</CardTitle>
                        <CardDescription>
                            Select your preferred language for the interface.
                        </CardDescription>
                    </CardHeader>
                    <CardContent>
                        <div className="flex items-center justify-between p-4 border rounded-lg bg-muted/50">
                            <div className="space-y-0.5">
                                <Label className="text-base">System Language</Label>
                                <p className="text-sm text-muted-foreground">
                                    Currently supported: English, Chinese (Simplified)
                                </p>
                            </div>
                            <Button variant="outline" disabled>
                                Detect: English
                            </Button>
                        </div>
                    </CardContent>
                </Card>
            </div>
        </div>
    );
}
