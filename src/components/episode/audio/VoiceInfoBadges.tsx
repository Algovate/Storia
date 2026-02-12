import { Badge } from "@/components/ui/Badge";
import { Mic } from "lucide-react";
import { MINIMAX_VOICES, DEFAULT_MINIMAX_VOICE } from "@/lib/adapters/tts/minimaxVoices";
import { VOLCENGINE_VOICES } from "@/lib/adapters/tts/volcengineVoices";
import type { VoiceConfig } from "@/types/episode";

interface VoiceInfoBadgesProps {
    voiceConfig?: VoiceConfig | null;
    className?: string;
}

export function VoiceInfoBadges({ voiceConfig, className }: VoiceInfoBadgesProps) {
    if (!voiceConfig?.voiceId) return null;

    const { voiceId, timbre, speed, emotionVariation } = voiceConfig;

    // Resolve display name
    let lookupId = voiceId;
    if (voiceId === 'default' || voiceId === 'speech-01') {
        lookupId = DEFAULT_MINIMAX_VOICE;
    }

    // Check both registries
    const voiceInfo = MINIMAX_VOICES.find(v => v.id === lookupId) || VOLCENGINE_VOICES.find(v => v.id === lookupId || v.voiceType === lookupId);
    const voiceDisplayName = voiceInfo?.name || (voiceId === 'default' ? '默认' : (voiceId.includes('_') ? voiceId.split('_').pop() : voiceId.slice(0, 4))) || '';

    // Helper for param labels
    const getParamLabel = (key: string, value: any) => {
        if (key === 'timbre') return value === 'thick' ? '厚重' : (value === 'light' ? '轻柔' : value);
        if (key === 'speed') return value === 'fast' ? '快' : (value === 'slow' ? '慢' : '正常');
        if (key === 'emotionVariation') return value ? '情感丰富' : '情感稳定';
        return value;
    };

    return (
        <div className={`flex items-center gap-1 opacity-80 scale-95 origin-left ${className || ''}`}>
            <Badge variant="secondary" className="text-[10px] h-5 px-1.5 font-normal text-muted-foreground/80 gap-1 border-primary/20 bg-primary/5 shadow-sm" title={voiceId}>
                <Mic className="w-2.5 h-2.5" />
                {voiceDisplayName}
            </Badge>
            {timbre && (
                <Badge variant="outline" className="text-[9px] h-5 px-1.5 font-normal text-muted-foreground/60 leading-none">
                    {getParamLabel('timbre', timbre)}
                </Badge>
            )}
            {speed && speed !== 'normal' && (
                <Badge variant="outline" className="text-[9px] h-5 px-1.5 font-normal text-muted-foreground/60 leading-none">
                    {getParamLabel('speed', speed)}
                </Badge>
            )}
            {emotionVariation !== undefined && (
                <span className="text-[9px] text-muted-foreground/40 ml-0.5" title="情感变化">
                    {emotionVariation ? '✨' : '平稳'}
                </span>
            )}
        </div>
    );
}
