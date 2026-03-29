/**
 * Apimart Doubao Seedance 1.0 Pro Adapter
 *
 * Integration with Apimart's Doubao Seedance 1.0 Pro video generation API.
 * 
 * API Reference: https://docs.apimart.ai/en/api-reference/videos/doubao/generation.md
 */

import { registerAdapter } from '../index';
import { BaseApimartAdapter } from './baseAdapter';
import { VideoShotSpec } from '@/types/shotSpec';
import { getProvidersConfig } from '@/lib/config/loader';
import { toPublicUrl, isPublicUrl } from '../utils/publicUrl';
import { collectReferenceImageUrls } from '../utils/referenceInputs';

export class ApimartDoubaoAdapter extends BaseApimartAdapter {
    name = 'apimart-doubao';

    protected get config() {
        return getProvidersConfig().apimart?.doubao;
    }

    protected async buildPayload(spec: VideoShotSpec): Promise<any> {
        const { inputs, parameters } = spec;

        // Duration: 2-12s. Default 5.
        const requestedDuration = parameters.duration || 10;
        const duration = Math.min(Math.max(requestedDuration, 2), 12);

        // Resolution: 480p, 720p, 1080p
        // Constraint: 1080p does NOT support reference images (image_with_roles: reference)
        // But we can check inputs for characterReferenceUrl
        let resolution = parameters.resolution || '1080p';

        // If we have a reference image, we MUST downgrade 1080p to 720p
        if (inputs.characterReferenceUrl && resolution === '1080p') {
            resolution = '720p';
            console.log('[Apimart Doubao] Downgrading 1080p to 720p due to reference image constraint');
        }

        const aspectRatio = parameters.aspectRatio || '16:9';
        // Use quality model for best features (last frame support)
        const model = 'doubao-seedance-1-0-pro-quality';

        const payload: any = {
            model: model,
            prompt: inputs.positivePrompt,
            duration: duration,
            resolution: resolution,
            aspect_ratio: aspectRatio,
            // Seedance 1.0 does NOT support 'audio' param
        };

        // Image Inputs Construction
        // first_frame, last_frame, reference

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

        if (inputs.characterReferenceUrl) {
            const publicUrl = toPublicUrl(inputs.characterReferenceUrl);
            const url = (publicUrl && isPublicUrl(publicUrl)) ? publicUrl :
                (inputs.characterReferenceUrl.startsWith('http') || inputs.characterReferenceUrl.startsWith('data:')) ? inputs.characterReferenceUrl : null;

            if (url) {
                imageWithRoles.push({ url: url, role: 'reference' }); // Note: 1.0 uses 'reference', 1.5 uses 'reference_image'
            }
        }

        const extraRefs = collectReferenceImageUrls(inputs, { includeStartImage: false, limit: 5 });
        for (const refUrl of extraRefs) {
            if (!imageWithRoles.some((existing) => existing.url === refUrl)) {
                imageWithRoles.push({ url: refUrl, role: 'reference' });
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
registerAdapter('apimart-doubao', () => new ApimartDoubaoAdapter());
