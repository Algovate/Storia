import { useState, useEffect } from "react";
import { AudioDirectorSegment } from "@/types/audioDirectorPlan";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";
import { Label } from "@/components/ui/Label";
import { Slider } from "@/components/ui/slider";
import { X, Trash2 } from "lucide-react";
import { Card } from "@/components/ui/card";

interface AudioSegmentEditorProps {
    segment: AudioDirectorSegment;
    onUpdate: (segmentId: string, updates: Partial<AudioDirectorSegment>) => void;
    onDelete?: (segmentId: string) => void;
    onClose: () => void;
}

export function AudioSegmentEditor({
    segment,
    onUpdate,
    onDelete,
    onClose
}: AudioSegmentEditorProps) {
    const [mood, setMood] = useState(segment.mood);
    const [energy, setEnergy] = useState(segment.energy);
    const [bpmRange, setBpmRange] = useState<[number, number]>(segment.bpmRange);

    // Sync from props if external change
    useEffect(() => {
        setMood(segment.mood);
        setEnergy(segment.energy);
        setBpmRange(segment.bpmRange);
    }, [segment]);

    const handleSave = () => {
        onUpdate(segment.segmentId, {
            mood,
            energy,
            bpmRange
        });
        onClose();
    };

    return (
        <Card className="w-[320px] p-4 flex flex-col gap-4 shadow-lg border-border/60 bg-background/95 backdrop-blur-sm">
            <div className="flex items-center justify-between border-b pb-2 mb-2">
                <span className="font-medium text-sm">编辑 BGM 片段</span>
                <Button variant="ghost" size="icon" className="h-6 w-6" onClick={onClose}>
                    <X className="h-4 w-4" />
                </Button>
            </div>

            <div className="space-y-3">
                <div className="space-y-1.5">
                    <Label className="text-xs">Mood (氛围)</Label>
                    <Input
                        value={mood}
                        onChange={(e) => setMood(e.target.value)}
                        className="h-8 text-sm"
                        placeholder="e.g. Cinematic, Happy"
                    />
                </div>

                <div className="space-y-1.5">
                    <div className="flex justify-between items-center">
                        <Label className="text-xs">Energy (能量)</Label>
                        <span className="text-[10px] text-muted-foreground">{energy.toFixed(1)}</span>
                    </div>
                    <Slider
                        value={[energy]}
                        max={1}
                        step={0.1}
                        onValueChange={([v]) => setEnergy(v)}
                        className="py-1"
                    />
                </div>

                <div className="space-y-1.5">
                    <Label className="text-xs">BPM Range (速度)</Label>
                    <div className="flex items-center gap-2">
                        <Input
                            type="number"
                            value={bpmRange[0]}
                            onChange={(e) => setBpmRange([parseInt(e.target.value) || 0, bpmRange[1]])}
                            className="h-8 text-sm w-full"
                        />
                        <span className="text-muted-foreground">-</span>
                        <Input
                            type="number"
                            value={bpmRange[1]}
                            onChange={(e) => setBpmRange([bpmRange[0], parseInt(e.target.value) || 0])}
                            className="h-8 text-sm w-full"
                        />
                    </div>
                </div>
            </div>

            <div className="flex items-center justify-between pt-2 border-t mt-2">
                {onDelete && (
                    <Button
                        variant="ghost"
                        size="sm"
                        className="h-7 text-destructive hover:text-destructive hover:bg-destructive/10 px-2"
                        onClick={() => {
                            onDelete(segment.segmentId);
                            onClose();
                        }}
                    >
                        <Trash2 className="h-3.5 w-3.5 mr-1.5" />
                        删除
                    </Button>
                )}

                <div className="flex items-center gap-2 ml-auto">
                    <Button variant="outline" size="sm" className="h-7 text-xs" onClick={onClose}>
                        取消
                    </Button>
                    <Button size="sm" className="h-7 text-xs" onClick={handleSave}>
                        保存
                    </Button>
                </div>
            </div>
        </Card>
    );
}
