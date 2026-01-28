/**
 * Apimart Veo 3 Adapter
 *
 * Integration with Apimart's Veo 3 video generation API.
 * 
 * API Reference: https://docs.apimart.ai/en/api-reference/videos/veo3/generation.md
 */

import { registerAdapter } from '../index';
import { BaseApimartAdapter } from './baseAdapter';
import { VideoShotSpec } from '@/types/shotSpec';
import { getProvidersConfig } from '@/lib/config/loader';
import { toPublicUrl, isPublicUrl } from '../gptproto/utils';

export class ApimartVeo3Adapter extends BaseApimartAdapter {
    name = 'apimart-veo3';

    protected get config() {
        return getProvidersConfig().apimart?.veo3;
    }

    protected async buildPayload(spec: VideoShotSpec): Promise<any> {
        const { inputs, parameters } = spec;

        // Duration: fixed at 8s
        const duration = 8;

        // Resolution: default 720p
        const resolution = parameters.resolution || '720p';

        const aspectRatio = parameters.aspectRatio || '16:9';

        // Prepare image URL
        const imageUrls: string[] = [];
        if (inputs.startImage) {
            const publicUrl = toPublicUrl(inputs.startImage);
            if (publicUrl && isPublicUrl(publicUrl)) {
                imageUrls.push(publicUrl);
            } else {
                console.warn(`[Apimart Veo3] Warning: Image path '${inputs.startImage}' is not a public URL. Apimart requires public URLs.`);
                if (inputs.startImage.startsWith('http') || inputs.startImage.startsWith('data:')) {
                    imageUrls.push(inputs.startImage);
                }
            }
        }

        // Determine Model
        const isI2V = imageUrls.length > 0;
        const model = 'veo3.1-fast';

        return {
            model: model,
            prompt: inputs.positivePrompt,
            duration: duration,
            aspect_ratio: aspectRatio,
            resolution: resolution,
            image_urls: isI2V ? imageUrls : undefined,
            generation_type: isI2V ? 'reference' : undefined,
            enable_gif: false,
        };
    }
}

// Register Adapter
registerAdapter('apimart-veo3', () => new ApimartVeo3Adapter());
