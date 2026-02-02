"use client";

import { useState } from "react";
import { Textarea } from "@/components/ui";
import { Button } from "@/components/ui/Button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/Input";
import { Loader2, Sparkles, Trash2, UserCircle, MapPin, Package, ArrowRight } from "lucide-react";
import { cn } from "@/lib/infra/utils";
import type { AnalyzedCharacter, AnalyzedLocation, AnalyzedItem } from "@/lib/ai/story/types";

type ResourceTab = "characters" | "locations" | "items";

interface ResourceStepProps {
    storyText: string;
    onStoryTextChange: (text: string) => void;
    characters: AnalyzedCharacter[];
    onCharactersChange: (characters: AnalyzedCharacter[]) => void;
    locations: AnalyzedLocation[];
    onLocationsChange: (locations: AnalyzedLocation[]) => void;
    items: AnalyzedItem[];
    onItemsChange: (items: AnalyzedItem[]) => void;
    isAnalyzing: boolean;
    characterHints: string[];
    onCharacterHintsChange: (hints: string[]) => void;
    onAnalyze: () => void;
    onNext: () => void;
}

export function ResourceStep({
    storyText,
    onStoryTextChange,
    characters,
    onCharactersChange,
    locations,
    onLocationsChange,
    items,
    onItemsChange,
    isAnalyzing,
    characterHints,
    onCharacterHintsChange,
    onAnalyze,
    onNext,
}: ResourceStepProps) {
    const [activeTab, setActiveTab] = useState<ResourceTab>("characters");

    const hasResources = characters.length > 0 || locations.length > 0 || items.length > 0;
    const canProceed = characters.length > 0;

    // Character handlers
    const updateCharacter = (index: number, field: keyof AnalyzedCharacter, value: string) => {
        const updated = [...characters];
        updated[index] = { ...updated[index], [field]: value };
        onCharactersChange(updated);
    };

    const removeCharacter = (index: number) => {
        onCharactersChange(characters.filter((_, i) => i !== index));
    };

    // Location handlers
    const updateLocation = (index: number, field: keyof AnalyzedLocation, value: string) => {
        const updated = [...locations];
        updated[index] = { ...updated[index], [field]: value };
        onLocationsChange(updated);
    };

    const removeLocation = (index: number) => {
        onLocationsChange(locations.filter((_, i) => i !== index));
    };

    // Item handlers
    const updateItem = (index: number, field: keyof AnalyzedItem, value: string) => {
        const updated = [...items];
        updated[index] = { ...updated[index], [field]: value };
        onItemsChange(updated);
    };

    const removeItem = (index: number) => {
        onItemsChange(items.filter((_, i) => i !== index));
    };

    const tabs = [
        { id: "characters" as const, label: "角色", count: characters.length, icon: UserCircle },
        { id: "locations" as const, label: "地点", count: locations.length, icon: MapPin },
        { id: "items" as const, label: "物品", count: items.length, icon: Package },
    ];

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
                                    分析资源
                                </>
                            )}
                        </Button>
                    </div>

                    <div className="mt-6 pt-6 border-t">
                        <div className="flex items-center gap-2 mb-3">
                            <UserCircle className="w-4 h-4 text-primary" />
                            <h3 className="text-sm font-medium">角色提取提示 (可选)</h3>
                        </div>
                        <Input
                            value={characterHints.join("，")}
                            onChange={(e) => {
                                const val = e.target.value;
                                const hints = val.split(/[，,]/).map(s => s.trim()).filter(Boolean);
                                onCharacterHintsChange(hints);
                            }}
                            placeholder="输入角色名，以逗号分隔（例如：张三，李四）"
                            className="bg-muted/30 h-10"
                            disabled={isAnalyzing}
                        />
                        <p className="mt-2 text-xs text-muted-foreground">
                            提示 AI 优先或仅提取这些角色，支持部分名称匹配。
                        </p>
                    </div>
                </CardContent>
            </Card>

            {/* Resource Results */}
            {hasResources && (
                <Card>
                    <CardHeader className="pb-3">
                        <CardTitle className="text-base">2. 确认资源列表</CardTitle>
                    </CardHeader>
                    <CardContent>
                        {/* Tabs */}
                        <div className="flex gap-1 p-1 bg-muted rounded-lg mb-4">
                            {tabs.map((tab) => {
                                const Icon = tab.icon;
                                return (
                                    <button
                                        key={tab.id}
                                        onClick={() => setActiveTab(tab.id)}
                                        className={cn(
                                            "flex-1 flex items-center justify-center gap-2 px-3 py-2 rounded-md text-sm font-medium transition-colors",
                                            activeTab === tab.id
                                                ? "bg-background text-foreground shadow-sm"
                                                : "text-muted-foreground hover:text-foreground"
                                        )}
                                    >
                                        <Icon className="w-4 h-4" />
                                        {tab.label}
                                        {tab.count > 0 && (
                                            <span className={cn(
                                                "inline-flex items-center justify-center min-w-[20px] h-5 px-1.5 text-xs rounded-full",
                                                activeTab === tab.id
                                                    ? "bg-primary/10 text-primary"
                                                    : "bg-muted-foreground/20 text-muted-foreground"
                                            )}>
                                                {tab.count}
                                            </span>
                                        )}
                                    </button>
                                );
                            })}
                        </div>

                        {/* Tab Content */}
                        {activeTab === "characters" && (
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
                                {characters.length === 0 && (
                                    <p className="text-sm text-muted-foreground col-span-full text-center py-8">
                                        未识别到角色
                                    </p>
                                )}
                            </div>
                        )}

                        {activeTab === "locations" && (
                            <div className="grid gap-4 sm:grid-cols-2">
                                {locations.map((loc, index) => (
                                    <div
                                        key={index}
                                        className="relative p-4 rounded-lg border bg-card hover:border-primary/50 transition-colors group"
                                    >
                                        <button
                                            onClick={() => removeLocation(index)}
                                            className="absolute top-2 right-2 p-1 rounded opacity-0 group-hover:opacity-100 hover:bg-destructive/10 text-destructive transition-opacity"
                                            title="删除地点"
                                        >
                                            <Trash2 className="w-3.5 h-3.5" />
                                        </button>
                                        <div className="flex items-start gap-3">
                                            <div className="w-10 h-10 rounded-lg bg-emerald-500/10 flex items-center justify-center flex-shrink-0">
                                                <MapPin className="w-5 h-5 text-emerald-600" />
                                            </div>
                                            <div className="flex-1 min-w-0 space-y-2">
                                                <Input
                                                    value={loc.name}
                                                    onChange={(e) => updateLocation(index, "name", e.target.value)}
                                                    className="font-medium h-8 text-sm"
                                                    placeholder="地点名"
                                                />
                                                <Input
                                                    value={loc.setting}
                                                    onChange={(e) => updateLocation(index, "setting", e.target.value)}
                                                    className="h-8 text-xs text-muted-foreground"
                                                    placeholder="场景描述"
                                                />
                                            </div>
                                        </div>
                                    </div>
                                ))}
                                {locations.length === 0 && (
                                    <p className="text-sm text-muted-foreground col-span-full text-center py-8">
                                        未识别到地点
                                    </p>
                                )}
                            </div>
                        )}

                        {activeTab === "items" && (
                            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                                {items.map((item, index) => (
                                    <div
                                        key={index}
                                        className="relative p-4 rounded-lg border bg-card hover:border-primary/50 transition-colors group"
                                    >
                                        <button
                                            onClick={() => removeItem(index)}
                                            className="absolute top-2 right-2 p-1 rounded opacity-0 group-hover:opacity-100 hover:bg-destructive/10 text-destructive transition-opacity"
                                            title="删除物品"
                                        >
                                            <Trash2 className="w-3.5 h-3.5" />
                                        </button>
                                        <div className="flex items-start gap-3">
                                            <div className="w-10 h-10 rounded-lg bg-amber-500/10 flex items-center justify-center flex-shrink-0">
                                                <Package className="w-5 h-5 text-amber-600" />
                                            </div>
                                            <div className="flex-1 min-w-0 space-y-2">
                                                <Input
                                                    value={item.name}
                                                    onChange={(e) => updateItem(index, "name", e.target.value)}
                                                    className="font-medium h-8 text-sm"
                                                    placeholder="物品名"
                                                />
                                                <Input
                                                    value={item.description}
                                                    onChange={(e) => updateItem(index, "description", e.target.value)}
                                                    className="h-8 text-xs text-muted-foreground"
                                                    placeholder="描述"
                                                />
                                            </div>
                                        </div>
                                    </div>
                                ))}
                                {items.length === 0 && (
                                    <p className="text-sm text-muted-foreground col-span-full text-center py-8">
                                        未识别到物品
                                    </p>
                                )}
                            </div>
                        )}

                        <div className="mt-6 flex justify-end">
                            <Button onClick={onNext} disabled={!canProceed}>
                                确认资源
                                <ArrowRight className="w-4 h-4 ml-2" />
                            </Button>
                        </div>
                    </CardContent>
                </Card>
            )}
        </div>
    );
}
