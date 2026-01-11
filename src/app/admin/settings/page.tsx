import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/Card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/Tabs";
import { Settings2, Server, Info } from "lucide-react";
import { getAIConfig, getProvidersConfig, getAppConfig } from "@/lib/config/server";

export default function AdminSettingsPage() {
    const aiConfig = getAIConfig();
    const providersConfig = getProvidersConfig();
    const appConfig = getAppConfig();

    return (
        <div className="flex flex-col h-full space-y-4">
            <div className="flex items-center justify-between">
                <div>
                    <h1 className="text-2xl font-bold tracking-tight flex items-center gap-2">
                        <Settings2 className="h-6 w-6 text-primary" />
                        System Settings
                    </h1>
                    <p className="text-muted-foreground text-sm mt-1">
                        Current system configuration (Read-only).
                    </p>
                </div>
                <div className="flex items-center bg-muted/50 px-3 py-1 rounded-full text-xs text-muted-foreground border">
                    <Server className="h-3.5 w-3.5 mr-2 text-green-500" />
                    Configuration Active
                </div>
            </div>

            <Tabs defaultValue="app" className="w-full">
                <TabsList className="w-full justify-start h-9 p-0 bg-transparent border-b rounded-none mb-4">
                    <TabsTrigger
                        value="app"
                        className="data-[state=active]:bg-transparent data-[state=active]:shadow-none data-[state=active]:border-b-2 data-[state=active]:border-primary rounded-none h-9 px-4"
                    >
                        App Config
                    </TabsTrigger>
                    <TabsTrigger
                        value="ai"
                        className="data-[state=active]:bg-transparent data-[state=active]:shadow-none data-[state=active]:border-b-2 data-[state=active]:border-primary rounded-none h-9 px-4"
                    >
                        AI Models
                    </TabsTrigger>
                    <TabsTrigger
                        value="providers"
                        className="data-[state=active]:bg-transparent data-[state=active]:shadow-none data-[state=active]:border-b-2 data-[state=active]:border-primary rounded-none h-9 px-4"
                    >
                        Providers
                    </TabsTrigger>
                </TabsList>

                <TabsContent value="app" className="mt-0">
                    <Card className="shadow-sm">
                        <CardHeader>
                            <div className="flex items-center gap-2">
                                <Info className="h-5 w-5 text-muted-foreground" />
                                <CardTitle>Application Configuration</CardTitle>
                            </div>
                            <CardDescription>General application settings and environment</CardDescription>
                        </CardHeader>
                        <CardContent>
                            <pre className="bg-slate-950 text-slate-50 p-4 rounded-lg overflow-auto text-xs font-mono max-h-[600px] border shadow-inner">
                                {JSON.stringify(appConfig, null, 2)}
                            </pre>
                        </CardContent>
                    </Card>
                </TabsContent>

                <TabsContent value="ai" className="mt-0">
                    <Card className="shadow-sm">
                        <CardHeader>
                            <div className="flex items-center gap-2">
                                <Server className="h-5 w-5 text-muted-foreground" />
                                <CardTitle>AI Configuration</CardTitle>
                            </div>
                            <CardDescription>Model selections and prompt templates</CardDescription>
                        </CardHeader>
                        <CardContent>
                            <pre className="bg-slate-950 text-slate-50 p-4 rounded-lg overflow-auto text-xs font-mono max-h-[600px] border shadow-inner">
                                {JSON.stringify(aiConfig, null, 2)}
                            </pre>
                        </CardContent>
                    </Card>
                </TabsContent>

                <TabsContent value="providers" className="mt-0">
                    <Card className="shadow-sm">
                        <CardHeader>
                            <div className="flex items-center gap-2">
                                <Server className="h-5 w-5 text-muted-foreground" />
                                <CardTitle>Providers Configuration</CardTitle>
                            </div>
                            <CardDescription>External service connections and API settings</CardDescription>
                        </CardHeader>
                        <CardContent>
                            <pre className="bg-slate-950 text-slate-50 p-4 rounded-lg overflow-auto text-xs font-mono max-h-[600px] border shadow-inner">
                                {JSON.stringify(providersConfig, null, 2)}
                            </pre>
                        </CardContent>
                    </Card>
                </TabsContent>
            </Tabs>
        </div>
    );
}
