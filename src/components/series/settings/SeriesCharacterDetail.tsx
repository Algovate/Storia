import { Badge, Card, CardContent, Button, Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui";
import { ArrowLeft, Edit, Image as ImageIcon, User, Users, Sparkles, Mic, MapPin, Swords, Star, UserCircle2 } from "lucide-react";
import Image from "next/image";
import { cn } from "@/lib/infra/utils";
import type { SeriesCharacter, AssetUsage, SeriesCharacterForm } from "@/types/episode";
import { SeriesAssetUsageCard } from "@/components/series/SharedComponents";
import { BaseCharacterInfo } from "@/components/shared/resource/character";
import { FormCard } from "@/components/shared/resource/character/form-card/FormCard";
import { useState } from "react";

interface SeriesCharacterDetailData extends SeriesCharacter {
    usages: AssetUsage[];
    usageCount: number;
    forms: SeriesCharacterForm[];
}

interface SeriesCharacterDetailProps {
    character: SeriesCharacterDetailData;
    onEdit: () => void;
    onBack: () => void;
}

export function SeriesCharacterDetail({ character, onEdit, onBack }: SeriesCharacterDetailProps) {
    const usages = character.usages || [];
    const forms = character.forms || [];
    const [viewingFormId, setViewingFormId] = useState<string | null>(null);

    const roleMeta =
        character.storyRole === "protagonist"
            ? { label: "主角", desc: "Protagonist", color: "text-amber-500", bg: "bg-amber-500/10", border: "border-amber-200", icon: Star }
            : character.storyRole === "antagonist"
                ? { label: "反派", desc: "Antagonist", color: "text-red-500", bg: "bg-red-500/10", border: "border-red-200", icon: Swords }
                : character.storyRole === "supporting" || character.storyRole === "deuteragonist"
                    ? { label: "配角", desc: "Supporting", color: "text-blue-500", bg: "bg-blue-500/10", border: "border-blue-200", icon: Users }
                    : character.storyRole === "other"
                        ? { label: "其他", desc: "Other", color: "text-slate-500", bg: "bg-slate-500/10", border: "border-slate-200", icon: UserCircle2 }
                        : { label: character.storyRole || "其他", desc: "Other", color: "text-slate-500", bg: "bg-slate-500/10", border: "border-slate-200", icon: UserCircle2 };

    return (
        <div className="flex h-full overflow-hidden bg-background">
            {/* Left Sidebar - Fixed Layout */}
            <div className="w-[300px] flex-shrink-0 border-r border-border/50 bg-muted/10 flex flex-col h-full overflow-y-auto">
                <div className="p-4 space-y-4">
                    <div className="flex items-center gap-2">
                        <Button variant="ghost" size="icon" className="h-8 w-8 -ml-2 text-muted-foreground" onClick={onBack}>
                            <ArrowLeft className="h-4 w-4" />
                        </Button>
                        <span className="text-sm font-medium text-muted-foreground">返回角色列表</span>
                    </div>

                    {/* Hero Image */}
                    <div className="aspect-[3/4] relative rounded-xl overflow-hidden shadow-sm ring-1 ring-black/5 dark:ring-white/10 group bg-card">
                        {character.imageUrl ? (
                            <Image
                                src={character.imageUrl}
                                alt={character.name}
                                fill
                                sizes="300px"
                                className="object-cover transition-transform duration-500 group-hover:scale-105"
                                unoptimized
                            />
                        ) : (
                            <div className="w-full h-full flex flex-col items-center justify-center text-muted-foreground bg-muted/50">
                                <User className="h-12 w-12 mb-2 opacity-20" />
                                <span className="text-xs opacity-50">暂无封面</span>
                            </div>
                        )}
                        <div className="absolute inset-0 bg-gradient-to-t from-black/60 via-transparent to-transparent opacity-0 group-hover:opacity-100 transition-opacity" />
                    </div>

                    {/* Quick Stats Grid */}
                    <div className="grid grid-cols-2 gap-2">
                        <div className={cn("col-span-2 flex items-center gap-3 p-2.5 rounded-lg border", roleMeta.bg, roleMeta.border)}>
                            <div className={cn("h-8 w-8 rounded-full flex items-center justify-center bg-white/50 backdrop-blur-sm", roleMeta.color)}>
                                <roleMeta.icon className="h-4 w-4" />
                            </div>
                            <div>
                                <div className={cn("text-xs font-bold", roleMeta.color)}>{roleMeta.label}</div>
                                <div className="text-[10px] opacity-70 leading-none mt-0.5">{roleMeta.desc}</div>
                            </div>
                        </div>

                        <div className="p-2 rounded-lg bg-card/50 border border-border/50">
                            <div className="text-[10px] text-muted-foreground">性别</div>
                            <div className="text-sm font-medium">
                                {character.gender === 'male' ? '男' :
                                    character.gender === 'female' ? '女' :
                                        character.gender === 'other' ? '其他' :
                                            character.gender || "-"}
                            </div>
                        </div>
                        <div className="p-2 rounded-lg bg-card/50 border border-border/50">
                            <div className="text-[10px] text-muted-foreground">年龄</div>
                            <div className="text-sm font-medium">
                                {character.ageRange === 'child' ? '儿童' :
                                    character.ageRange === 'teen' ? '青少年' :
                                        character.ageRange === 'adult' ? '成年' :
                                            character.ageRange === 'elder' ? '中老年' :
                                                character.ageRange || "-"}
                            </div>
                        </div>
                    </div>

                    {/* Description */}
                    {character.description && (
                        <div className="p-3 rounded-lg bg-card/50 border border-border/50 text-xs leading-relaxed text-muted-foreground">
                            {character.description}
                        </div>
                    )}
                </div>
            </div>

            {/* Right Main Content */}
            <div className="flex-1 flex flex-col min-w-0 bg-background/50">
                {/* Compact Header */}
                <div className="h-14 flex-shrink-0 border-b border-border/50 flex items-center justify-between px-6 bg-background/80 backdrop-blur supports-[backdrop-filter]:bg-background/60">
                    <div className="flex items-center gap-3">
                        <h1 className="text-xl font-bold tracking-tight">{character.name}</h1>
                        {/* Tags */}
                        {character.storyRole && (
                            <Badge variant="outline" className={cn("px-2 py-0 h-5 text-[10px]", roleMeta.color, roleMeta.bg, roleMeta.border)}>
                                {character.storyRole}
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
        </div>
    );
}
