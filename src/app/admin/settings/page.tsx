"use client";

import { useState } from "react";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/Tabs";
import { Badge } from "@/components/ui/Badge";
import { Separator } from "@/components/ui/separator";
import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from "@/components/ui/accordion";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Switch } from "@/components/ui/switch";
import {
    Settings2,
    Server,
    Info,
    GitBranch,
    Hash,
    Calendar,
    CheckCircle2,
    Code,
    Database,
    Cloud,
    Copy,
    Volume2,
    Power,
} from "lucide-react";
import { formatCommitDate } from "@/lib/utils/gitInfo";
import { useAdminConfig } from "@/hooks/useAdminConfig";
import { useAudioSettings } from "@/hooks/useAudioSettings";
import { LoadingSpinner } from "@/components/ui/LoadingSpinner";
import { useRequireAdmin } from "@/hooks/useRequireAdmin";

interface InfoItemProps {
    icon: React.ComponentType<{ className?: string }>;
    label: string;
    value: string;
    copyable?: boolean;
}

function InfoItem({ icon: Icon, label, value, copyable = false }: InfoItemProps) {
    const [copied, setCopied] = useState(false);

    const handleCopy = () => {
        navigator.clipboard.writeText(value);
        setCopied(true);
        setTimeout(() => setCopied(false), 2000);
    };

    return (
        <div className="flex items-start gap-3 p-3 rounded-lg bg-muted/30 hover:bg-muted/50 transition-colors">
            <div className="mt-0.5 p-2 rounded-md bg-background border">
                <Icon className="h-4 w-4 text-muted-foreground" />
            </div>
            <div className="flex-1 min-w-0">
                <div className="text-xs font-medium text-muted-foreground mb-1">{label}</div>
                <div className="flex items-center gap-2">
                    <div className="text-sm font-medium truncate">{value}</div>
                    {copyable && (
                        <button
                            onClick={handleCopy}
                            className="p-1 rounded hover:bg-muted transition-colors"
                            title="复制"
                        >
                            {copied ? (
                                <CheckCircle2 className="h-3.5 w-3.5 text-green-500" />
                            ) : (
                                <Copy className="h-3.5 w-3.5 text-muted-foreground" />
                            )}
                        </button>
                    )}
                </div>
            </div>
        </div>
    );
}

interface ConfigSectionProps {
    title: string;
    data: Record<string, unknown> | unknown;
    icon: React.ComponentType<{ className?: string }>;
}

function ConfigSection({ title, data, icon: Icon }: ConfigSectionProps) {
    const configData = data as Record<string, unknown>;

    return (
        <Card className="shadow-sm">
            <CardHeader>
                <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2">
                        <div className="p-2 rounded-lg bg-primary/10">
                            <Icon className="h-5 w-5 text-primary" />
                        </div>
                        <div>
                            <CardTitle className="text-base">{title}</CardTitle>
                            <CardDescription className="text-xs mt-0.5">
                                {Object.keys(configData).length} 个配置项
                            </CardDescription>
                        </div>
                    </div>
                        <Badge variant="outline" className="text-xs">
                            只读
                        </Badge>

                </div>
            </CardHeader>
            <CardContent>
                <Accordion type="single" collapsible className="w-full">
                    <AccordionItem value="config" className="border-none">
                        <AccordionTrigger className="py-2 text-sm font-medium hover:no-underline">
                            查看完整配置
                        </AccordionTrigger>
                        <AccordionContent>
                            <ScrollArea className="h-[400px] w-full rounded-md border bg-slate-950/50 p-4">
                                <pre className="text-xs font-mono text-slate-50">
                                    {JSON.stringify(configData, null, 2)}
                                </pre>
                            </ScrollArea>
                        </AccordionContent>
                    </AccordionItem>
                </Accordion>
            </CardContent>
        </Card>
    );
}

export default function AdminSettingsPage() {
    const { isLoading: isVerifying } = useRequireAdmin();
    const { data, isLoading, error } = useAdminConfig();

    if (isLoading || isVerifying) {
        return (
            <div className="flex items-center justify-center h-full">
                <LoadingSpinner size="lg" text="正在加载配置..." />
            </div>
        );
    }

    if (error || !data) {
        return (
            <div className="flex items-center justify-center h-full">
                <Card className="border-destructive/50 bg-destructive/5 max-w-md">
                    <CardContent className="pt-6">
                        <div className="flex items-start gap-3">
                            <div className="text-destructive font-semibold">
                                加载配置失败
                            </div>
                        </div>
                        {error && (
                            <p className="text-sm text-destructive/90 mt-2">{error}</p>
                        )}
                    </CardContent>
                </Card>
            </div>
        );
    }

    const { aiConfig, providersConfig, appConfig, gitInfo } = data;
    const isGitInfoAvailable = gitInfo.commitHash !== "unknown" && gitInfo.commitHash !== "未知";

    return (
        <div className="flex flex-col h-full space-y-6">
            {/* Header */}
            <div className="flex items-center justify-between">
                <div>
                    <h1 className="text-3xl font-bold tracking-tight flex items-center gap-3">
                        <div className="p-2 rounded-xl bg-primary/10">
                            <Settings2 className="h-6 w-6 text-primary" />
                        </div>
                        系统设置
                    </h1>
                    <p className="text-muted-foreground text-sm mt-2 ml-1">
                        查看和管理系统配置信息
                    </p>
                </div>
                <Badge variant="success" className="flex items-center gap-2 px-3 py-1.5">
                    <CheckCircle2 className="h-3.5 w-3.5" />
                    配置已生效
                </Badge>
            </div>

            <Tabs defaultValue="overview" className="w-full">
                <TabsList className="w-full justify-start h-10 p-1 bg-muted/50 rounded-lg">
                    <TabsTrigger
                        value="overview"
                        className="data-[state=active]:bg-background data-[state=active]:shadow-sm px-4"
                    >
                        <Info className="h-4 w-4 mr-2" />
                        概览
                    </TabsTrigger>
                    <TabsTrigger
                        value="app"
                        className="data-[state=active]:bg-background data-[state=active]:shadow-sm px-4"
                    >
                        <Code className="h-4 w-4 mr-2" />
                        应用配置
                    </TabsTrigger>
                    <TabsTrigger
                        value="ai"
                        className="data-[state=active]:bg-background data-[state=active]:shadow-sm px-4"
                    >
                        <Server className="h-4 w-4 mr-2" />
                        AI 模型                    </TabsTrigger>
                    <TabsTrigger
                        value="providers"
                        className="data-[state=active]:bg-background data-[state=active]:shadow-sm px-4"
                    >
                        <Cloud className="h-4 w-4 mr-2" />
                        服务商                    </TabsTrigger>
                    <TabsTrigger
                        value="features"
                        className="data-[state=active]:bg-background data-[state=active]:shadow-sm px-4"
                    >
                        <Power className="h-4 w-4 mr-2" />
                        功能开关                    </TabsTrigger>
                </TabsList>

                {/* Overview Tab */}
                <TabsContent value="overview" className="mt-6 space-y-6">
                    {/* Version Information */}
                    <Card className="shadow-sm border-2">
                        <CardHeader>
                            <div className="flex items-center justify-between">
                                <div className="flex items-center gap-3">
                                    <div className="p-2.5 rounded-xl bg-gradient-to-br from-primary/20 to-primary/10 border border-primary/20">
                                        <GitBranch className="h-5 w-5 text-primary" />
                                    </div>
                                    <div>
                        <CardTitle>版本信息</CardTitle>
                        <CardDescription className="text-xs mt-0.5">
                            用于代码版本追踪的 Git 版本信息
                        </CardDescription>

                                    </div>
                                </div>
                                {isGitInfoAvailable ? (
                                    <Badge variant="success">已启用</Badge>
                                ) : (
                                    <Badge variant="warning">未知</Badge>
                                )}
                            </div>
                        </CardHeader>
                        <CardContent>
                            <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                                <InfoItem
                                    icon={Hash}
                                    label="提交哈希"
                                    value={gitInfo.commitHash}
                                    copyable
                                />
                                <InfoItem
                                    icon={GitBranch}
                                    label="分支"
                                    value={gitInfo.branch}
                                    copyable
                                />
                                <InfoItem
                                    icon={Calendar}
                                    label="提交时间"
                                    value={formatCommitDate(gitInfo.commitDate)}
                                />
                            </div>
                        </CardContent>
                    </Card>

                    {/* System Status */}
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                        <Card className="shadow-sm">
                            <CardHeader className="pb-3">
                                <div className="flex items-center gap-2">
                                    <Database className="h-4 w-4 text-muted-foreground" />
                                    <CardTitle className="text-base">配置状态</CardTitle>
                                </div>
                            </CardHeader>
                            <CardContent>
                                <div className="space-y-2">
                                    <div className="flex items-center justify-between p-2 rounded bg-muted/30">
                                        <span className="text-sm text-muted-foreground">应用配置</span>
                                        <Badge variant="success" className="text-xs">
                                            已加载
                                        </Badge>
                                    </div>
                                    <div className="flex items-center justify-between p-2 rounded bg-muted/30">
                                        <span className="text-sm text-muted-foreground">AI 配置</span>
                                        <Badge variant="success" className="text-xs">
                                            已加载
                                        </Badge>
                                    </div>
                                    <div className="flex items-center justify-between p-2 rounded bg-muted/30">
                                        <span className="text-sm text-muted-foreground">服务商配置</span>
                                        <Badge variant="success" className="text-xs">
                                            已加载
                                        </Badge>
                                    </div>
                                </div>
                            </CardContent>
                        </Card>

                        <Card className="shadow-sm">
                            <CardHeader className="pb-3">
                                <div className="flex items-center gap-2">
                                    <Info className="h-4 w-4 text-muted-foreground" />
                                    <CardTitle className="text-base">快速信息</CardTitle>
                                </div>
                            </CardHeader>
                            <CardContent>
                                <div className="space-y-2 text-sm">
                                    <div className="flex justify-between">
                                        <span className="text-muted-foreground">环境</span>
                                        <span className="font-medium">
                                            {process.env.NODE_ENV || "development"}
                                        </span>
                                    </div>
                                    <Separator />
                                    <div className="flex justify-between">
                                        <span className="text-muted-foreground">版本号</span>
                                        <span className="font-medium">
                                            {process.env.npm_package_version || "0.1.0"}
                                        </span>
                                    </div>
                                </div>
                            </CardContent>
                        </Card>
                    </div>
                </TabsContent>

                {/* App Config Tab */}
                <TabsContent value="app" className="mt-6 space-y-4">
                    <ConfigSection title="应用配置" data={appConfig} icon={Code} />
                </TabsContent>

                {/* AI Config Tab */}
                <TabsContent value="ai" className="mt-6 space-y-4">
                    <ConfigSection title="AI 配置" data={aiConfig} icon={Server} />
                </TabsContent>

                {/* Providers Tab */}
                <TabsContent value="providers" className="mt-6 space-y-4">
                    <ConfigSection title="服务商配置" data={providersConfig} icon={Cloud} />
                </TabsContent>

                {/* Features Tab */}
                <TabsContent value="features" className="mt-6 space-y-4">
                    <FeatureToggleSection />
                </TabsContent>
            </Tabs>
        </div>
    );
}

function FeatureToggleSection() {
    const { audioEnabled, isLoading, error, source, toggleAudio } = useAudioSettings();

    if (isLoading) {
        return (
            <Card>
                <CardContent className="pt-6">
                    <LoadingSpinner size="sm" text="加载功能设置..." />
                </CardContent>
            </Card>
        );
    }

    return (
        <Card className="shadow-sm">
            <CardHeader>
                <div className="flex items-center gap-2">
                    <div className="p-2 rounded-lg bg-primary/10">
                        <Power className="h-5 w-5 text-primary" />
                    </div>
                    <div>
                        <CardTitle className="text-base">功能开关</CardTitle>
                        <CardDescription className="text-xs mt-0.5">
                            控制系统功能的启用和禁用
                        </CardDescription>
                    </div>
                </div>
            </CardHeader>
            <CardContent className="space-y-4">
                {error && (
                    <div className="p-3 rounded-lg bg-destructive/10 border border-destructive/20 text-sm text-destructive">
                        {error}
                    </div>
                )}

                {/* Audio Feature Toggle */}
                <div className="space-y-2">
                    <div className="flex items-center justify-between p-4 rounded-lg bg-muted/30 hover:bg-muted/50 transition-colors">
                        <div className="flex items-center gap-3">
                            <div className="p-2 rounded-md bg-background border">
                                <Volume2 className="h-4 w-4 text-muted-foreground" />
                            </div>
                            <div>
                                <div className="text-sm font-medium">音频功能</div>
                                <div className="text-xs text-muted-foreground mt-0.5">
                                    控制所有音频相关功能（BGM、TTS、音效生成和播放）
                                    <br />
                                    <span className="text-[10px]">
                                        文本输入和字幕功能不受影响
                                    </span>
                                </div>
                            </div>
                        </div>
                        <div className="flex items-center gap-3">
                            <Badge variant={source === "database" ? "default" : "outline"} className="text-xs">
                                {source === "database" ? "数据库" : "配置文件"}
                            </Badge>
                            <Switch
                                checked={audioEnabled}
                                onCheckedChange={toggleAudio}
                            />
                        </div>
                    </div>

                    {!audioEnabled && (
                        <div className="p-3 rounded-lg bg-muted/50 border border-border text-xs text-muted-foreground">
                            <div className="font-medium mb-1">当前状态：已禁用</div>
                            <ul className="list-disc list-inside space-y-0.5 ml-2">
                                <li>音频生成功能（TTS、BGM、音效）已禁用</li>
                                <li>音频播放功能已禁用</li>
                                <li>对话和旁白文本输入功能正常</li>
                                <li>字幕生成和显示功能正常</li>
                            </ul>
                        </div>
                    )}
                </div>
            </CardContent>
        </Card>
    );
}
