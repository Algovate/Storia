import { Button } from "@/components/ui";
import { ArrowLeft, User } from "lucide-react";
import Image from "next/image";
import { cn } from "@/lib/infra/utils";
import { getRoleMeta, getGenderLabel, getAgeRangeLabel } from "@/components/shared/resource/character/constants";
import type { SeriesCharacter } from "@/types/episode";
import { getCharacterDisplayImage } from "@/lib/utils/characterImageUtils";

interface SeriesCharacterDetailSidebarProps {
    character: SeriesCharacter;
    onBack: () => void;
}

export function SeriesCharacterDetailSidebar({ character, onBack }: SeriesCharacterDetailSidebarProps) {
    const roleMeta = getRoleMeta(character.storyRole);

    const displayImage = getCharacterDisplayImage(character.forms);

    return (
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
                    {displayImage ? (
                        <Image
                            src={displayImage}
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
                        <div className="text-sm font-medium">{getGenderLabel(character.gender)}</div>
                    </div>
                    <div className="p-2 rounded-lg bg-card/50 border border-border/50">
                        <div className="text-[10px] text-muted-foreground">年龄</div>
                        <div className="text-sm font-medium">{getAgeRangeLabel(character.ageRange)}</div>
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
    );
}
