
import { VisualPropertiesSection } from "./edit-tab/VisualPropertiesSection";
import type { Panel } from "@/types/episode";

interface VisualTabProps {
    panel: Panel;
    onPanelChange: (field: string, value: string) => void;
}

export function VisualTab({
    panel,
    onPanelChange,
}: VisualTabProps) {
    return (
        <div className="space-y-3">
            <VisualPropertiesSection panel={panel} onPanelChange={onPanelChange} />
        </div>
    );
}
