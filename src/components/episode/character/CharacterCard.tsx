import { useState, useRef } from "react";
import { User, Mic, Palette, Play, Pause, Sparkles, Loader2 } from "lucide-react";
import { ResourceCard } from "../resources/ResourceCard";
import type { Character, VoiceConfig } from "@/types/episode";
import { Button } from "@/components/ui";
import { CharacterEditForm } from "./CharacterEditForm";
import { AttributeTag } from "./components/AttributeTag";
import { DetailGroup } from "./components/DetailGroup";
import { DetailItem } from "./components/DetailItem";
import { CharacterImprovementSection } from "./components/CharacterImprovementSection";

interface CharacterCardProps {
    character: Character;
    isGenerating: boolean;
    isExpanded: boolean;
    onGenerate: (appearanceData?: { appearance?: string; clothing?: string; colors?: string; characterName?: string; improvementNote?: string }) => void;
    onDryRun?: (appearanceData?: { appearance?: string; clothing?: string; colors?: string; characterName?: string; improvementNote?: string }) => void;
    onConfirm: (imageId?: string) => void;
    onImageClick?: () => void;
    onToggleExpand: () => void;
    onUpdate?: (updates: Partial<Character>) => void;
    onRevert?: () => void;
    ttsModel?: string;
}

export function CharacterCard({
    character,
    isGenerating,
    isExpanded,
    onGenerate,
    onDryRun,
    onConfirm,
    onImageClick,
    onToggleExpand,
    onUpdate,
    onRevert,
    ...rest
}: CharacterCardProps) {
    const [isEditing, setIsEditing] = useState(false);
    const [improvementNote, setImprovementNote] = useState("");
    const [isPreviewLoading, setIsPreviewLoading] = useState(false);
    const [isPlayingPreview, setIsPlayingPreview] = useState(false);
    const activeAudioRef = useRef<HTMLAudioElement | null>(null);

    const handlePlayPreview = async (e: React.MouseEvent) => {
        e.stopPropagation();
        const voiceId = character.voiceConfig?.voiceId;
        if (!voiceId) return;

        if (isPlayingPreview && activeAudioRef.current) {
            activeAudioRef.current.pause();
            setIsPlayingPreview(false);
            return;
        }

        try {
            setIsPreviewLoading(true);
            const response = await fetch("/api/voice/preview", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ voiceId }),
            });

            if (!response.ok) throw new Error("Failed to generate preview");

            const blob = await response.blob();
            const audio = new Audio(URL.createObjectURL(blob));

            audio.onended = () => {
                setIsPlayingPreview(false);
                activeAudioRef.current = null;
            };

            activeAudioRef.current = audio;
            await audio.play();
            setIsPlayingPreview(true);
        } catch (error) {
            console.error("Preview failed:", error);
        } finally {
            setIsPreviewLoading(false);
        }
    };

    const initialVoiceConfig: VoiceConfig = character.voiceConfig || { voiceId: "Puck" };

    const [editData, setEditData] = useState({
        name: character.name,
        description: character.description || "",
        appearance: character.appearance || "",
        clothing: character.clothing || "",
        colors: character.colors || "",
        gender: character.gender || "",
        ageRange: character.ageRange || "",
        voiceConfig: initialVoiceConfig,
    });

    // Select primary reference image (latest by createdAt, same logic as CharacterImageModal)
    const allImages = character.referenceImages || [];
    const displayImage = allImages.length > 0
        ? [...allImages].sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime())[0]
        : null;

    const hasImage = !!displayImage?.imageUrl;
    const isConfirmed = displayImage?.isConfirmed || false;

    const handleSave = () => {
        if (onUpdate) {
            onUpdate({
                name: editData.name,
                description: editData.description || null,
                // 对于必填字符串字段，用 undefined 表示"保持不变"，避免传入 null
                appearance: editData.appearance || undefined,
                clothing: editData.clothing || undefined,
                colors: editData.colors || undefined,
                gender: editData.gender || null,
                ageRange: editData.ageRange || null,
                voiceConfig: editData.voiceConfig,
            });
        }
        setIsEditing(false);
    };

    const handleCancel = () => {
        setEditData({
            name: character.name,
            description: character.description || "",
            appearance: character.appearance || "",
            clothing: character.clothing || "",
            colors: character.colors || "",
            gender: character.gender || "",
            ageRange: character.ageRange || "",
            voiceConfig: initialVoiceConfig,
        });
        setIsEditing(false);
    };

    // Transform character to match ResourceCard's expected format
    const resourceData = {
        ...character,
        imageUrl: displayImage?.imageUrl,
        thumbnailUrl: displayImage?.thumbnailUrl,
        isConfirmed,
    };

    return (
        <ResourceCard
            resource={resourceData}
            icon={User}
            isGenerating={isGenerating}
            isExpanded={isExpanded}
            resourceType="character"
            showHistoryButton={true}
            onGenerate={() => onGenerate({
                appearance: character.appearance || undefined,
                clothing: character.clothing || undefined,
                colors: character.colors || undefined,
                characterName: character.name,
                improvementNote: improvementNote || undefined
            })}
            onDryRun={onDryRun ? () => onDryRun({
                appearance: character.appearance || undefined,
                clothing: character.clothing || undefined,
                colors: character.colors || undefined,
                characterName: character.name,
                improvementNote: improvementNote || undefined
            }) : undefined}
            onConfirm={() => onConfirm(displayImage?.id)}
            onImageClick={onImageClick}
            onToggleExpand={onToggleExpand}
            onEdit={() => setIsEditing(true)}
            onUpload={async (file) => {
                const formData = new FormData();
                formData.append("file", file);

                try {
                    const res = await fetch(`/api/episodes/${character.episodeId}/characters/${character.id}/image`, {
                        method: "POST",
                        body: formData,
                    });

                    if (!res.ok) throw new Error("Upload failed");

                    const data = await res.json();

                    // Call onUpdate to refresh the UI with new image
                    if (onUpdate && data.referenceImage) {
                        // Create a partial update with the new reference image included
                        // Note: The onUpdate callback usually expects Partial<Character>
                        // We might need to trigger a full refresh or manually construct the update
                        // For now, let's try to pass the new reference image array (optimistic update of sorts)

                        // Actually, the best way might be to just call onUpdate with no args if it supported it to trigger refresh,
                        // but it expects Partial<Character>.
                        // Let's rely on the parent (CharacterSidebar/Grid) to re-fetch or let's try to update the referenceImages locally if possible?
                        // But props are read-only. We call onUpdate to tell parent.

                        // Let's pass the new referenceImages array if we can construct it, 
                        // OR just trigger a specific "refresh" if onUpdate handles that.
                        // Looking at CharacterCard usage, onUpdate updates the character state in the parent list.

                        const newImages = character.referenceImages ? [...character.referenceImages] : [];
                        // Unconfirm others
                        newImages.forEach(img => img.isConfirmed = false);
                        // Add new one
                        newImages.push(data.referenceImage);

                        onUpdate({
                            referenceImages: newImages
                        });
                    }
                } catch (error) {
                    console.error("Upload failed:", error);
                    // potentially show toast error here
                }
            }}
            editButtonLabel="编辑角色资料"
            renderHeader={(resource) => (
                <>
                    <div className="flex items-center gap-2">
                        <h4 className="font-bold text-sm truncate text-foreground/90">{resource.name}</h4>
                        {resource.storyRole && (
                            <span className="h-4 px-1.5 text-[9px] uppercase font-bold tracking-wider bg-secondary text-secondary-foreground rounded">
                                {resource.storyRole}
                            </span>
                        )}
                    </div>
                    {resource.description && (
                        <p className="text-xs text-muted-foreground line-clamp-2 opacity-70 leading-snug">
                            {resource.description}
                        </p>
                    )}
                </>
            )}
            renderDetails={(resource) => (
                <>
                    {isEditing ? (
                        <CharacterEditForm
                            editData={editData}
                            onEditDataChange={setEditData}
                            onSave={handleSave}
                            onCancel={handleCancel}
                            ttsModel={rest.ttsModel}
                        />
                    ) : (
                        <>
                            {/* Character Details */}
                            <DetailGroup title="基本信息" icon={User}>
                                <DetailItem label="描述" content={resource.description} />
                                <DetailItem label="年龄" content={resource.age} />
                                <DetailItem label="性格" content={resource.personality} />
                            </DetailGroup>

                            {/* Appearance */}
                            <DetailGroup title="外观特征" icon={Palette}>
                                <DetailItem label="外貌" content={resource.appearance} />
                                <DetailItem label="服装" content={resource.clothing} />
                                <DetailItem label="色彩" content={resource.colors} />
                            </DetailGroup>

                            {/* Voice */}
                            {resource.voiceConfig?.voiceId && (
                                <DetailGroup title="配音" icon={Mic}>
                                    <div className="flex items-center justify-between p-2">
                                        <div>
                                            <span className="text-[10px] font-semibold text-muted-foreground uppercase tracking-wider block mb-1">音色</span>
                                            <p className="text-xs text-foreground/90">{resource.voiceConfig.voiceId}</p>
                                        </div>
                                        <Button
                                            size="sm"
                                            variant="ghost"
                                            className="h-7 px-2"
                                            onClick={handlePlayPreview}
                                            disabled={isPreviewLoading}
                                        >
                                            {isPreviewLoading ? (
                                                <Loader2 className="h-3.5 w-3.5 animate-spin" />
                                            ) : isPlayingPreview ? (
                                                <><Pause className="h-3.5 w-3.5 mr-1.5" /> 暂停</>
                                            ) : (
                                                <><Play className="h-3.5 w-3.5 mr-1.5" /> 试听</>
                                            )}
                                        </Button>
                                    </div>
                                </DetailGroup>
                            )}

                            {/* Improvement Section */}
                            {hasImage && !isConfirmed && (
                                <CharacterImprovementSection
                                    character={character}
                                    improvementNote={improvementNote}
                                    onImprovementNoteChange={setImprovementNote}
                                    onGenerate={(data) => onGenerate(data)}
                                    isGenerating={isGenerating}
                                />
                            )}
                        </>
                    )}
                </>
            )}
            renderBadges={(resource) => (
                <>
                    {resource.storyRole && (
                        <AttributeTag icon={Sparkles} label={resource.storyRole} value={resource.storyRole} />
                    )}
                    {resource.age && (
                        <AttributeTag icon={User} label="年龄" value={resource.age} />
                    )}
                </>
            )}
        />
    );
}
