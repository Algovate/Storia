import type { Character } from "@/types/episode";

interface CharacterPickerProps {
    characters: Character[];
    selectedCharacterId?: string;
    onSelect: (characterId: string) => void;
}

export function CharacterPicker({ characters, selectedCharacterId, onSelect }: CharacterPickerProps) {
    return (
        <div className="space-y-3">
            <div className="flex flex-col space-y-1">
                <span className="text-sm font-medium leading-none">角色一致性</span>
                <span className="text-[10px] text-muted-foreground">
                    选择参考角色以保持画面人物一致
                </span>
            </div>

            <div className="grid grid-cols-2 gap-2">
                {/* Empty/None Option */}
                <button
                    onClick={() => onSelect("")}
                    className={`flex items-center justify-center p-2 rounded-lg border text-xs transition-colors ${!selectedCharacterId
                        ? "bg-primary/10 border-primary text-primary"
                        : "hover:bg-muted"
                        }`}
                >
                    <span className={!selectedCharacterId ? "font-medium" : ""}>不指定</span>
                </button>

                {characters.map(char => {
                    const refImage = char.referenceImages?.find(img => img.isConfirmed && img.imageType === 'portrait')
                        || char.referenceImages?.find(img => img.isConfirmed)
                        || char.referenceImages?.[0];
                    const imageUrl = refImage?.imageUrl || char.seriesCharacter?.imageUrl;
                    const isSelected = selectedCharacterId === char.id;

                    return (
                        <button
                            key={char.id}
                            onClick={() => onSelect(char.id)}
                            className={`flex items-center gap-2 p-2 rounded-lg border text-left transition-colors ${isSelected
                                ? "bg-primary/10 border-primary"
                                : "hover:bg-muted"
                                }`}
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

            {characters.length === 0 && (
                <p className="text-[10px] text-amber-600 bg-amber-50 p-2 rounded">
                    当前剧集没有配置角色，请先在角色表中添加。
                </p>
            )}
        </div>
    );
}
