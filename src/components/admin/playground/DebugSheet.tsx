"use client";

import { Code } from "lucide-react";
import { Sheet, SheetContent, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/Tabs";

interface DebugSheetProps {
    open: boolean;
    onOpenChange: (open: boolean) => void;
    request?: Record<string, unknown> | null;
    response?: Record<string, unknown> | null;
}

export function DebugSheet({ open, onOpenChange, request, response }: DebugSheetProps) {
    return (
        <Sheet open={open} onOpenChange={onOpenChange}>
            <SheetContent side="right" className="w-full sm:max-w-2xl overflow-y-auto">
                <SheetHeader>
                    <SheetTitle className="flex items-center gap-2">
                        <Code className="h-4 w-4" />
                        AI 提供商调试
                    </SheetTitle>
                </SheetHeader>
                <div className="mt-6">
                    <Tabs defaultValue="request" className="w-full">
                        <TabsList className="grid w-full grid-cols-2">
                            <TabsTrigger value="request">Request</TabsTrigger>
                            <TabsTrigger value="response">Response</TabsTrigger>
                        </TabsList>
                        <TabsContent value="request" className="mt-4">
                            {request ? (
                                <pre className="p-4 rounded-md bg-muted/50 border border-border overflow-auto max-h-[calc(100vh-200px)] text-xs font-mono">
                                    {JSON.stringify(request, null, 2)}
                                </pre>
                            ) : (
                                <div className="p-4 text-sm text-muted-foreground text-center">
                                    暂无请求数据
                                </div>
                            )}
                        </TabsContent>
                        <TabsContent value="response" className="mt-4">
                            {response ? (
                                <pre className="p-4 rounded-md bg-muted/50 border border-border overflow-auto max-h-[calc(100vh-200px)] text-xs font-mono">
                                    {JSON.stringify(response, null, 2)}
                                </pre>
                            ) : (
                                <div className="p-4 text-sm text-muted-foreground text-center">
                                    暂无响应数据
                                </div>
                            )}
                        </TabsContent>
                    </Tabs>
                </div>
            </SheetContent>
        </Sheet>
    );
}
