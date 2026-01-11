"use client";

import { Textarea } from "@/components/ui";
import { Button } from "@/components/ui/Button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/Card";
import { Input } from "@/components/ui/Input";
import { Loader2, Sparkles, Trash2, UserCircle, ArrowRight } from "lucide-react";
import type { AnalyzedCharacter } from "@/lib/ai/story/types";
import { cn } from "@/lib/utils";

interface CharacterStepProps {
    storyText: string;
    onStoryTextChange: (text: string) => void;
    characters: AnalyzedCharacter[];
    onCharactersChange: (characters: AnalyzedCharacter[]) => void;
    isAnalyzing: boolean;
    onAnalyze: () => void;
    onNext: () => void;
}

export function CharacterStep({
    storyText,
    onStoryTextChange,
    characters,
    onCharactersChange,
    isAnalyzing,
    onAnalyze,
    onNext,
}: CharacterStepProps) {
    const updateCharacter = (index: number, field: keyof AnalyzedCharacter, value: string) => {
        const updated = [...characters];
        updated[index] = { ...updated[index], [field]: value };
        onCharactersChange(updated);
    };

    const removeCharacter = (index: number) => {
        onCharactersChange(characters.filter((_, i) => i !== index));
    };

    const canProceed = characters.length > 0;

    return (
        <div className="space-y-6">
            {/* Story Input Section */}
            <Card>
                <CardHeader className="pb-3">
                    <CardTitle className="text-base">1. 粘贴故事内容</CardTitle>
                </CardHeader>
                <CardContent>
                    <Textarea
                        value={storyText}
                        onChange={(e) => onStoryTextChange(e.target.value)}
                        placeholder="在此粘贴你的小说、剧本或故事大纲..."
                        className="min-h-[200px] resize-y"
                        disabled={isAnalyzing}
                    />
                    <div className="mt-4 flex justify-end">
                        <Button
                            onClick={onAnalyze}
                            disabled={!storyText.trim() || isAnalyzing}
                        >
                            {isAnalyzing ? (
                                <>
                                    <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                                    分析中...
                                </>
                            ) : (
                                <>
                                    <Sparkles className="w-4 h-4 mr-2" />
                                    分析角色
                                </>
                            )}
                        </Button>
                    </div>
                </CardContent>
            </Card>

            {/* Character Results */}
            {characters.length > 0 && (
                <Card>
                    <CardHeader className="pb-3">
                        <CardTitle className="text-base flex items-center justify-between">
                            <span>2. 确认角色列表</span>
                            <span className="text-sm font-normal text-muted-foreground">
                                {characters.length} 个角色
                            </span>
                        </CardTitle>
                    </CardHeader>
                    <CardContent>
                        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                            {characters.map((char, index) => (
                                <div
                                    key={index}
                                    className="relative p-4 rounded-lg border bg-card hover:border-primary/50 transition-colors group"
                                >
                                    <button
                                        onClick={() => removeCharacter(index)}
                                        className="absolute top-2 right-2 p-1 rounded opacity-0 group-hover:opacity-100 hover:bg-destructive/10 text-destructive transition-opacity"
                                        title="删除角色"
                                    >
                                        <Trash2 className="w-3.5 h-3.5" />
                                    </button>
                                    <div className="flex items-start gap-3">
                                        <div className="w-10 h-10 rounded-full bg-primary/10 flex items-center justify-center flex-shrink-0">
                                            <UserCircle className="w-6 h-6 text-primary" />
                                        </div>
                                        <div className="flex-1 min-w-0 space-y-2">
                                            <Input
                                                value={char.name}
                                                onChange={(e) => updateCharacter(index, "name", e.target.value)}
                                                className="font-medium h-8 text-sm"
                                                placeholder="角色名"
                                            />
                                            <Input
                                                value={char.description}
                                                onChange={(e) => updateCharacter(index, "description", e.target.value)}
                                                className="h-8 text-xs text-muted-foreground"
                                                placeholder="简介"
                                            />
                                        </div>
                                    </div>
                                </div>
                            ))}
                        </div>

                        <div className="mt-6 flex justify-end">
                            <Button onClick={onNext} disabled={!canProceed}>
                                确认角色
                                <ArrowRight className="w-4 h-4 ml-2" />
                            </Button>
                        </div>
                    </CardContent>
                </Card>
            )}
        </div>
    );
}
