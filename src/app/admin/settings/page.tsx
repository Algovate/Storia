"use client";

import { useState } from "react";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/Card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/Tabs";
import { Badge } from "@/components/ui/Badge";
import { Separator } from "@/components/ui/separator";
import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from "@/components/ui/accordion";
import { ScrollArea } from "@/components/ui/scroll-area";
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
} from "lucide-react";
import { formatCommitDate } from "@/lib/utils/gitInfo";
import { useAdminConfig } from "@/hooks/useAdminConfig";
import { LoadingSpinner } from "@/components/ui/LoadingSpinner";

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
                        Read-only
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
    const { data, isLoading, error } = useAdminConfig();

    if (isLoading) {
        return (
            <div className="flex items-center justify-center h-full">
                <LoadingSpinner size="lg" text="Loading configuration..." />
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
                                Failed to load configuration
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
    const isGitInfoAvailable = gitInfo.commitHash !== "unknown";

    return (
        <div className="flex flex-col h-full space-y-6">
            {/* Header */}
            <div className="flex items-center justify-between">
                <div>
                    <h1 className="text-3xl font-bold tracking-tight flex items-center gap-3">
                        <div className="p-2 rounded-xl bg-primary/10">
                            <Settings2 className="h-6 w-6 text-primary" />
                        </div>
                        System Settings
                    </h1>
                    <p className="text-muted-foreground text-sm mt-2 ml-1">
                        查看和管理系统配置信息
                    </p>
                </div>
                <Badge variant="success" className="flex items-center gap-2 px-3 py-1.5">
                    <CheckCircle2 className="h-3.5 w-3.5" />
                    Configuration Active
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
                        App Config
                    </TabsTrigger>
                    <TabsTrigger
                        value="ai"
                        className="data-[state=active]:bg-background data-[state=active]:shadow-sm px-4"
                    >
                        <Server className="h-4 w-4 mr-2" />
                        AI Models
                    </TabsTrigger>
                    <TabsTrigger
                        value="providers"
                        className="data-[state=active]:bg-background data-[state=active]:shadow-sm px-4"
                    >
                        <Cloud className="h-4 w-4 mr-2" />
                        Providers
                    </TabsTrigger>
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
                                        <CardTitle>Version Information</CardTitle>
                                        <CardDescription className="text-xs mt-0.5">
                                            Git revision information for code version tracking
                                        </CardDescription>
                                    </div>
                                </div>
                                {isGitInfoAvailable ? (
                                    <Badge variant="success">Active</Badge>
                                ) : (
                                    <Badge variant="warning">Unknown</Badge>
                                )}
                            </div>
                        </CardHeader>
                        <CardContent>
                            <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                                <InfoItem
                                    icon={Hash}
                                    label="Commit Hash"
                                    value={gitInfo.commitHash}
                                    copyable
                                />
                                <InfoItem
                                    icon={GitBranch}
                                    label="Branch"
                                    value={gitInfo.branch}
                                    copyable
                                />
                                <InfoItem
                                    icon={Calendar}
                                    label="Commit Date"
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
                                    <CardTitle className="text-base">Configuration Status</CardTitle>
                                </div>
                            </CardHeader>
                            <CardContent>
                                <div className="space-y-2">
                                    <div className="flex items-center justify-between p-2 rounded bg-muted/30">
                                        <span className="text-sm text-muted-foreground">App Config</span>
                                        <Badge variant="success" className="text-xs">
                                            Loaded
                                        </Badge>
                                    </div>
                                    <div className="flex items-center justify-between p-2 rounded bg-muted/30">
                                        <span className="text-sm text-muted-foreground">AI Config</span>
                                        <Badge variant="success" className="text-xs">
                                            Loaded
                                        </Badge>
                                    </div>
                                    <div className="flex items-center justify-between p-2 rounded bg-muted/30">
                                        <span className="text-sm text-muted-foreground">Providers</span>
                                        <Badge variant="success" className="text-xs">
                                            Loaded
                                        </Badge>
                                    </div>
                                </div>
                            </CardContent>
                        </Card>

                        <Card className="shadow-sm">
                            <CardHeader className="pb-3">
                                <div className="flex items-center gap-2">
                                    <Info className="h-4 w-4 text-muted-foreground" />
                                    <CardTitle className="text-base">Quick Info</CardTitle>
                                </div>
                            </CardHeader>
                            <CardContent>
                                <div className="space-y-2 text-sm">
                                    <div className="flex justify-between">
                                        <span className="text-muted-foreground">Environment</span>
                                        <span className="font-medium">
                                            {process.env.NODE_ENV || "development"}
                                        </span>
                                    </div>
                                    <Separator />
                                    <div className="flex justify-between">
                                        <span className="text-muted-foreground">Package Version</span>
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
                    <ConfigSection title="Application Configuration" data={appConfig} icon={Code} />
                </TabsContent>

                {/* AI Config Tab */}
                <TabsContent value="ai" className="mt-6 space-y-4">
                    <ConfigSection title="AI Configuration" data={aiConfig} icon={Server} />
                </TabsContent>

                {/* Providers Tab */}
                <TabsContent value="providers" className="mt-6 space-y-4">
                    <ConfigSection title="Providers Configuration" data={providersConfig} icon={Cloud} />
                </TabsContent>
            </Tabs>
        </div>
    );
}
