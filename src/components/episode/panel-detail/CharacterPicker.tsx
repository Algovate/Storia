import { useMemo } from "react";
import type { Character } from "@/types/episode";
import type { VideoModelCapabilities } from "@/lib/modelCapabilities/types";

interface CharacterPickerProps {
    characters: Character[];
    selectedCharacterId?: string;
    onSelect: (characterId: string) => void;
    modelCapabilities?: VideoModelCapabilities | null;
}

export function CharacterPicker({ characters, selectedCharacterId, onSelect, modelCapabilities }: CharacterPickerProps) {
    const supportsReferenceImage = modelCapabilities?.supportsReferenceImage ?? false;
    const maxReferenceImages = modelCapabilities?.maxReferenceImages;

    // Count selected characters (if multi-select, count all selected; if single-select, count is 0 or 1)
    const selectedCount = useMemo(() => {
        if (!selectedCharacterId) return 0;
        // For now, we only support single selection via selectedCharacterId
        // If multi-select is needed in the future, this would need to be an array
        return 1;
    }, [selectedCharacterId]);

    const isAtLimit = maxReferenceImages !== null && maxReferenceImages !== undefined && selectedCount >= maxReferenceImages;

    return (
        <div className="space-y-3">
            <div className="flex flex-col space-y-1">
                <span className="text-sm font-medium leading-none">角色一致性</span>
                <span className="text-[10px] text-muted-foreground">
                    {supportsReferenceImage
                        ? "选择参考角色以保持画面人物一致"
                        : "当前模型不支持参考图像，选择仅用于记录"}
                </span>
                {supportsReferenceImage && maxReferenceImages && (
                    <span className="text-[10px] text-muted-foreground">
                        当前模型最多支持 {maxReferenceImages} 个参考图像
                    </span>
                )}
            </div>

            <div className={maxReferenceImages === 1 ? "space-y-2" : "grid grid-cols-2 gap-2"}>
                {/* Empty/None Option */}
                <button
                    onClick={() => onSelect("")}
                    disabled={false}
                    className={`flex items-center justify-center p-2 rounded-lg border text-xs transition-colors ${!selectedCharacterId
                        ? "bg-primary/10 border-primary text-primary"
                        : "hover:bg-muted"
                        }`}
                >
                    <span className={!selectedCharacterId ? "font-medium" : ""}>不指定</span>
                </button>

                {characters.map(char => {
                    const getRefImageUrl = () => {
                        const f = char.defaultForm;
                        if (!f) return null;
                        return f.faceSheetImageUrl ||
                            f.threeViewImageUrl ||
                            f.actionPoseImageUrl ||
                            f.outfitDesignImageUrl ||
                            f.itemDesignImageUrl;
                    };
                    const refImageUrl = getRefImageUrl();
                    const imageUrl = refImageUrl || char.seriesCharacter?.imageUrl;
                    const isSelected = selectedCharacterId === char.id;
                    const isDisabled = !isSelected && isAtLimit && supportsReferenceImage;

                    return (
                        <button
                            key={char.id}
                            onClick={() => {
                                if (!isDisabled) {
                                    onSelect(char.id);
                                }
                            }}
                            disabled={isDisabled}
                            className={`flex items-center gap-2 p-2 rounded-lg border text-left transition-colors ${isSelected
                                ? "bg-primary/10 border-primary"
                                : isDisabled
                                    ? "opacity-50 cursor-not-allowed"
                                    : "hover:bg-muted"
                                }`}
                            title={isDisabled ? `已达到参考图像上限（${maxReferenceImages}个）` : undefined}
                        >
                            {imageUrl ? (
                                <div
                                    className="w-6 h-6 rounded-full bg-cover bg-center shrink-0 border"
                                    style={{ backgroundImage: `url(${imageUrl})` }}
                                />
                            ) : (
                                <div className="w-6 h-6 rounded-full bg-muted flex items-center justify-center shrink-0 text-[10px]">
                                    {char.name.charAt(0)}
                                </div>
                            )}
                            <div className="min-w-0">
                                <div className={`text-xs truncate ${isSelected ? "font-medium text-primary" : ""}`}>
                                    {char.name}
                                </div>
                            </div>
                        </button>
                    );
                })}
            </div>

            {isAtLimit && supportsReferenceImage && (
                <p className="text-[10px] text-amber-600 bg-amber-50 dark:bg-amber-950/30 dark:text-amber-400 p-2 rounded border border-amber-200 dark:border-amber-800">
                    已达到参考图像上限（{maxReferenceImages}个），请先取消选择其他角色
                </p>
            )}

            {characters.length === 0 && (
                <p className="text-[10px] text-amber-600 bg-amber-50 dark:bg-amber-950/30 dark:text-amber-400 p-2 rounded border border-amber-200 dark:border-amber-800">
                    当前剧集没有配置角色，请先在角色表中添加。
                </p>
            )}
        </div>
    );
}
