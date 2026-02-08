"use client";

import { useState } from "react";
import { Button } from "@/components/ui/Button";
import { FileDown } from "lucide-react";
import { CharacterImportExport } from "@/components/character/CharacterImportExport";

interface ImportExportPanelProps {
    type: "episode" | "series";
    id: string;
    onRefresh?: () => void;
}

/**
 * Reusable import/export panel component for character libraries
 */
export function ImportExportPanel({ type, id, onRefresh }: ImportExportPanelProps) {
    const [showImportExport, setShowImportExport] = useState(false);

    return (
        <>
            {/* Toggle Button */}
            <div className="flex justify-end px-4 pt-4">
                <Button
                    size="sm"
                    variant="outline"
                    onClick={() => setShowImportExport(!showImportExport)}
                >
                    <FileDown className="mr-2 h-3 w-3" />
                    {showImportExport ? "隐藏" : "显示"}导入/导出
                </Button>
            </div>

            {/* Panel */}
            {showImportExport && (
                <div className="mx-4 border rounded-lg p-4 bg-muted/30">
                    <CharacterImportExport
                        type={type}
                        id={id}
                        onImportComplete={() => {
                            setShowImportExport(false);
                            onRefresh?.();
                        }}
                        onExportComplete={() => {
                            // Keep panel open to show success
                        }}
                    />
                </div>
            )}
        </>
    );
}
