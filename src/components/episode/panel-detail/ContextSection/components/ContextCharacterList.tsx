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
        <div className="flex gap-3 overflow-x-auto scrollbar-hide pb-1">
            {matchedCharacters.length > 0 ? (
                matchedCharacters.map((char, i) => (
                    <div
                        key={i}
                        className={cn(
                            "flex flex-col items-center gap-1.5 w-[106px] shrink-0",
                            !!char.id && "cursor-pointer group"
                        )}
                        onClick={() => char.id && onInspectCharacter?.(char.id)}
                    >
                        <div className={cn(
                            "relative h-[60px] w-[106px] rounded-md overflow-hidden bg-muted flex items-center justify-center shrink-0 border",
                            char.isMain ? "border-emerald-500 ring-1 ring-emerald-500/30" : "border-border/60",
                            "transition-all group-hover:border-foreground/40 group-hover:shadow-sm"
                        )}>
                            {char.imageUrl ? (
                                <Image src={char.imageUrl} alt={char.name} fill className="object-cover" />
                            ) : (
                                <span className="text-base font-bold text-muted-foreground/60">
                                    {char.name.charAt(0)}
                                </span>
                            )}
                        </div>
                        <span className="text-[10px] text-foreground/80 font-medium text-center leading-tight line-clamp-2 w-full px-0.5 group-hover:text-foreground">
                            {char.name}
                        </span>
                    </div>
                ))
            ) : (
                <div className="text-xs text-muted-foreground italic pl-1">未指定角色</div>
            )}
        </div>
    );
}
