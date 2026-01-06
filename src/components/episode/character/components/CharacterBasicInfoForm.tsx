import { Input, Textarea } from "@/components/ui";

interface CharacterBasicInfoFormProps {
    name: string;
    description: string;
    onNameChange: (value: string) => void;
    onDescriptionChange: (value: string) => void;
}

export function CharacterBasicInfoForm({
    name,
    description,
    onNameChange,
    onDescriptionChange
}: CharacterBasicInfoFormProps) {
    return (
        <div className="space-y-3">
            <div>
                <label className="text-[10px] font-medium text-muted-foreground uppercase tracking-wider">名称</label>
                <Input
                    value={name}
                    onChange={(e) => onNameChange(e.target.value)}
                    className="h-8 text-sm mt-1"
                />
            </div>
            <div>
                <label className="text-[10px] font-medium text-muted-foreground uppercase tracking-wider">简介</label>
                <Textarea
                    value={description}
                    onChange={(e) => onDescriptionChange(e.target.value)}
                    className="min-h-[60px] text-sm mt-1 resize-none"
                />
            </div>
        </div>
    );
}
