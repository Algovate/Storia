import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/Card";
import Image from "next/image";
import { Button } from "@/components/ui/Button";
import { Download, Play } from "lucide-react";
import { ModelDefinition } from "../types";

interface ResultsPanelProps {
    selectedModel: ModelDefinition | null;
    imageResult: { imageData: string; mimeType: string } | null;
    textResult: string | null;
    audioResult: { audioData: string; mimeType: string } | null;
    onDownloadImage: () => void;
    onDownloadAudio: () => void;
}

export function ResultsPanel({
    selectedModel,
    imageResult,
    textResult,
    audioResult,
    onDownloadImage,
    onDownloadAudio,
}: ResultsPanelProps) {
    const hasResults = imageResult || textResult || audioResult;

    if (!hasResults) {
        return (
            <Card className="shadow-sm h-full flex items-center justify-center">
                <CardContent className="text-center py-12">
                    <div className="mx-auto w-12 h-12 rounded-full bg-muted/50 flex items-center justify-center mb-3">
                        <Play className="h-6 w-6 text-muted-foreground/50" />
                    </div>
                    <h3 className="font-medium text-sm mb-1">Ready</h3>
                    <p className="text-xs text-muted-foreground">
                        {selectedModel ? "Click Generate" : "Select a model"}
                    </p>
                </CardContent>
            </Card>
        );
    }

    return (
        <Card className="shadow-sm h-full flex flex-col">
            <CardHeader className="pb-2 px-3 py-2 border-b">
                <div className="flex justify-between items-center">
                    <div>
                        <CardTitle className="text-xs">Output</CardTitle>
                        <CardDescription className="text-[10px]">
                            {selectedModel?.name} ({selectedModel?.provider})
                        </CardDescription>
                    </div>
                    {(imageResult || audioResult) && (
                        <Button
                            variant="outline"
                            size="sm"
                            className="h-7 text-[10px]"
                            onClick={imageResult ? onDownloadImage : onDownloadAudio}
                        >
                            <Download className="h-3 w-3 mr-1" />
                            Download
                        </Button>
                    )}
                </div>
            </CardHeader>
            <CardContent className="flex-1 overflow-y-auto p-3">
                {imageResult && (
                    <div className="rounded-lg overflow-hidden border bg-muted/30">
                        <Image
                            src={`data:${imageResult.mimeType};base64,${imageResult.imageData}`}
                            alt="Generated"
                            width={0}
                            height={0}
                            sizes="100vw"
                            className="w-full h-auto"
                            unoptimized
                        />
                    </div>
                )}

                {textResult && (
                    <div className="bg-muted/30 rounded-lg p-3 border">
                        <p className="whitespace-pre-wrap text-xs leading-relaxed">{textResult}</p>
                    </div>
                )}

                {audioResult && (
                    <div className="bg-muted/30 rounded-lg p-3 border">
                        <audio
                            controls
                            className="w-full"
                            src={`data:${audioResult.mimeType};base64,${audioResult.audioData}`}
                        />
                    </div>
                )}
            </CardContent>
        </Card>
    );
}
