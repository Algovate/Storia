import { Image as ImageIcon } from "lucide-react";
import type { BaseCharacterForm } from "@/types/episode";
import { ColorDisplay } from "../ColorDisplay";

interface ViewModeContentProps {
    form: BaseCharacterForm;
    formData: {
        appearance: string;
        clothing: string;
        colors: string;
    };
}

export function ViewModeContent({ form, formData }: ViewModeContentProps) {
    return (
        <div className="text-xs text-muted-foreground space-y-1 pt-2 border-t">
            <div><span className="font-medium">外貌：</span>{formData.appearance || "未填写"}</div>
            <div><span className="font-medium">服装：</span>{formData.clothing || "未填写"}</div>
            <div><span className="font-medium">服装：</span>{formData.clothing || "未填写"}</div>
            <div>
                <span className="font-medium">颜色：</span>
                <ColorDisplay colors={formData.colors} />
            </div>
            {(() => {
                const count = [
                    form.faceSheetImageUrl,
                    form.threeViewImageUrl,
                    form.itemDesignImageUrl,
                    form.actionPoseImageUrl,
                    form.outfitDesignImageUrl
                ].filter(Boolean).length;

                return count > 0 && (
                    <div className="flex items-center gap-1 mt-2">
                        <ImageIcon className="h-3 w-3" />
                        <span>{count} 张参考图</span>
                    </div>
                );
            })()}
        </div>
    );
}
