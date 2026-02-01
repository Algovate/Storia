/**
 * Example: How to integrate CharacterImportExport component
 *
 * This shows how to add import/export functionality to your character management pages
 */

"use client";

import { CharacterImportExport } from "@/components/character/CharacterImportExport";
import { useState } from "react";
import { Button } from "@/components/ui/Button";
import { FileDown } from "lucide-react";

// Example 1: Add to Episode Character Page
export function EpisodeCharacterPageExample({ episodeId }: { episodeId: string }) {
  const [showImportExport, setShowImportExport] = useState(false);
  const [selectedCharacterIds, setSelectedCharacterIds] = useState<string[]>([]);

  return (
    <div className="space-y-4">
      <div className="flex justify-between items-center">
        <h1>Episode Characters</h1>
        <Button onClick={() => setShowImportExport(!showImportExport)}>
          <FileDown className="mr-2 h-4 w-4" />
          Import/Export
        </Button>
      </div>

      {showImportExport && (
        <CharacterImportExport
          type="episode"
          id={episodeId}
          characterIds={selectedCharacterIds.length > 0 ? selectedCharacterIds : undefined}
          onImportComplete={() => {
            // Refresh character list
            console.log("Import completed, refreshing...");
            window.location.reload();
          }}
          onExportComplete={(url) => {
            console.log("Export completed:", url);
          }}
        />
      )}

      {/* Your existing character list/grid */}
      <div>
        {/* Character cards with selection checkboxes */}
      </div>
    </div>
  );
}

// Example 2: Add to Series Character Library
export function SeriesCharacterLibraryExample({ seriesId }: { seriesId: string }) {
  return (
    <div className="space-y-6">
      <h1>Series Character Library</h1>

      {/* Import/Export Section */}
      <CharacterImportExport
        type="series"
        id={seriesId}
        onImportComplete={() => {
          // Refresh character library
          window.location.reload();
        }}
      />

      {/* Your existing character library */}
      <div>
        {/* Character list */}
      </div>
    </div>
  );
}

// Example 3: Add as a Dialog/Modal
export function CharacterImportExportDialog({
  open,
  onClose,
  type,
  id,
}: {
  open: boolean;
  onClose: () => void;
  type: "episode" | "series";
  id: string;
}) {
  if (!open) return null;

  return (
    <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50">
      <div className="bg-white dark:bg-gray-800 rounded-lg p-6 max-w-2xl w-full mx-4 max-h-[90vh] overflow-y-auto">
        <div className="flex justify-between items-center mb-4">
          <h2 className="text-xl font-bold">Character Import/Export</h2>
          <button onClick={onClose} className="text-gray-500 hover:text-gray-700">
            ✕
          </button>
        </div>

        <CharacterImportExport
          type={type}
          id={id}
          onImportComplete={() => {
            onClose();
            window.location.reload();
          }}
          onExportComplete={() => {
            // Keep dialog open to show success message
          }}
        />
      </div>
    </div>
  );
}
