/* eslint-disable @typescript-eslint/no-require-imports */
/**
 * Debug VeoAdapter Status Parsing
 * 
 * Tests how VeoAdapter maps the status of a known completed task.
 */

require('ts-node').register({
    transpileOnly: true,
    compilerOptions: {
        module: 'commonjs',
        moduleResolution: 'node',
        esModuleInterop: true,
        resolveJsonModule: true
    }
});

const tsConfig = require('../../tsconfig.json');
const path = require('path');
require('tsconfig-paths').register({
    baseUrl: path.resolve(__dirname, '../../'),
    paths: tsConfig.compilerOptions.paths
});

const { createVeoAdapter } = require('../../src/lib/video/adapters/yunwu/veoAdapter');

async function debugStatus() {
    const adapter = createVeoAdapter('yunwu-veo2-fast');

    // Using the ID from the logs provided by user which is COMPLETED
    const taskId = 'veo2-fast:1769671194-QP4vo9u0WD';
    console.log(`🔍 Checking status via ADAPTER for: ${taskId}`);

    try {
        const status = await adapter.checkStatus(taskId);
        console.log('📄 Adapter Status Result:', JSON.stringify(status, null, 2));

        // UI expects: status === 'completed' && (videoUrl || assetUrl)
        if (status.status === 'completed' && (status.assetUrl || status.videoUrl)) {
            console.log('✅ Adapter correctly returns "completed" AND "assetUrl/videoUrl"');
        } else {
            console.error('❌ UI Loop Risk: Status is', status.status, 'but url might be missing. Keys:', Object.keys(status));
        }

    } catch (error) {
        console.error('❌ Error checking status:', error);
    }
}

debugStatus();
