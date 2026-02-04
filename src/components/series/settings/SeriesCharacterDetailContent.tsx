import { useState } from "react";
import { Badge, Button, Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui";
import { Edit, Image as ImageIcon, Sparkles, Mic } from "lucide-react";
import { cn } from "@/lib/infra/utils";
import type { SeriesCharacter, AssetUsage, SeriesCharacterForm } from "@/types/episode";
import { SeriesAssetUsageCard } from "@/components/series/SharedComponents";
import { BaseCharacterInfo } from "@/components/shared/resource/character";
import { FormCard } from "@/components/shared/resource/character/form-card/FormCard";
import { getRoleMeta } from "@/components/shared/resource/character/constants";

interface SeriesCharacterDetailContentProps {
    character: SeriesCharacter;
    usages: AssetUsage[];
    forms: SeriesCharacterForm[];
    onEdit: () => void;
}

export function SeriesCharacterDetailContent({ character, usages, forms, onEdit }: SeriesCharacterDetailContentProps) {
    const [viewingFormId, setViewingFormId] = useState<string | null>(null);
    const roleMeta = getRoleMeta(character.storyRole);

    return (
        <div className="flex-1 flex flex-col min-w-0 bg-background/50">
            {/* Compact Header */}
            <div className="h-14 flex-shrink-0 border-b border-border/50 flex items-center justify-between px-6 bg-background/80 backdrop-blur supports-[backdrop-filter]:bg-background/60">
                <div className="flex items-center gap-3">
                    <h1 className="text-xl font-bold tracking-tight">{character.name}</h1>
                    {/* Tags */}
                    {character.storyRole && (
                        <Badge variant="outline" className={cn("px-2 py-0 h-5 text-[10px]", roleMeta.color, roleMeta.bg, roleMeta.border)}>
                            {roleMeta.label}
                        </Badge>
                    )}
                </div>
                <Button onClick={onEdit} size="sm" className="h-8 shadow-sm">
                    <Edit className="h-3.5 w-3.5 mr-1.5" />
                    编辑角色
                </Button>
            </div>

            {/* Tabs Layout */}
            <div className="flex-1 overflow-hidden flex flex-col">
                <Tabs defaultValue="visuals" className="flex-1 flex flex-col">
                    <div className="flex-shrink-0 px-6 pt-1 border-b border-border/50 bg-muted/5">
                        <TabsList className="bg-transparent h-10 p-0 space-x-6 w-full justify-start text-muted-foreground">
                            <TabsTrigger
                                value="visuals"
                                className="data-[state=active]:bg-transparent data-[state=active]:shadow-none data-[state=active]:text-primary data-[state=active]:border-b-2 data-[state=active]:border-primary rounded-none px-2 h-full border-b-2 border-transparent transition-none"
                            >
                                <ImageIcon className="h-3.5 w-3.5 mr-1.5" />
                                视觉设定
                            </TabsTrigger>
                            <TabsTrigger
                                value="attributes"
                                className="data-[state=active]:bg-transparent data-[state=active]:shadow-none data-[state=active]:text-primary data-[state=active]:border-b-2 data-[state=active]:border-primary rounded-none px-2 h-full border-b-2 border-transparent transition-none"
                            >
                                <Sparkles className="h-3.5 w-3.5 mr-1.5" />
                                性格与特征
                            </TabsTrigger>
                            <TabsTrigger
                                value="usage"
                                className="data-[state=active]:bg-transparent data-[state=active]:shadow-none data-[state=active]:text-primary data-[state=active]:border-b-2 data-[state=active]:border-primary rounded-none px-2 h-full border-b-2 border-transparent transition-none"
                            >
                                <Mic className="h-3.5 w-3.5 mr-1.5" />
                                登场记录 ({usages.length})
                            </TabsTrigger>
                        </TabsList>
                    </div>

                    <div className="flex-1 overflow-y-auto p-6 bg-muted/10">

                        <TabsContent value="visuals" className="mt-0 h-full">
                            {forms.length > 0 ? (
                                <div className="space-y-6 max-w-5xl">
                                    <div className="flex items-center justify-between">
                                        <div>
                                            <h3 className="text-lg font-semibold tracking-tight">视觉设定集</h3>
                                            <p className="text-sm text-muted-foreground">角色不同状态下的多形态设定</p>
                                        </div>
                                        <Badge variant="secondary">{forms.length} 个形态</Badge>
                                    </div>

                                    <div className="space-y-3">
                                        {forms.map((form) => (
                                            <FormCard
                                                key={form.id}
                                                form={form}
                                                isDefault={!!form.isDefault}
                                                generateApiUrl="" // Read-only, not needed
                                                formsApiBaseUrl="" // Read-only, not needed
                                                isEditing={viewingFormId === form.id}
                                                isSaving={false}
                                                canDelete={false}
                                                readOnly={true}
                                                onEdit={() => setViewingFormId(prev => prev === form.id ? null : form.id)}
                                                onCancel={() => setViewingFormId(null)}
                                                onSave={() => { }}
                                                onDelete={() => { }}
                                                onSetDefault={() => { }}
                                                onImageUpdate={() => { }}
                                            />
                                        ))}
                                    </div>
                                </div>
                            ) : (
                                <div className="h-full flex flex-col items-center justify-center text-muted-foreground">
                                    <div className="bg-muted/50 p-6 rounded-full mb-4">
                                        <ImageIcon className="h-8 w-8 opacity-50" />
                                    </div>
                                    <h3 className="text-lg font-medium text-foreground">暂无视觉设定</h3>
                                    <p className="max-w-xs text-center mt-2 opacity-70">点击右上角“编辑角色”并启用高级视觉设定以添加参考图。</p>
                                    <Button onClick={onEdit} variant="outline" className="mt-6">去编辑</Button>
                                </div>
                            )}
                        </TabsContent>

                        <TabsContent value="attributes" className="mt-0 space-y-6 max-w-4xl">
                            <BaseCharacterInfo character={character} mode="full" />
                        </TabsContent>

                        <TabsContent value="usage" className="mt-0 max-w-4xl">
                            <SeriesAssetUsageCard usages={usages} />
                        </TabsContent>
                    </div>
                </Tabs>
            </div>
        </div>
    );
}
