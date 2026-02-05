/**
 * Apimart Hailuo Adapter
 *
 * Integration with Apimart's MiniMax-Hailuo-02 video generation API.
 * 
 * API Reference: https://docs.apimart.ai/en/api-reference/videos/minimax-hailuo/generation.md
 */

import { registerAdapter } from '../index';
import { BaseApimartAdapter } from './baseAdapter';
import { VideoShotSpec } from '@/types/shotSpec';
import { getProvidersConfig } from '@/lib/config/loader';
import { toPublicUrl, isPublicUrl } from '../gptproto/utils';

export class ApimartHailuoAdapter extends BaseApimartAdapter {
    name = 'apimart-hailuo';

    protected get config() {
        return getProvidersConfig().apimart?.hailuo;
    }

    protected async buildPayload(spec: VideoShotSpec): Promise<any> {
        const { inputs, parameters } = spec;

        // Duration: 5 or 10. Default 5.
        const requestedDuration = parameters.duration || 10;
        const duration = requestedDuration >= 10 ? 10 : 5;

        // Resolution: 768p (default), 512p, 1080p
        // Constraint: 1080p only supports 5s.
        let resolution = parameters.resolution || '768p';

        // Simple logic: if user wanted 1080p but 10s is requested, downgrade to 768p
        if (duration === 10 && resolution === '1080p') {
            resolution = '768p';
        }

        const model = 'MiniMax-Hailuo-02';

        const payload: any = {
            model: model,
            prompt: inputs.positivePrompt,
            duration: duration,
            resolution: resolution,
            prompt_optimizer: true,
        };

        // Image Inputs
        if (inputs.startImage) {
            const publicUrl = toPublicUrl(inputs.startImage);
            if (publicUrl && isPublicUrl(publicUrl)) {
                payload.first_frame_image = publicUrl;
            } else if (inputs.startImage.startsWith('http') || inputs.startImage.startsWith('data:')) {
                payload.first_frame_image = inputs.startImage;
            }
        }

        if (inputs.endImage) {
            const publicUrl = toPublicUrl(inputs.endImage);
            if (publicUrl && isPublicUrl(publicUrl)) {
                payload.last_frame_image = publicUrl;
            } else if (inputs.endImage.startsWith('http') || inputs.endImage.startsWith('data:')) {
                payload.last_frame_image = inputs.endImage;
            }
        }

        return payload;
    }
}

// Register Adapter
registerAdapter('apimart-hailuo', () => new ApimartHailuoAdapter());
