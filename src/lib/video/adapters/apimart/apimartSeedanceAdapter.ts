/**
 * Apimart Doubao Seedance 1.5 Pro Adapter
 *
 * Integration with Apimart's Doubao Seedance 1.5 Pro video generation API.
 * 
 * API Reference: https://docs.apimart.ai/en/api-reference/videos/doubao-seedance-1-5-pro/generation.md
 */

import { registerAdapter } from '../index';
import { BaseApimartAdapter } from './baseAdapter';
import { VideoShotSpec } from '@/types/shotSpec';
import { getProvidersConfig } from '@/lib/config/loader';
import { toPublicUrl, isPublicUrl } from '../utils/publicUrl';
import { collectReferenceImageUrls } from '../utils/referenceInputs';

export class ApimartSeedanceAdapter extends BaseApimartAdapter {
    name = 'apimart-seedance';

    protected get config() {
        return getProvidersConfig().apimart?.seedance;
    }

    protected async buildPayload(spec: VideoShotSpec): Promise<any> {
        const { inputs, parameters } = spec;

        // Duration: 4-12s. Default 5.
        const requestedDuration = parameters.duration || 10;
        const duration = Math.min(Math.max(requestedDuration, 4), 12);

        // Resolution: 480p, 720p. 1.5 Pro max is 720p.
        // If user requested 1080p, downgrade to 720p.
        const resolution = '720p';

        const aspectRatio = parameters.aspectRatio || '16:9';
        const model = 'doubao-seedance-1-5-pro';

        const payload: any = {
            model: model,
            prompt: inputs.positivePrompt,
            duration: duration,
            resolution: resolution,
            aspect_ratio: aspectRatio,
            audio: false, // Default to silent for 1.5 Pro
        };

        const imageWithRoles: { url: string; role: string }[] = [];

        if (inputs.startImage) {
            const publicUrl = toPublicUrl(inputs.startImage);
            const url = (publicUrl && isPublicUrl(publicUrl)) ? publicUrl :
                (inputs.startImage.startsWith('http') || inputs.startImage.startsWith('data:')) ? inputs.startImage : null;

            if (url) {
                imageWithRoles.push({ url: url, role: 'first_frame' });
            }
        }

        if (inputs.endImage) {
            const publicUrl = toPublicUrl(inputs.endImage);
            const url = (publicUrl && isPublicUrl(publicUrl)) ? publicUrl :
                (inputs.endImage.startsWith('http') || inputs.endImage.startsWith('data:')) ? inputs.endImage : null;

            if (url) {
                imageWithRoles.push({ url: url, role: 'last_frame' });
            }
        }

        const extraRefs = collectReferenceImageUrls(inputs, { includeStartImage: false, limit: 5 });
        for (const refUrl of extraRefs) {
            if (!imageWithRoles.some((existing) => existing.url === refUrl)) {
                imageWithRoles.push({ url: refUrl, role: 'reference_image' });
            }
        }

        // If we have images, add to payload
        if (imageWithRoles.length > 0) {
            payload.image_with_roles = imageWithRoles;
        }

        return payload;
    }
}

// Register Adapter
registerAdapter('apimart-seedance', () => new ApimartSeedanceAdapter());
