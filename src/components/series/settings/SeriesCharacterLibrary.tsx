import { Users, Loader2, Plus, ChevronRight } from "lucide-react";
import { Button, Card, CardContent } from "@/components/ui";
import type { SeriesCharacter } from "@/types/project";
import { useState } from "react";

interface SeriesCharacterLibraryProps {
    characters: SeriesCharacter[];
    onAddCharacter: (name: string) => void;
    isAdding: boolean;
    onSelect: (id: string) => void;
}

export function SeriesCharacterLibrary({ characters, onAddCharacter, isAdding, onSelect }: SeriesCharacterLibraryProps) {
    const [name, setName] = useState("");

    const handleAdd = () => {
        if (!name.trim()) return;
        onAddCharacter(name);
        setName("");
    };

    return (
        <div className="space-y-6">
            <div className="flex items-center justify-between">
                <div>
                    <h3 className="text-lg font-semibold">系列角色库</h3>
                    <p className="text-sm text-muted-foreground">创建并管理系列常驻角色 ({characters.length})</p>
                </div>
                <div className="flex gap-2">
                    <input
                        type="text"
                        placeholder="输入角色名称..."
                        value={name}
                        onChange={(e) => setName(e.target.value)}
                        onKeyDown={(e) => e.key === "Enter" && handleAdd()}
                        className="w-48 h-9 px-3 rounded-lg border border-input bg-background text-sm focus:w-64 transition-all"
                    />
                    <Button onClick={handleAdd} disabled={isAdding || !name.trim()} size="sm">
                        {isAdding ? <Loader2 className="h-4 w-4 animate-spin" /> : <Plus className="h-4 w-4" />}
                        添加角色
                    </Button>
                </div>
            </div>

            {characters.length === 0 ? (
                <div className="text-center py-12 border-2 border-dashed rounded-xl bg-card/50">
                    <Users className="h-8 w-8 text-muted-foreground mx-auto mb-3" />
                    <p className="text-muted-foreground font-medium">暂无系列角色</p>
                    <p className="text-xs text-muted-foreground/60 mt-1">添加角色后，它们将自动同步到关联项目中。</p>
                </div>
            ) : (
                <div className="grid grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
                    {characters.map((char) => (
                        <Card
                            key={char.id}
                            className="group cursor-pointer hover:border-primary/50 transition-all hover:shadow-md"
                            onClick={() => onSelect(char.id)}
                        >
                            <CardContent className="p-3 flex items-center gap-3">
                                <div className="w-12 h-12 rounded-lg bg-muted flex-shrink-0 overflow-hidden relative">
                                    {char.imageUrl ? (
                                        <img src={char.thumbnailUrl || char.imageUrl} alt={char.name} className="w-full h-full object-cover" />
                                    ) : (
                                        <div className="w-full h-full flex items-center justify-center bg-primary/10 text-primary">
                                            <Users className="h-5 w-5" />
                                        </div>
                                    )}
                                </div>
                                <div className="flex-1 min-w-0">
                                    <h4 className="font-medium truncate text-sm group-hover:text-primary transition-colors">{char.name}</h4>
                                    <p className="text-xs text-muted-foreground truncate mt-0.5">{char.storyRole || char.profession || "未设定角色"}</p>
                                </div>
                                <ChevronRight className="h-4 w-4 text-muted-foreground opacity-0 group-hover:opacity-100 transition-opacity" />
                            </CardContent>
                        </Card>
                    ))}
                </div>
            )}
        </div>
    );
}
