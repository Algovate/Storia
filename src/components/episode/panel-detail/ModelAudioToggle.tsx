import { Switch } from "@/components/ui";

interface ModelAudioToggleProps {
    enabled: boolean;
    onChange: (enabled: boolean) => void;
}

export function ModelAudioToggle({ enabled, onChange }: ModelAudioToggleProps) {
    return (
        <div className="flex items-center justify-between space-x-2">
            <div className="flex flex-col space-y-1">
                <span className="text-sm font-medium leading-none">环境音效</span>
                <span className="text-[10px] text-muted-foreground">
                    由 Seedance 模型生成画面音效
                </span>
            </div>
            <Switch checked={enabled} onCheckedChange={onChange} />
        </div>
    );
}
