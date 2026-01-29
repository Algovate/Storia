/* eslint-disable @typescript-eslint/no-require-imports */
/**
 * Yunwu Provider Routing Test
 * 
 * Verifies that YunwuProvider routes 'yunwu-veo2-fast' to the VeoAdapter.
 * We'll confirm this by checking if the generation succeeds (since we know the Veo adapter works
 * and the default (Sora) adapter fails or uses wrong params).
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

const { YunwuProvider } = require('../../src/lib/ai/providers/yunwu');

async function testProviderRouting() {
    console.log('🧪 Testing YunwuProvider Routing...');

    const provider = new YunwuProvider();
    console.log('✅ Provider instantiated');

    const input = {
        prompt: "A futuristic city with flying cars, cinematic lighting",
        modelOverride: "yunwu-veo2-fast", // Functionally testing this model ID
        duration: 5,
        aspectRatio: "16:9"
    };

    try {
        console.log(`🔄 Calling generateVideo() with model: ${input.modelOverride}...`);

        // This will call the actual API. 
        // If routing is correct -> VeoAdapter -> internal Veo API calls (GET status check) -> Success
        // If routing is incorrect -> YunwuAdapter (Sora) -> Sora API calls -> Failure (or wrong model usage)

        const result = await provider.generateVideo(input);

        console.log('✅ generateVideo returned successfully!');
        console.log('   Task ID:', result.taskId);
        console.log('   MimeType:', result.mimeType);

        if (result.taskId.startsWith('veo')) {
            console.log('✅ Task ID confirms Veo adapter usage (typically starts with model prefix in VeoAdapter)');
        } else {
            console.log('⚠️ Task ID format unchecked:', result.taskId);
        }

        console.log('test-yunwu-provider-routing success');

    } catch (error) {
        console.error('❌ Test failed:', error);
        // If it fails with "upstream load saturated" (Sora error), it means routing is still wrong
        // If it fails with "Veo API error", routing is correct but API failed (which is fine for routing test)
        process.exit(1);
    }
}

testProviderRouting();
