import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from "@/components/ui/accordion";
import { Card } from "@/components/ui/Card";

interface DebugAccordionProps {
    debugData: { request: unknown; response: unknown } | null;
}

export function DebugAccordion({ debugData }: DebugAccordionProps) {
    if (!debugData) return null;

    return (
        <Card className="shadow-sm">
            <Accordion type="single" collapsible className="w-full">
                <AccordionItem value="debug" className="border-0">
                    <AccordionTrigger className="px-6 py-3 hover:no-underline">
                        <div className="flex items-center gap-2 text-sm font-medium">
                            <span className="font-mono text-xs bg-muted px-2 py-0.5 rounded">DEBUG</span>
                            Request / Response
                        </div>
                    </AccordionTrigger>
                    <AccordionContent className="px-6 pb-4">
                        <div className="space-y-4">
                            <div>
                                <h4 className="text-xs font-medium text-muted-foreground mb-2">REQUEST</h4>
                                <pre className="bg-muted/50 p-3 rounded-md text-xs overflow-x-auto border font-mono">
                                    {JSON.stringify(debugData.request, null, 2)}
                                </pre>
                            </div>
                            <div>
                                <h4 className="text-xs font-medium text-muted-foreground mb-2">RESPONSE</h4>
                                <pre className="bg-muted/50 p-3 rounded-md text-xs overflow-x-auto max-h-80 border font-mono">
                                    {JSON.stringify(debugData.response, null, 2)}
                                </pre>
                            </div>
                        </div>
                    </AccordionContent>
                </AccordionItem>
            </Accordion>
        </Card>
    );
}
