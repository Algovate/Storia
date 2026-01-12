import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/Card";

interface DebugPanelProps {
    debugData: { request: unknown; response: unknown } | null;
}

export function DebugPanel({ debugData }: DebugPanelProps) {
    if (!debugData) {
        return (
            <Card className="shadow-sm h-full flex items-center justify-center">
                <CardContent className="text-center py-8">
                    <p className="text-xs text-muted-foreground">No debug data</p>
                </CardContent>
            </Card>
        );
    }

    return (
        <Card className="shadow-sm h-full flex flex-col">
            <CardHeader className="pb-2 px-3 py-2 border-b">
                <CardTitle className="text-xs font-medium flex items-center gap-2">
                    <span className="font-mono text-[10px] bg-muted px-1.5 py-0.5 rounded">DEBUG</span>
                    Request / Response
                </CardTitle>
            </CardHeader>
            <CardContent className="flex-1 overflow-y-auto p-3 space-y-2">
                <div>
                    <h4 className="text-[10px] font-medium text-muted-foreground mb-1">REQUEST</h4>
                    <pre className="bg-muted/50 p-2 rounded text-[10px] overflow-x-auto border font-mono leading-tight">
                        {JSON.stringify(debugData.request, null, 2)}
                    </pre>
                </div>
                <div>
                    <h4 className="text-[10px] font-medium text-muted-foreground mb-1">RESPONSE</h4>
                    <pre className="bg-muted/50 p-2 rounded text-[10px] overflow-x-auto border font-mono leading-tight">
                        {JSON.stringify(debugData.response, null, 2)}
                    </pre>
                </div>
            </CardContent>
        </Card>
    );
}
