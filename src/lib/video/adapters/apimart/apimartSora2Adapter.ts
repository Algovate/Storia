/**
 * Apimart Sora 2 Adapter
 *
 * Integration with Apimart's Sora 2 video generation API.
 * 
 * API Reference: https://docs.apimart.ai/en/api-reference/videos/sora-2/generation.md
 */

import { registerAdapter } from '../index';
import { BaseApimartAdapter } from './baseAdapter';
import { VideoShotSpec } from '@/types/shotSpec';
import { getProvidersConfig } from '@/lib/config/loader';
import { toPublicUrl, isPublicUrl } from '../gptproto/utils';

export class ApimartSora2Adapter extends BaseApimartAdapter {
    name: string;
    private modelId: string;

    constructor(name: string = 'apimart-sora-2', modelId: string = 'sora-2') {
        super();
        this.name = name;
        this.modelId = modelId;
    }

    protected get config() {
        return getProvidersConfig().apimart?.sora2;
    }

    protected async buildPayload(spec: VideoShotSpec): Promise<any> {
        const { inputs, parameters } = spec;

        // Snap duration to 10 or 15
        const requestedDuration = parameters.duration || 10;
        const duration = requestedDuration > 12 ? 15 : 10;

        const aspectRatio = parameters.aspectRatio || '16:9';

        // Prepare image URL
        const imageUrls: string[] = [];
        if (inputs.startImage) {
            const publicUrl = toPublicUrl(inputs.startImage);
            if (publicUrl && isPublicUrl(publicUrl)) {
                imageUrls.push(publicUrl);
            } else {
                console.warn(`[Apimart] Warning: Image path '${inputs.startImage}' is not a public URL. Apimart requires public URLs.`);
                // Try usage of original string if it looks like a URL or Data URI
                if (inputs.startImage.startsWith('http') || inputs.startImage.startsWith('data:')) {
                    imageUrls.push(inputs.startImage);
                }
            }
        }

        return {
            model: this.modelId,
            prompt: inputs.positivePrompt,
            duration: duration,
            aspect_ratio: aspectRatio,
            image_urls: imageUrls.length > 0 ? imageUrls : undefined,
        };
    }
}

// Register Adapter
registerAdapter('apimart-sora-2', () => new ApimartSora2Adapter('apimart-sora-2', 'sora-2'));
registerAdapter('apimart-sora-2-vip', () => new ApimartSora2Adapter('apimart-sora-2-vip', 'sora-2-vip'));
