import { FileText, Loader2, Plus, Trash2 } from "lucide-react";
import { Button } from "@/components/ui";
import { useState } from "react";

export interface StoryTemplate {
    id: string;
    name: string;
    description?: string | null;
    genre?: string | null;
    toneGuidance?: string | null;
}

interface SeriesTemplatesProps {
    templates: StoryTemplate[];
    onAddTemplate: (data: { name: string; genre: string; tone: string }) => void;
    onDeleteTemplate: (id: string) => void;
    isAdding: boolean;
    isDeletingId: string | null;
}

export function SeriesTemplates({ templates, onAddTemplate, onDeleteTemplate, isAdding, isDeletingId }: SeriesTemplatesProps) {
    const [name, setName] = useState("");
    const [genre, setGenre] = useState("");
    const [tone, setTone] = useState("");

    const handleAdd = () => {
        if (!name.trim()) return;
        onAddTemplate({ name, genre, tone });
        setName("");
        setGenre("");
        setTone("");
    };

    return (
        <div className="space-y-6">
            <div className="flex items-center justify-between">
                <div>
                    <h3 className="text-lg font-semibold">故事模板</h3>
                    <p className="text-sm text-muted-foreground">预设剧本结构、基调与禁忌 ({templates.length})</p>
                </div>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
                {/* Create Form */}
                <div className="p-5 rounded-xl border bg-card/50 space-y-4 h-fit">
                    <h4 className="font-medium text-sm flex items-center gap-2">
                        <Plus className="h-4 w-4" /> 新建模板
                    </h4>
                    <div className="space-y-3">
                        <input
                            type="text"
                            placeholder="模板名称 *"
                            value={name}
                            onChange={(e) => setName(e.target.value)}
                            className="w-full h-9 px-3 rounded-lg border border-input bg-background text-sm"
                        />
                        <input
                            type="text"
                            placeholder="类型（如：悬疑、喜剧）"
                            value={genre}
                            onChange={(e) => setGenre(e.target.value)}
                            className="w-full h-9 px-3 rounded-lg border border-input bg-background text-sm"
                        />
                        <input
                            type="text"
                            placeholder="基调（如：紧张、温馨）"
                            value={tone}
                            onChange={(e) => setTone(e.target.value)}
                            className="w-full h-9 px-3 rounded-lg border border-input bg-background text-sm"
                        />
                        <Button
                            size="sm"
                            onClick={handleAdd}
                            disabled={isAdding || !name.trim()}
                            className="w-full"
                        >
                            {isAdding ? <Loader2 className="h-3.5 w-3.5 animate-spin mr-1" /> : <Plus className="h-3.5 w-3.5 mr-1" />}
                            创建模板
                        </Button>
                    </div>
                </div>

                {/* List */}
                <div className="lg:col-span-2 space-y-3">
                    {templates.length === 0 ? (
                        <div className="text-center py-12 border-2 border-dashed rounded-xl bg-card/50">
                            <FileText className="h-8 w-8 text-muted-foreground mx-auto mb-3" />
                            <p className="text-muted-foreground font-medium">暂无故事模板</p>
                        </div>
                    ) : (
                        templates.map((template) => (
                            <div key={template.id} className="p-4 rounded-xl border bg-card flex items-start justify-between group hover:border-primary/30 transition-colors">
                                <div className="flex-1 min-w-0">
                                    <div className="flex items-center gap-2 mb-1">
                                        <h4 className="font-semibold text-sm">{template.name}</h4>
                                        {template.genre && (
                                            <span className="text-[10px] px-1.5 py-0.5 rounded-full bg-primary/10 text-primary">{template.genre}</span>
                                        )}
                                    </div>
                                    {template.toneGuidance && (
                                        <p className="text-xs text-muted-foreground mt-1">基调：{template.toneGuidance}</p>
                                    )}
                                </div>
                                <Button
                                    variant="ghost"
                                    size="icon"
                                    onClick={() => onDeleteTemplate(template.id)}
                                    disabled={isDeletingId === template.id}
                                    className="h-8 w-8 text-muted-foreground hover:text-destructive opacity-0 group-hover:opacity-100 transition-opacity"
                                >
                                    {isDeletingId === template.id ? (
                                        <Loader2 className="h-3.5 w-3.5 animate-spin" />
                                    ) : (
                                        <Trash2 className="h-3.5 w-3.5" />
                                    )}
                                </Button>
                            </div>
                        ))
                    )}
                </div>
            </div>
        </div>
    );
}
