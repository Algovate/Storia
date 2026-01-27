import Image from "next/image";
import { X, ChevronLeft, ChevronRight } from "lucide-react";
import type { Character } from "@/types/episode";

interface CharacterImageModalProps {
    characters: Character[];
    currentCharacterId: string | null;
    onClose: () => void;
    onNavigate: (characterId: string) => void;
}

export function CharacterImageModal({
    characters,
    currentCharacterId,
    onClose,
    onNavigate,
}: CharacterImageModalProps) {
    if (!currentCharacterId) return null;

    const currentIndex = characters.findIndex((c) => c.id === currentCharacterId);
    const currentCharacter = characters[currentIndex];
    const hasPrev = currentIndex > 0;
    const hasNext = currentIndex < characters.length - 1;

    const getDisplayImage = () => {
        const f = currentCharacter?.defaultForm;
        if (!f) return null;
        return f.faceSheetImageUrl ||
            f.threeViewImageUrl ||
            f.actionPoseImageUrl ||
            f.outfitDesignImageUrl ||
            f.itemDesignImageUrl ||
            null;
    };

    const imageUrl = getDisplayImage();

    if (!imageUrl) return null;

    return (
        <div
            className="fixed inset-0 z-50 bg-black/90 backdrop-blur-sm flex items-center justify-center p-4"
            onClick={onClose}
        >
            <button
                onClick={onClose}
                className="absolute top-4 right-4 h-10 w-10 rounded-full bg-white/10 backdrop-blur-sm hover:bg-white/20 flex items-center justify-center transition-colors z-10"
            >
                <X className="h-5 w-5 text-white" />
            </button>
            <div className="relative w-full max-w-5xl h-[80vh]">
                <Image
                    src={imageUrl}
                    alt={currentCharacter.name}
                    fill
                    className="object-contain rounded-lg shadow-2xl"
                    sizes="90vw"
                    priority
                    onClick={(e) => e.stopPropagation()}
                />
                <div className="absolute bottom-4 left-1/2 -translate-x-1/2 bg-black/70 backdrop-blur-sm text-white px-4 py-2 rounded-lg text-sm z-10">
                    {currentCharacter.name} - {currentIndex + 1} / {characters.length}
                </div>
            </div>
            {hasPrev && (
                <button
                    onClick={(e) => {
                        e.stopPropagation();
                        onNavigate(characters[currentIndex - 1].id);
                    }}
                    className="absolute left-4 top-1/2 -translate-y-1/2 h-12 w-12 rounded-full bg-white/10 backdrop-blur-sm hover:bg-white/20 flex items-center justify-center transition-colors"
                >
                    <ChevronLeft className="h-6 w-6 text-white" />
                </button>
            )}
            {hasNext && (
                <button
                    onClick={(e) => {
                        e.stopPropagation();
                        onNavigate(characters[currentIndex + 1].id);
                    }}
                    className="absolute right-4 top-1/2 -translate-y-1/2 h-12 w-12 rounded-full bg-white/10 backdrop-blur-sm hover:bg-white/20 flex items-center justify-center transition-colors"
                >
                    <ChevronRight className="h-6 w-6 text-white" />
                </button>
            )}
        </div>
    );
}

