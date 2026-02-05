/**
 * Apimart Wan 2.6 Adapter
 *
 * Integration with Apimart's Wan 2.6 video generation API.
 * 
 * API Reference: https://docs.apimart.ai/en/api-reference/videos/wan2.6/generation.md
 */

import { registerAdapter } from '../index';
import { BaseApimartAdapter } from './baseAdapter';
import { VideoShotSpec } from '@/types/shotSpec';
import { getProvidersConfig } from '@/lib/config/loader';
import { toPublicUrl, isPublicUrl } from '../gptproto/utils';

export class ApimartWan26Adapter extends BaseApimartAdapter {
    name = 'apimart-wan2.6';

    protected get config() {
        return getProvidersConfig().apimart?.['wan2.6'];
    }

    protected async buildPayload(spec: VideoShotSpec): Promise<any> {
        const { inputs, parameters } = spec;

        // Snap duration to 5, 10, or 15
        const requestedDuration = parameters.duration || 10;
        let duration = 5;
        if (requestedDuration >= 15) duration = 15;
        else if (requestedDuration >= 10) duration = 10;
        else duration = 5;

        // Prepare image URL
        const imageUrls: string[] = [];
        if (inputs.startImage) {
            const publicUrl = toPublicUrl(inputs.startImage);
            if (publicUrl && isPublicUrl(publicUrl)) {
                imageUrls.push(publicUrl);
            } else {
                console.warn(`[Apimart Wan2.6] Warning: Image path '${inputs.startImage}' is not a public URL. Apimart requires public URLs.`);
                if (inputs.startImage.startsWith('http') || inputs.startImage.startsWith('data:')) {
                    imageUrls.push(inputs.startImage);
                }
            }
        }

        // I2V vs T2V
        const isI2V = imageUrls.length > 0;
        const aspectRatio = parameters.aspectRatio || '16:9';
        const resolution = parameters.resolution || '720p';

        const payload: any = {
            model: 'wan2.6',
            duration: duration,
            resolution: resolution,
            image_urls: isI2V ? imageUrls : undefined,
            prompt: inputs.positivePrompt,
            negative_prompt: inputs.negativePrompt,
            audio: true, // Auto-generate audio if supported
        };

        // Aspect ratio not supported in I2V mode (inferred from image)
        if (!isI2V) {
            payload.aspect_ratio = aspectRatio;
        }

        return payload;
    }
}

// Register Adapter
registerAdapter('apimart-wan2.6', () => new ApimartWan26Adapter());
