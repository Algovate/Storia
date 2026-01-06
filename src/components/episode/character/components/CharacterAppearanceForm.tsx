import { Input, Textarea } from "@/components/ui";

interface CharacterAppearanceFormProps {
    appearance: string;
    clothing: string;
    colors: string;
    gender: string;
    ageRange: string;
    onChange: (field: string, value: string) => void;
}

export function CharacterAppearanceForm({
    appearance,
    clothing,
    colors,
    gender,
    ageRange,
    onChange
}: CharacterAppearanceFormProps) {
    return (
        <div className="space-y-3">
            <div>
                <label className="text-[10px] font-medium text-muted-foreground uppercase tracking-wider">外貌</label>
                <Textarea
                    value={appearance}
                    onChange={(e) => onChange("appearance", e.target.value)}
                    className="min-h-[60px] text-sm mt-1 resize-none"
                />
            </div>
            <div>
                <label className="text-[10px] font-medium text-muted-foreground uppercase tracking-wider">服装</label>
                <Input
                    value={clothing}
                    onChange={(e) => onChange("clothing", e.target.value)}
                    className="h-8 text-sm mt-1"
                />
            </div>
            <div>
                <label className="text-[10px] font-medium text-muted-foreground uppercase tracking-wider">配色</label>
                <Input
                    value={colors}
                    onChange={(e) => onChange("colors", e.target.value)}
                    className="h-8 text-sm mt-1"
                    placeholder="如: 蓝色, 白色"
                />
            </div>
            <div>
                <label className="text-[10px] font-medium text-muted-foreground uppercase tracking-wider">性别</label>
                <select
                    value={gender}
                    onChange={(e) => onChange("gender", e.target.value)}
                    className="flex h-8 w-full items-center justify-between rounded-md border border-input bg-background px-3 py-2 text-sm ring-offset-background placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-ring focus:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50 mt-1"
                >
                    <option value="">未设置</option>
                    <option value="male">男</option>
                    <option value="female">女</option>
                    <option value="other">其他</option>
                </select>
            </div>
            <div>
                <label className="text-[10px] font-medium text-muted-foreground uppercase tracking-wider">年龄感</label>
                <select
                    value={ageRange}
                    onChange={(e) => onChange("ageRange", e.target.value)}
                    className="flex h-8 w-full items-center justify-between rounded-md border border-input bg-background px-3 py-2 text-sm ring-offset-background placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-ring focus:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50 mt-1"
                >
                    <option value="">未设置</option>
                    <option value="child">儿童</option>
                    <option value="teen">青少年</option>
                    <option value="adult">成人</option>
                    <option value="elder">老年</option>
                </select>
            </div>
        </div>
    );
}
