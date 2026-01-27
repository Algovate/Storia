
import React from "react";
import Image from "next/image";
import type { Character, CharacterForm, SeriesCharacter } from "@/types/episode";
import { Badge } from "@/components/ui/Badge";
import { User, Palette, Shirt, Sparkles, ImageIcon, Pencil } from "lucide-react";
import { ResourceDetailLayout } from "./ResourceDetailLayout";

interface ReferenceImageDisplay {
    id: string;
    imageUrl: string;
    thumbnailUrl: string | null;
    imageType: string;
    createdAt?: Date; // Optional now
}

interface CharacterDetailViewProps {
    character: Character | SeriesCharacter;
    onImageClick?: (images: ReferenceImageDisplay[], index: number, title: string) => void;
    onEdit?: () => void;
}

export function CharacterDetailView({ character, onImageClick, onEdit }: CharacterDetailViewProps) {
    // Only characters have forms, defaultFormId, defaultForm. SeriesCharacter does not.
    const forms = (character as Character).forms;
    const defaultFormId = (character as Character).defaultFormId;
    const defaultForm = (character as Character).defaultForm;

    const [selectedFormId, setSelectedFormId] = React.useState<string | null>(defaultFormId || null);

    // Ensure selectedFormId is valid
    React.useEffect(() => {
        if (!selectedFormId && defaultFormId) {
            setSelectedFormId(defaultFormId);
        } else if (!selectedFormId && forms && forms.length > 0) {
            // Fallback to first form if no default
            setSelectedFormId(forms[0].id);
        }
    }, [defaultFormId, forms, selectedFormId]);


    // Determine the current form to display
    const currentForm: CharacterForm | undefined = forms?.find(f => f.id === selectedFormId) || defaultForm || undefined;

    // Collect reference images based on current form OR fallback to character main image
    const referenceImages: ReferenceImageDisplay[] = [];
    if (currentForm) {
        if (currentForm.faceSheetImageUrl) referenceImages.push({ id: "sheet", imageUrl: currentForm.faceSheetImageUrl, imageType: "sheet", thumbnailUrl: null, createdAt: currentForm.updatedAt });
        if (currentForm.threeViewImageUrl) referenceImages.push({ id: "three_view", imageUrl: currentForm.threeViewImageUrl, imageType: "three_view", thumbnailUrl: null, createdAt: currentForm.updatedAt });
        if (currentForm.itemDesignImageUrl) referenceImages.push({ id: "item_design", imageUrl: currentForm.itemDesignImageUrl, imageType: "item_design", thumbnailUrl: null, createdAt: currentForm.updatedAt });
        if (currentForm.actionPoseImageUrl) referenceImages.push({ id: "action_pose", imageUrl: currentForm.actionPoseImageUrl, imageType: "action_pose", thumbnailUrl: null, createdAt: currentForm.updatedAt });
        if (currentForm.outfitDesignImageUrl) referenceImages.push({ id: "outfit_design", imageUrl: currentForm.outfitDesignImageUrl, imageType: "outfit_design", thumbnailUrl: null, createdAt: currentForm.updatedAt });
    } else {
        // Fallback for SeriesCharacter or Character without forms
        const char = character as SeriesCharacter;
        if ('imageUrl' in char && char.imageUrl) {
            referenceImages.push({
                id: "main",
                imageUrl: char.imageUrl,
                imageType: "main",
                thumbnailUrl: 'thumbnailUrl' in char ? (char.thumbnailUrl || null) : null
            });
        }
    }

    // Resolve attributes (Form overrides Character)
    const appearance = currentForm?.appearance || character.appearance;
    const clothing = currentForm?.clothing || character.clothing;
    const colors = currentForm?.colors || character.colors;

    const hasMultipleForms = (forms && forms.length > 1);

    const isLinked = !!(character as Character).seriesCharacterId;

    return (
        <ResourceDetailLayout
            title={character.name}
            description={character.description}
            isLinked={isLinked}
            onEdit={onEdit}
            showImageSection={false}
            extraHeaderBadge={character.storyRole ? (
                <Badge variant="secondary" className="text-[10px] px-1.5 h-4.5 font-normal bg-primary/10 text-primary border-none whitespace-nowrap">
                    {character.storyRole}
                </Badge>
            ) : null}
        >
            {/* Form Switcher (if multiple forms) */}
            {hasMultipleForms && forms && (
                <div className="flex gap-2 overflow-x-auto pb-2 scrollbar-none">
                    {forms.sort((a, b) => a.order - b.order).map(form => (
                        <button
                            key={form.id}
                            onClick={() => setSelectedFormId(form.id)}
                            className={`
                                px-3 py-1 rounded-full text-[10px] font-medium transition-all whitespace-nowrap border
                                ${selectedFormId === form.id
                                    ? "bg-primary text-primary-foreground border-primary"
                                    : "bg-muted/50 text-muted-foreground border-transparent hover:bg-muted hover:text-foreground"}
                            `}
                        >
                            {form.name}
                        </button>
                    ))}
                </div>
            )}


            {/* 2.1 Reference Gallery (Priority #1) */}
            {referenceImages.length > 0 ? (
                <div className="space-y-2.5">
                    <div className="flex items-center justify-between">
                        <div className="flex items-center gap-1.5 text-muted-foreground">
                            <ImageIcon className="w-3.5 h-3.5" />
                            <h3 className="text-[10px] font-bold uppercase tracking-wider">
                                {currentForm?.name ? `${currentForm.name}参考` : "形象参考"}
                            </h3>
                        </div>
                        <span className="text-[9px] text-muted-foreground/60">
                            {referenceImages.length} 张
                        </span>
                    </div>

                    <div className="grid grid-cols-2 lg:grid-cols-3 gap-2">
                        {referenceImages.map((img, idx) => {
                            const getTypeLabel = (type: string) => {
                                switch (type) {
                                    case "three_view": return "三视图";
                                    case "sheet": return "特写";
                                    case "item_design": return "物品";
                                    case "action_pose": return "动作";
                                    case "outfit_design": return "服饰";
                                    case "main": return "主图";
                                    default: return type;
                                }
                            };
                            return (
                                <button
                                    key={img.id}
                                    onClick={() => onImageClick?.(referenceImages, idx, character.name)}
                                    className="relative aspect-[3/4] rounded-md overflow-hidden bg-muted/30 group hover:ring-2 hover:ring-primary/50 transition-all"
                                >
                                    <Image
                                        src={img.imageUrl || img.thumbnailUrl || ''}
                                        alt={img.imageType || "Ref"}
                                        fill
                                        className="object-cover"
                                    />
                                    <div className="absolute inset-x-0 bottom-0 bg-black/60 py-0.5">
                                        <span className="text-[8px] text-white/90 block text-center truncate px-1">
                                            {getTypeLabel(img.imageType)}
                                        </span>
                                    </div>
                                </button>
                            );
                        })}
                    </div>
                </div>
            ) : (
                // Empty State for current form
                <div className="py-8 text-center bg-muted/20 rounded-lg border border-dashed border-border/50">
                    <ImageIcon className="w-8 h-8 mx-auto text-muted-foreground/30 mb-2" />
                    <p className="text-[10px] text-muted-foreground">
                        {currentForm?.name ? `${currentForm.name}暂无参考图` : "暂无形象参考图"}
                    </p>
                </div>
            )}

            {/* 2.2 Basic Specs (Compact Grid) */}
            <div className="grid grid-cols-2 gap-2">
                {character.gender && (
                    <div className="flex items-center justify-between px-2.5 py-1.5 rounded-md bg-muted/20 border border-border/40">
                        <span className="text-[10px] text-muted-foreground font-medium">性别</span>
                        <span className="text-xs font-semibold">{character.gender === "male" ? "男" : character.gender === "female" ? "女" : "其他"}</span>
                    </div>
                )}
                {character.ageRange && (
                    <div className="flex items-center justify-between px-2.5 py-1.5 rounded-md bg-muted/20 border border-border/40">
                        <span className="text-[10px] text-muted-foreground font-medium">年龄段</span>
                        <span className="text-xs font-semibold">
                            {(() => {
                                switch (character.ageRange) {
                                    case 'child': return '儿童';
                                    case 'teen': return '青少年';
                                    case 'adult': return '成年';
                                    case 'elder': return '中老年';
                                    default: return character.ageRange;
                                }
                            })()}
                        </span>
                    </div>
                )}
            </div>

            {/* 2.3 Visual & Meta Details */}
            <div className="space-y-4">
                {/* Highlights (Compact) */}
                <div className="grid grid-cols-1 gap-3">
                    {appearance && (
                        <div className="space-y-1">
                            <div className="flex items-center gap-1.5 text-muted-foreground">
                                <Sparkles className="w-3 h-3" />
                                <span className="text-[10px] font-bold uppercase tracking-wider">
                                    {currentForm?.name ? `${currentForm.name}外貌` : "外貌描写"}
                                </span>
                            </div>
                            <p className="text-xs text-foreground/80 leading-relaxed bg-muted/10 p-2 rounded-md border border-border/30">
                                {appearance}
                            </p>
                        </div>
                    )}

                    {clothing && (
                        <div className="space-y-1">
                            <div className="flex items-center gap-1.5 text-muted-foreground">
                                <Shirt className="w-3 h-3" />
                                <span className="text-[10px] font-bold uppercase tracking-wider">
                                    {currentForm?.name ? `${currentForm.name}服装` : "常用服装"}
                                </span>
                            </div>
                            <p className="text-xs text-foreground/80 leading-relaxed bg-muted/10 p-2 rounded-md border border-border/30">
                                {clothing}
                            </p>
                        </div>
                    )}
                </div>

                {/* Secondary Grid */}
                <div className="grid grid-cols-2 gap-4">
                    {character.personality && (
                        <div className="space-y-1">
                            <div className="flex items-center gap-1.5 text-muted-foreground">
                                <User className="w-3 h-3" />
                                <span className="text-[10px] font-bold uppercase tracking-wider">性格特征</span>
                            </div>
                            <p className="text-xs text-foreground/80 leading-relaxed">{character.personality}</p>
                        </div>
                    )}
                    {colors && (
                        <div className="space-y-1">
                            <div className="flex items-center gap-1.5 text-muted-foreground">
                                <Palette className="w-3 h-3" />
                                <span className="text-[10px] font-bold uppercase tracking-wider">代表色</span>
                            </div>
                            <p className="text-xs text-foreground/80 leading-relaxed">{colors}</p>
                        </div>
                    )}
                </div>
            </div>
        </ResourceDetailLayout>
    );
}
