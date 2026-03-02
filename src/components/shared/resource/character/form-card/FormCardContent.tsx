import type { BaseCharacterForm, FormReferenceImages } from "@/types/episode";
import { ViewModeContent } from "./ViewModeContent";
import { EditModeContent } from "./EditModeContent";

interface FormCardContentProps {
    form: BaseCharacterForm;
    formData: {
        appearance: string;
        clothing: string;
        colors: string;
        personality: string;
    };
    onFormDataChange: (updates: Partial<{ appearance: string; clothing: string; colors: string; personality: string }>) => void;
    isEditing: boolean;
    isGenerating: boolean;
    generatedPrompt: string | null;
    onClearPrompt: () => void;
    onGenerate: (isDryRun: boolean) => void;
    episodeId?: string;
    characterId?: string;
    baseApiUrl: string;
    onImageUpdate: (images: FormReferenceImages) => void;
    readOnly?: boolean;
}

export function FormCardContent(props: FormCardContentProps) {
    if (props.isEditing) {
        return <EditModeContent {...props} />;
    }

    return <ViewModeContent form={props.form} formData={props.formData} />;
}
