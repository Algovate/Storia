"use client";

import { useState, useRef } from "react";
import { Sidebar } from "./Sidebar";
import { EmptyState } from "./EmptyState";
import { CharacterGrid } from "./CharacterGrid";
import { Check, ChevronLeft, Plus, Users, Zap, X, Loader2, Upload, Image as ImageIcon } from "lucide-react";
import { cn } from "@/lib/infra/utils";
import type { useCharacters } from "@/hooks/useCharacters";
import {
    Dialog,
    DialogContent,
    DialogHeader,
    DialogTitle,
    DialogFooter,
} from "@/components/ui/Dialog";
import { Input } from "@/components/ui/Input";
import { Label } from "@/components/ui/Label";
import { Button } from "@/components/ui/Button";
import Image from "next/image";
import { useToast } from "@/components/ui";
import { DryRunDialog, type DryRunResult } from "@/components/common/DryRunDialog";

interface CharacterSidebarProps {
    characters: ReturnType<typeof useCharacters>;
    hasParsed: boolean;
    onImageClick: (characterId: string) => void;
    ttsModel?: string;
    onCollapse?: () => void;
}

export function CharacterSidebar({ characters, hasParsed, onImageClick, ttsModel, onCollapse }: CharacterSidebarProps) {
    const toast = useToast();
    const [showNameInput, setShowNameInput] = useState(false);
    const [showAddDialog, setShowAddDialog] = useState(false);
    const [newCharacterName, setNewCharacterName] = useState("");
    const [newCharacterImageUrl, setNewCharacterImageUrl] = useState("");
    const [isAddingCharacter, setIsAddingCharacter] = useState(false);
    const [isUploadingImage, setIsUploadingImage] = useState(false);
    const [isValidImage, setIsValidImage] = useState(true);
    const fileInputRef = useRef<HTMLInputElement>(null);
    const [isDryRunOpen, setIsDryRunOpen] = useState(false);
    const [isDryRunLoading, setIsDryRunLoading] = useState(false);
    const [dryRunData, setDryRunData] = useState<DryRunResult | null>(null);
    const [dryRunCharacterId, setDryRunCharacterId] = useState<string | null>(null);

    const confirmedCount = characters.characters.filter((c) => c.referenceImages?.some(img => img.isConfirmed)).length;
    const allConfirmed = characters.characters.length > 0
        && characters.characters.every((c) => c.referenceImages?.some(img => img.isConfirmed));
    const hasAnyImage = characters.characters.some((c) => (c.referenceImages?.length ?? 0) > 0);
    const allHaveImages = characters.characters.every((c) => (c.referenceImages?.length ?? 0) > 0);

    const handleOpenNameInput = () => {
        setNewCharacterName("");
        setNewCharacterImageUrl("");
        setShowNameInput(true);
        setShowAddDialog(true);
    };

    const handleSubmitNewCharacter = async () => {
        if (!newCharacterName.trim()) return;
        setIsAddingCharacter(true);
        try {
            await characters.handleAddCharacter(
                newCharacterName.trim(),
                newCharacterImageUrl || undefined
            );
            setShowNameInput(false);
            setShowAddDialog(false);
            setNewCharacterName("");
            setNewCharacterImageUrl("");
        } finally {
            setIsAddingCharacter(false);
        }
    };

    const handleImageUpload = async (event: React.ChangeEvent<HTMLInputElement>) => {
        const file = event.target.files?.[0];
        if (!file) return;

        if (!file.type.startsWith("image/")) {
            toast.error("请选择图片文件");
            return;
        }

        setIsUploadingImage(true);
        try {
            // For now, we'll just set the image URL after character creation
            // Or we can create a temporary character first
            toast.error("请先创建角色，然后编辑添加参考图");
        } catch (err) {
            toast.error(err instanceof Error ? err.message : "上传失败");
        } finally {
            setIsUploadingImage(false);
            if (fileInputRef.current) {
                fileInputRef.current.value = "";
            }
        }
    };

    const handleKeyDown = (e: React.KeyboardEvent) => {
        if (e.key === "Enter" && !isAddingCharacter && (e.ctrlKey || e.metaKey)) {
            handleSubmitNewCharacter();
        } else if (e.key === "Escape") {
            setShowNameInput(false);
            setShowAddDialog(false);
        }
    };

    const isBatchGenerating = !allHaveImages && characters.isBatchGenerating;
    const actionLabel = !allHaveImages
        ? (isBatchGenerating ? "生成中..." : "全部生成")
        : "全部确认";

    const handleDryRun = async (characterId: string, appearanceData?: { appearance?: string; clothing?: string; colors?: string; characterName?: string; improvementNote?: string }) => {
        if (!characters.characters.find(c => c.id === characterId)) {
            toast.error("角色不存在");
            return;
        }

        setIsDryRunOpen(true);
        setIsDryRunLoading(true);
        setDryRunCharacterId(characterId);
        setDryRunData(null);

        try {
            const character = characters.characters.find(c => c.id === characterId);
            if (!character) return;

            const requestBody: { appearance?: string; clothing?: string; colors?: string; characterName?: string; improvementNote?: string; dryRun?: boolean } = {
                dryRun: true,
            };

            if (appearanceData) {
                if (appearanceData.appearance !== undefined) requestBody.appearance = appearanceData.appearance;
                if (appearanceData.clothing !== undefined) requestBody.clothing = appearanceData.clothing;
                if (appearanceData.colors !== undefined) requestBody.colors = appearanceData.colors;
                if (appearanceData.characterName !== undefined) requestBody.characterName = appearanceData.characterName;
                if (appearanceData.improvementNote !== undefined) requestBody.improvementNote = appearanceData.improvementNote;
            } else {
                requestBody.appearance = character.appearance;
                requestBody.clothing = character.clothing;
                requestBody.colors = character.colors;
                requestBody.characterName = character.name;
            }

            const res = await fetch(`/api/episodes/${character.episodeId}/characters/${characterId}/reference`, {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify(requestBody),
            });

            if (!res.ok) {
                const data = await res.json();
                throw new Error(data.error || "预览失败");
            }

            const data = await res.json();
            setDryRunData(data);
        } catch (error) {
            console.error("Dry run error:", error);
            setDryRunData({ error: (error as Error).message });
            toast.error("预览失败: " + (error as Error).message);
        } finally {
            setIsDryRunLoading(false);
        }
    };

    const handleRealRun = async (dryRunDataResult: DryRunResult) => {
        if (!dryRunCharacterId) return;

        setIsDryRunOpen(false);
        await characters.handleGenerateReference(dryRunCharacterId);
        setDryRunCharacterId(null);
    };

    return (
        <Sidebar
            width="w-[360px]"
            header={{
                icon: Users,
                title: "角色列表",
                badge: characters.badge,
                actions: (
                    <div className="flex items-center gap-1.5">
                        <span className="hidden sm:flex items-center gap-1 rounded-full border border-border/70 bg-background/70 px-1.5 py-0.5 text-[10px] font-medium text-muted-foreground">
                            <span className={cn(
                                "h-1.5 w-1.5 rounded-full",
                                allConfirmed ? "bg-green-500" : "bg-primary/70"
                            )} />
                            {confirmedCount}/{characters.characters.length}
                        </span>
                        <button
                            type="button"
                            onClick={handleOpenNameInput}
                            className="h-7 w-7 rounded-full border border-border/60 bg-background/80 text-muted-foreground shadow-sm hover:text-foreground hover:bg-background transition-colors flex items-center justify-center"
                            aria-label="添加新角色"
                            title="添加新角色"
                        >
                            <Plus className="h-3.5 w-3.5" />
                        </button>
                        <button
                            type="button"
                            onClick={!allHaveImages ? characters.handleBatchGenerate : characters.handleBatchConfirm}
                            disabled={
                                (!allHaveImages && characters.isBatchGenerating)
                                || (allHaveImages && (!hasAnyImage || allConfirmed))
                            }
                            className={cn(
                                "h-7 px-2 rounded-full border border-border/60 text-[10px] shadow-sm transition-colors flex items-center gap-1 disabled:opacity-50 disabled:cursor-not-allowed",
                                !allHaveImages
                                    ? "bg-background/80 text-muted-foreground hover:text-foreground hover:bg-background"
                                    : hasAnyImage && !allConfirmed
                                        ? "bg-green-500/10 text-green-700 hover:bg-green-500/20"
                                        : "bg-background/80 text-muted-foreground hover:text-foreground hover:bg-background"
                            )}
                            aria-label={actionLabel}
                            title={actionLabel}
                        >
                            {!allHaveImages ? (
                                isBatchGenerating ? (
                                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                                ) : (
                                    <Zap className="h-3.5 w-3.5" />
                                )
                            ) : (
                                <Check className="h-3.5 w-3.5" />
                            )}
                            <span className="hidden sm:inline">
                                {actionLabel}
                            </span>
                        </button>
                        {onCollapse && (
                            <button
                                type="button"
                                onClick={onCollapse}
                                className="h-7 w-7 rounded-full border border-border/60 bg-background/80 text-muted-foreground shadow-sm hover:text-foreground hover:bg-background transition-colors flex items-center justify-center"
                                aria-label="收起角色列表"
                                title="收起角色列表"
                            >
                                <ChevronLeft className="h-4 w-4" />
                            </button>
                        )}
                    </div>
                ),
            }}
        >
            {/* Add Character Dialog */}
            <Dialog open={showAddDialog} onOpenChange={(open) => {
                setShowAddDialog(open);
                if (!open) {
                    setShowNameInput(false);
                    setNewCharacterName("");
                    setNewCharacterImageUrl("");
                }
            }}>
                <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
                    <DialogHeader>
                        <DialogTitle>创建新角色</DialogTitle>
                    </DialogHeader>
                    <div className="space-y-4 py-4">
                        <div>
                            <Label htmlFor="character-name">角色名称 *</Label>
                            <Input
                                id="character-name"
                                value={newCharacterName}
                                onChange={(e) => setNewCharacterName(e.target.value)}
                                onKeyDown={handleKeyDown}
                                placeholder="如：李雷、韩梅梅..."
                                className="mt-1"
                                autoFocus
                                disabled={isAddingCharacter}
                            />
                            <p className="text-xs text-muted-foreground mt-1">
                                AI 将从故事中提取角色信息（外观、服装、色彩等）
                            </p>
                        </div>
                        <div>
                            <Label htmlFor="character-image">参考图片（可选）</Label>
                            <div className="space-y-2 mt-1">
                                <div className="flex gap-2">
                                    <input
                                        ref={fileInputRef}
                                        type="file"
                                        accept="image/*"
                                        onChange={handleImageUpload}
                                        className="hidden"
                                    />
                                    <Button
                                        type="button"
                                        variant="outline"
                                        size="sm"
                                        onClick={() => fileInputRef.current?.click()}
                                        disabled={isUploadingImage || isAddingCharacter}
                                        className="flex-1"
                                    >
                                        {isUploadingImage ? (
                                            <>
                                                <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                                                上传中...
                                            </>
                                        ) : (
                                            <>
                                                <Upload className="h-4 w-4 mr-2" />
                                                上传本地图片
                                            </>
                                        )}
                                    </Button>
                                </div>
                                <div className="space-y-1">
                                    <Label htmlFor="character-image-url" className="text-xs text-muted-foreground">或输入图片 URL</Label>
                                    <Input
                                        id="character-image-url"
                                        value={newCharacterImageUrl}
                                        onChange={(e) => {
                                            setNewCharacterImageUrl(e.target.value);
                                            if (e.target.value) {
                                                setIsValidImage(true);
                                            }
                                        }}
                                        placeholder="https://example.com/image.png"
                                        className="font-mono text-xs"
                                        disabled={isAddingCharacter}
                                    />
                                </div>
                                {newCharacterImageUrl && (
                                    <div className="relative aspect-square w-full max-w-xs rounded-lg border overflow-hidden bg-muted">
                                        <Image
                                            src={newCharacterImageUrl}
                                            alt="Preview"
                                            fill
                                            className="object-cover"
                                            onLoad={() => setIsValidImage(true)}
                                            onError={() => setIsValidImage(false)}
                                            unoptimized
                                        />
                                        {!isValidImage && (
                                            <div className="absolute inset-0 flex items-center justify-center bg-destructive/10 text-destructive text-xs">
                                                无效的图片链接
                                            </div>
                                        )}
                                    </div>
                                )}
                            </div>
                            <p className="text-xs text-muted-foreground mt-2">
                                也可以稍后通过&ldquo;生成参考图&rdquo;功能创建
                            </p>
                        </div>
                    </div>
                    <DialogFooter>
                        <Button
                            variant="outline"
                            onClick={() => {
                                setShowAddDialog(false);
                                setShowNameInput(false);
                                setNewCharacterName("");
                                setNewCharacterImageUrl("");
                            }}
                            disabled={isAddingCharacter}
                        >
                            取消
                        </Button>
                        <Button
                            onClick={handleSubmitNewCharacter}
                            disabled={!newCharacterName.trim() || isAddingCharacter}
                        >
                            {isAddingCharacter ? (
                                <>
                                    <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                                    创建中...
                                </>
                            ) : (
                                <>
                                    <Plus className="h-4 w-4 mr-2" />
                                    创建角色
                                </>
                            )}
                        </Button>
                    </DialogFooter>
                </DialogContent>
            </Dialog>

            {!hasParsed ? (
                <EmptyState
                    icon={Users}
                    message="解析故事后自动生成角色"
                />
            ) : (
                <CharacterGrid
                    characters={characters.characters}
                    generatingId={characters.generatingRef}
                    onGenerate={characters.handleGenerateReference}
                    onDryRun={handleDryRun}
                    onConfirm={characters.handleConfirmReference}
                    onBatchGenerate={characters.handleBatchGenerate}
                    onBatchConfirm={characters.handleBatchConfirm}
                    isBatchGenerating={characters.isBatchGenerating}
                    onImageClick={onImageClick}
                    onCharacterUpdate={characters.handleCharacterUpdate}
                    onRevertToConfirmed={characters.handleRevertToConfirmed}
                    onAddCharacter={handleOpenNameInput}
                    compact={true}
                    ttsModel={ttsModel}
                />
            )}

            {/* Dry Run Dialog */}
            <DryRunDialog
                open={isDryRunOpen}
                onOpenChange={setIsDryRunOpen}
                data={dryRunData}
                isLoading={isDryRunLoading}
                onRun={handleRealRun}
            />
        </Sidebar>
    );
}
