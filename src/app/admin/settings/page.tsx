import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/Card";
import { getAIConfig, getProvidersConfig, getAppConfig } from "@/lib/config/server";

export default function AdminSettingsPage() {
    const aiConfig = getAIConfig();
    const providersConfig = getProvidersConfig();
    const appConfig = getAppConfig();

    return (
        <div className="space-y-6">
            <div>
                <h1 className="text-2xl font-bold tracking-tight">System Settings</h1>
                <p className="text-muted-foreground mt-1">
                    Current system configuration (Read-only).
                </p>
            </div>

            <div className="grid gap-6">
                {/* App Config */}
                <Card>
                    <CardHeader>
                        <CardTitle>App Configuration</CardTitle>
                        <CardDescription>General application settings</CardDescription>
                    </CardHeader>
                    <CardContent>
                        <pre className="bg-muted p-4 rounded-md overflow-auto text-xs font-mono max-h-[300px]">
                            {JSON.stringify(appConfig, null, 2)}
                        </pre>
                    </CardContent>
                </Card>

                {/* AI Config */}
                <Card>
                    <CardHeader>
                        <CardTitle>AI Configuration</CardTitle>
                        <CardDescription>Model and prompt settings</CardDescription>
                    </CardHeader>
                    <CardContent>
                        <pre className="bg-muted p-4 rounded-md overflow-auto text-xs font-mono max-h-[500px]">
                            {JSON.stringify(aiConfig, null, 2)}
                        </pre>
                    </CardContent>
                </Card>

                {/* Services Config */}
                <Card>
                    <CardHeader>
                        <CardTitle>Providers Configuration</CardTitle>
                        <CardDescription>External service connections</CardDescription>
                    </CardHeader>
                    <CardContent>
                        <pre className="bg-muted p-4 rounded-md overflow-auto text-xs font-mono max-h-[300px]">
                            {JSON.stringify(providersConfig, null, 2)}
                        </pre>
                    </CardContent>
                </Card>
            </div>
        </div>
    );
}
