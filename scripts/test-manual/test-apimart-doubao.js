/* eslint-disable @typescript-eslint/no-require-imports */
/**
 * Apimart Doubao Seedance 1.0 Pro Video Generation Test Script
 * 
 * Usage: node test-apimart-doubao.js [image-url]
 */

require('dotenv').config();
const https = require('https');

// Configuration
const API_KEY = process.env.APIMART_API_KEY;
const API_HOST = 'api.apimart.ai';
const API_PATH = '/v1/videos/generations';

if (!API_KEY) {
    console.error('❌ Error: APIMART_API_KEY environment variable not set');
    process.exit(1);
}

// Get image URL from command line
const imageInput = process.argv[2];

// Test Config
const TEST_CONFIG = {
    model: 'doubao-seedance-1-0-pro-quality',
    duration: 5,
    resolution: '1080p',
    prompt: 'A cyberpunk city street at night with neon lights reflecting in puddles, atmospheric fog',
    aspect_ratio: '16:9',
};

console.log('='.repeat(60));
console.log('🎬 Apimart Doubao Seedance 1.0 Pro Test');
console.log('='.repeat(60));
console.log('Model:', TEST_CONFIG.model);
console.log('Duration:', TEST_CONFIG.duration);
console.log('Prompt:', TEST_CONFIG.prompt);
if (imageInput) console.log('Image:', imageInput);
console.log('='.repeat(60));
console.log('');

async function sendRequest() {
    const payload = {
        model: TEST_CONFIG.model,
        prompt: TEST_CONFIG.prompt,
        duration: TEST_CONFIG.duration,
        resolution: TEST_CONFIG.resolution,
        aspect_ratio: TEST_CONFIG.aspect_ratio,
    };

    if (imageInput) {
        payload.image_with_roles = [
            { url: imageInput, role: 'first_frame' }
        ];
        // If using reference (first_frame is okay), 1080p should work unless spec says otherwise?
        // Doubao 1.0 spec says: "1080p Limitation: When using reference images (role: reference), 1080p resolution is not supported"
        // first_frame is usually fine.
    }

    console.log('📤 Request Payload:');
    console.log(JSON.stringify(payload, null, 2));
    console.log('');

    const postData = JSON.stringify(payload);

    const options = {
        hostname: API_HOST,
        path: API_PATH,
        method: 'POST',
        headers: {
            'Content-Type': 'application/json',
            'Authorization': `Bearer ${API_KEY}`,
            'Content-Length': Buffer.byteLength(postData),
        },
    };

    return new Promise((resolve, reject) => {
        const req = https.request(options, (res) => {
            console.log(`✅ Request sent. Status: ${res.statusCode}`);
            let data = '';
            res.on('data', chunk => data += chunk);
            res.on('end', () => {
                try {
                    console.log('📥 Response:', data);
                    const response = JSON.parse(data);

                    if (res.statusCode === 200 && response.data && response.data[0] && response.data[0].task_id) {
                        const taskData = response.data[0];
                        console.log(`✅ Task ID: ${taskData.task_id}`);
                        resolve(taskData.task_id);
                    } else if (res.statusCode === 402) {
                        console.error('❌ Error: Insufficient Balance');
                        reject(new Error('Insufficient Balance'));
                    } else {
                        reject(new Error(`API Error: ${data}`));
                    }
                } catch (e) {
                    reject(e);
                }
            });
        });

        req.on('error', reject);
        req.write(postData);
        req.end();
    });
}

function pollStatus(taskId) {
    return new Promise((resolve, reject) => {
        const options = {
            hostname: API_HOST,
            path: `${API_PATH}/${taskId}`,
            method: 'GET',
            headers: {
                'Authorization': `Bearer ${API_KEY}`,
            },
        };

        const req = https.request(options, (res) => {
            let data = '';
            res.on('data', chunk => data += chunk);
            res.on('end', () => {
                try {
                    const response = JSON.parse(data);
                    resolve(response);
                } catch (e) {
                    reject(e);
                }
            });
        });
        req.on('error', reject);
        req.end();
    });
}

async function runTest() {
    try {
        const taskId = await sendRequest();

        console.log('');
        console.log('⏳ Polling status...');

        const maxPolls = 60;
        const interval = 2000;

        for (let i = 0; i < maxPolls; i++) {
            await new Promise(r => setTimeout(r, interval));

            try {
                const result = await pollStatus(taskId);
                const data = result.data;

                if (!data) {
                    console.log(`⚠️ Poll ${i + 1}: Invalid response format`);
                    continue;
                }

                process.stdout.write(`\r   Poll ${i + 1}/${maxPolls}: ${data.status}`);

                if (data.status === 'succeeded') {
                    console.log('\n\n✅ Success!');
                    console.log('🎥 Video URL:', data.output?.video_url);
                    return;
                } else if (data.status === 'failed') {
                    console.log('\n\n❌ Failed:', data.error);
                    return;
                }
            } catch (e) {
                console.log(`\n⚠️ Poll error: ${e.message}`);
            }
        }

        console.log('\n❌ Timeout polling status');

    } catch (error) {
        console.error('\n❌ Test failed:', error.message);
    }
}

runTest();
