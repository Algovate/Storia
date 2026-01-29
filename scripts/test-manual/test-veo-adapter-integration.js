/* eslint-disable @typescript-eslint/no-require-imports */
/**
 * Veo Adapter Integration Test
 * 
 * Verifies that the refactored Veo adapter works correctly with the YunwuClient.
 * This runs the actual adapter code (client.ts + veoAdapter.ts) against the real API.
 */

// Mock browser environment for adapter (since it uses fetch)
global.fetch = require('node-fetch');
// Mock process.env for adapter
require('dotenv').config();

// We need to use ts-node to run this, or compile it. 
// Easier to create a JS script that requires the TS files using ts-node/register if available, 
// or simpler: just use the existing test script which tests the API, 
// BUT we want to test the *class* integration. 
// Since the project is TS, running a TS script might be tricky without setup.
// Let's make a JS driver that registers ts-node.

require('ts-node').register({
    transpileOnly: true,
    compilerOptions: {
        module: 'commonjs',
        moduleResolution: 'node',
        esModuleInterop: true,
        resolveJsonModule: true
    }
});

// Register tsconfig-paths to handle @/ aliases
const tsConfig = require('../../tsconfig.json');
const path = require('path');
require('tsconfig-paths').register({
    baseUrl: path.resolve(__dirname, '../../'),
    paths: tsConfig.compilerOptions.paths
});

// Now we can import the TS adapter
const { createVeoAdapter } = require('../../src/lib/video/adapters/yunwu/veoAdapter');

async function testAdapter() {
    console.log('🧪 Testing Veo Adapter Integration...');

    // 1. Create Adapter
    const adapter = createVeoAdapter('yunwu-veo2-fast');
    console.log('✅ Adapter created:', adapter.name);

    // 2. Mock Spec
    const spec = {
        inputs: {
            positivePrompt: "A futuristic city with flying cars, cinematic lighting",
        },
        parameters: {
            aspectRatio: "16:9"
        }
    };

    try {
        // 3. Generate
        console.log('🔄 Calling generate()...');
        const result = await adapter.generate(spec);

        if (!result.success) {
            console.error('❌ Generation failed:', result.error);
            process.exit(1);
        }

        console.log('✅ Generation successful!');
        console.log('   Task ID:', result.taskId);
        console.log('   Metadata:', result.metadata);

        // 4. Check Status
        console.log('🔄 Calling checkStatus()...');
        const status = await adapter.checkStatus(result.taskId);
        console.log('✅ Status check successful!');
        console.log('   Status:', status.status);

        console.log('test-veo-adapter-integration success');

    } catch (error) {
        console.error('❌ Test failed with exception:', error);
        process.exit(1);
    }
}

testAdapter();
