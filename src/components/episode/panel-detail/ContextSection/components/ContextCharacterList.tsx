import Image from "next/image";
import { cn } from "@/lib/infra/utils";
import type { CharacterInfo } from "../hooks/useContextHelpers";

interface ContextCharacterListProps {
    matchedCharacters: CharacterInfo[];
    onInspectCharacter?: (characterId: string) => void;
}

export function ContextCharacterList({
    matchedCharacters,
    onInspectCharacter
}: ContextCharacterListProps) {
    return (
        <div className="flex flex-wrap gap-2">
            {matchedCharacters.length > 0 ? (
                matchedCharacters.map((char, i) => (
                    <div
                        key={i}
                        className={cn(
                            "flex items-center gap-2 pr-3 pl-1 py-1 rounded-full border bg-background/50 transition-all",
                            char.isMain ? "border-emerald-500/30 bg-emerald-500/5" : "border-border/50",
                            !!char.id && "cursor-pointer hover:bg-muted hover:border-border"
                        )}
                        onClick={() => char.id && onInspectCharacter?.(char.id)}
                    >
                        <div className="relative h-6 w-6 rounded-full overflow-hidden bg-muted flex items-center justify-center shrink-0 border border-border/20">
                            {char.imageUrl ? (
                                <Image src={char.imageUrl} alt={char.name} fill className="object-cover" />
                            ) : (
                                <span className="text-[9px] font-bold text-muted-foreground">
                                    {char.name.charAt(0)}
                                </span>
                            )}
                        </div>
                        <span className="text-xs font-medium text-foreground/90">{char.name}</span>
                    </div>
                ))
            ) : (
                <div className="text-xs text-muted-foreground italic pl-1">未指定角色</div>
            )}
        </div>
    );
}
