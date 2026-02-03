/**
 * PromptEditorPanel - Prompt editing panel with tabs
 */

import { useState } from "react";
import { Button } from "@/components/ui/Button";
import { Copy } from "lucide-react";
import { cn } from "@/lib/infra/utils";
import { TABS, LABELS, PLACEHOLDERS } from '../constants';

interface PromptEditorPanelProps {
    prompt: string;
    onPromptChange: (prompt: string) => void;
    systemPrompt?: string;
    onCopyPrompt: (text: string, label: string) => void;
}

export function PromptEditorPanel({
    prompt,
    onPromptChange,
    systemPrompt,
    onCopyPrompt
}: PromptEditorPanelProps) {
    const [activeTab, setActiveTab] = useState<string>(TABS.POSITIVE);

    return (
        <div className="flex flex-col h-full min-h-0 border rounded-lg overflow-hidden bg-background">
            <div className="px-4 py-3 border-b bg-muted/30 flex items-center gap-2">
                <span className="text-muted-foreground">{'>'}</span>
                <h3 className="text-xs font-bold text-foreground/80 uppercase tracking-wider">
                    {LABELS.PROMPT_SECTION_TITLE}
                </h3>
            </div>

            <div className="flex flex-col flex-1 min-h-0 h-full">
                {/* Tab selector if system prompt exists */}
                {systemPrompt && (
                    <div className="px-4 pt-3 pb-0 shrink-0">
                        <div className="grid w-full grid-cols-2 lg:w-fit mb-2 bg-muted p-1 rounded-md h-9 text-muted-foreground items-center">
                            <button
                                onClick={() => setActiveTab(TABS.POSITIVE)}
                                className={cn(
                                    "inline-flex items-center justify-center whitespace-nowrap rounded-sm px-3 py-1 text-xs font-medium ring-offset-background transition-all",
                                    activeTab === TABS.POSITIVE ? "bg-background text-foreground shadow-sm" : "hover:bg-background/50 hover:text-foreground"
                                )}
                            >
                                {LABELS.POSITIVE_PROMPT}
                            </button>
                            <button
                                onClick={() => setActiveTab(TABS.SYSTEM)}
                                className={cn(
                                    "inline-flex items-center justify-center whitespace-nowrap rounded-sm px-3 py-1 text-xs font-medium ring-offset-background transition-all",
                                    activeTab === TABS.SYSTEM ? "bg-background text-foreground shadow-sm" : "hover:bg-background/50 hover:text-foreground"
                                )}
                            >
                                {LABELS.SYSTEM_PROMPT}
                            </button>
                        </div>
                    </div>
                )}

                {/* Positive Prompt */}
                {activeTab === TABS.POSITIVE && (
                    <div className={cn("flex-1 min-h-0 p-3 flex flex-col h-full", systemPrompt ? "pt-0" : "mt-2")}>
                        <div className="flex-1 flex flex-col border rounded-md bg-muted/10 p-3 font-mono text-xs leading-relaxed relative focus-within:ring-1 focus-within:ring-ring transition-all h-full">
                            <div className="mb-2 flex items-center justify-between opacity-50 shrink-0">
                                <span className="text-[10px] uppercase font-bold tracking-wider">Positive Prompt</span>
                                <Button
                                    variant="ghost"
                                    size="icon"
                                    className="h-4 w-4 hover:bg-transparent hover:text-foreground"
                                    onClick={() => onCopyPrompt(prompt, LABELS.POSITIVE_PROMPT_SHORT)}
                                >
                                    <Copy className="w-3 h-3" />
                                </Button>
                            </div>
                            <textarea
                                value={prompt}
                                onChange={(e) => onPromptChange(e.target.value)}
                                className="flex-1 w-full bg-transparent border-none resize-none focus:outline-none text-foreground/90 p-0"
                                style={{ height: '100%' }}
                                placeholder={PLACEHOLDERS.POSITIVE_PROMPT}
                            />
                        </div>
                    </div>
                )}

                {/* System Prompt */}
                {activeTab === TABS.SYSTEM && systemPrompt && (
                    <div className="flex-1 min-h-0 p-3 pt-0 flex flex-col h-full">
                        <div className="flex-1 flex flex-col border rounded-md bg-muted/10 p-3 font-mono text-xs leading-relaxed h-full">
                            <div className="mb-2 flex items-center justify-between opacity-50 shrink-0">
                                <span className="text-[10px] uppercase font-bold tracking-wider">System Prompt</span>
                                <Button
                                    variant="ghost"
                                    size="icon"
                                    className="h-4 w-4 hover:bg-transparent hover:text-foreground"
                                    onClick={() => onCopyPrompt(systemPrompt, LABELS.SYSTEM_PROMPT_SHORT)}
                                >
                                    <Copy className="w-3 h-3" />
                                </Button>
                            </div>
                            <div className="flex-1 overflow-y-auto text-foreground/90 whitespace-pre-wrap leading-relaxed">
                                {systemPrompt}
                            </div>
                        </div>
                    </div>
                )}
            </div>
        </div>
    );
}
