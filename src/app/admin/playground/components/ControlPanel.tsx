import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/Card";
import { Button } from "@/components/ui/Button";
import { Play, Loader2, AlertCircle } from "lucide-react";
import { ModelDefinition } from "../types";
import { ImageControls } from "./ImageControls";
import { TextControls } from "./TextControls";
import { TTSControls } from "./TTSControls";

interface ControlPanelProps {
    selectedModel: ModelDefinition | null;
    isGenerating: boolean;
    error: string | null;
    imagePrompt: string;
    setImagePrompt: (value: string) => void;
    aspectRatio: string;
    setAspectRatio: (value: string) => void;
    textPrompt: string;
    setTextPrompt: (value: string) => void;
    temperature: number;
    setTemperature: (value: number) => void;
    maxTokens: number;
    setMaxTokens: (value: number) => void;
    ttsText: string;
    setTtsText: (value: string) => void;
    voiceId: string;
    setVoiceId: (value: string) => void;
    onGenerate: () => void;
}

export function ControlPanel(props: ControlPanelProps) {
    const { selectedModel, isGenerating, error, onGenerate } = props;

    return (
        <div className="flex flex-col gap-2 h-full">
            <Card className="shadow-sm flex-1 flex flex-col">
                <CardHeader className="pb-2 px-3 py-2">
                    <CardTitle className="text-xs">Parameters</CardTitle>
                    <CardDescription className="text-[10px]">Configure generation</CardDescription>
                </CardHeader>
                <CardContent className="flex-1 overflow-y-auto px-3 pb-3 space-y-3">
                    {selectedModel?.type === "image" && (
                        <ImageControls
                            prompt={props.imagePrompt}
                            setPrompt={props.setImagePrompt}
                            aspectRatio={props.aspectRatio}
                            setAspectRatio={props.setAspectRatio}
                        />
                    )}

                    {selectedModel?.type === "text" && (
                        <TextControls
                            prompt={props.textPrompt}
                            setPrompt={props.setTextPrompt}
                            temperature={props.temperature}
                            setTemperature={props.setTemperature}
                            maxTokens={props.maxTokens}
                            setMaxTokens={props.setMaxTokens}
                            maxOutputTokens={selectedModel.detailedCapabilities?.maxOutputTokens}
                        />
                    )}

                    {selectedModel?.type === "tts" && (
                        <TTSControls
                            text={props.ttsText}
                            setText={props.setTtsText}
                            voiceId={props.voiceId}
                            setVoiceId={props.setVoiceId}
                        />
                    )}

                    {!selectedModel && (
                        <div className="text-center py-8 text-muted-foreground">
                            <Play className="h-8 w-8 mx-auto mb-2 opacity-20" />
                            <p className="text-xs">Select a model</p>
                        </div>
                    )}
                </CardContent>
            </Card>

            {selectedModel && (
                <Button
                    onClick={onGenerate}
                    disabled={isGenerating}
                    size="sm"
                    className="w-full h-9 text-xs font-medium shadow-sm"
                >
                    {isGenerating ? (
                        <>
                            <Loader2 className="h-4 w-4 mr-1.5 animate-spin" />
                            Generating...
                        </>
                    ) : (
                        <>
                            <Play className="h-4 w-4 mr-1.5" />
                            Generate
                        </>
                    )}
                </Button>
            )}

            {error && (
                <Card className="border-destructive/50 bg-destructive/5">
                    <CardContent className="pt-2 pb-2 px-3">
                        <div className="flex items-start gap-2">
                            <AlertCircle className="h-4 w-4 text-destructive flex-shrink-0 mt-0.5" />
                            <div className="flex-1">
                                <h4 className="font-medium text-xs text-destructive mb-0.5">Failed</h4>
                                <p className="text-[10px] text-destructive/90">{error}</p>
                            </div>
                        </div>
                    </CardContent>
                </Card>
            )}
        </div>
    );
}
