
import { useState } from "react";
import {
    Dialog,
    DialogContent,
    DialogDescription,
    DialogFooter,
    DialogHeader,
    DialogTitle,
    Button,
    Label,
} from "@/components/ui";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { Switch } from "@/components/ui/switch";
import { Clapperboard, FileJson, FileArchive } from "lucide-react";
import { cn } from "@/lib/infra/utils";

export type VideoExportMode = 'omni_ref';

interface VideoAssetsExportModalProps {
    open: boolean;
    onOpenChange: (open: boolean) => void;
    onExport: (mode: VideoExportMode, jsonOnly: boolean) => void;
}

export function VideoAssetsExportModal({ open, onOpenChange, onExport }: VideoAssetsExportModalProps) {
    const [mode, setMode] = useState<VideoExportMode>('omni_ref');
    const [jsonOnly, setJsonOnly] = useState(false);

    const handleExport = () => {
        onExport(mode, jsonOnly);
        onOpenChange(false);
    };

    return (
        <Dialog open={open} onOpenChange={onOpenChange} className="sm:max-w-[800px]">
            <DialogContent>
                <DialogHeader>
                    <DialogTitle className="flex items-center gap-2">
                        <Clapperboard className="w-5 h-5 text-primary" />
                        导出视频生成资产
                    </DialogTitle>
                    <DialogDescription>
                        选择导出模式以适配不同的视频生成工作流 (Jimeng, Kling, Sora等)。
                    </DialogDescription>
                </DialogHeader>

                <div className="grid gap-6 py-4">
                    {/* Mode Selection */}
                    <div className="space-y-3">
                        <Label className="text-base font-medium">导出模式</Label>
                        <RadioGroup value={mode} onValueChange={(v) => setMode(v as VideoExportMode)} className="grid grid-cols-1 gap-3">
                            {/* Mode 4: Omni Reference (Default & Only Option) */}
                            <div className="flex items-start space-x-3 space-y-0 rounded-md border p-3 bg-accent/20 border-primary/20">
                                <RadioGroupItem value="omni_ref" id="omni_ref" className="mt-1" />
                                <div className="grid gap-1.5">
                                    <Label htmlFor="omni_ref" className="font-semibold">
                                        全能参考模式 (Omni Reference)
                                    </Label>
                                    <p className="text-sm text-muted-foreground">
                                        包含首尾帧、风格参考、角色参考。适合最高可控性的商业制作。
                                    </p>
                                </div>
                            </div>
                        </RadioGroup>
                    </div>

                    {/* Output Format Selection */}
                    <div className="space-y-3">
                        <Label className="text-base font-medium">文件格式</Label>
                        <RadioGroup value={jsonOnly ? "json" : "zip"} onValueChange={(v) => setJsonOnly(v === "json")} className="grid grid-cols-2 gap-3">
                            {/* ZIP Option */}
                            <div
                                className={cn(
                                    "flex items-start space-x-3 space-y-0 rounded-md border p-3 cursor-pointer hover:bg-accent/50",
                                    !jsonOnly && "border-primary bg-primary/5"
                                )}
                                onClick={() => setJsonOnly(false)}
                            >
                                <RadioGroupItem value="zip" id="fmt_zip" className="mt-1" />
                                <div className="grid gap-1 min-w-0">
                                    <Label htmlFor="fmt_zip" className="font-semibold cursor-pointer flex items-center gap-1.5">
                                        <FileArchive className="w-4 h-4" />
                                        ZIP 压缩包
                                    </Label>
                                    <p className="text-xs text-muted-foreground leading-snug">
                                        包含 Prompt 文本、参考图文件和目录结构。适合直接使用。
                                    </p>
                                </div>
                            </div>

                            {/* JSON Option */}
                            <div
                                className={cn(
                                    "flex items-start space-x-3 space-y-0 rounded-md border p-3 cursor-pointer hover:bg-accent/50",
                                    jsonOnly && "border-primary bg-primary/5"
                                )}
                                onClick={() => setJsonOnly(true)}
                            >
                                <RadioGroupItem value="json" id="fmt_json" className="mt-1" />
                                <div className="grid gap-1 min-w-0">
                                    <Label htmlFor="fmt_json" className="font-semibold cursor-pointer flex items-center gap-1.5">
                                        <FileJson className="w-4 h-4" />
                                        JSON 数据
                                    </Label>
                                    <p className="text-xs text-muted-foreground leading-snug">
                                        仅包含元数据和链接。生成速度极快，适合脚本处理。
                                    </p>
                                </div>
                            </div>
                        </RadioGroup>
                    </div>
                </div>

                <DialogFooter>
                    <Button variant="outline" onClick={() => onOpenChange(false)}>
                        取消
                    </Button>
                    <Button onClick={handleExport} className="gap-2">
                        {jsonOnly ? <FileJson className="w-4 h-4" /> : <FileArchive className="w-4 h-4" />}
                        {jsonOnly ? "导出 JSON" : "导出 ZIP 包"}
                    </Button>
                </DialogFooter>
            </DialogContent>
        </Dialog>
    );
}
