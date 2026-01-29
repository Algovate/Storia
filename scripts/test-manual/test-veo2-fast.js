/* eslint-disable @typescript-eslint/no-require-imports */
/**
 * Yunwu Veo 2 Fast Test Script
 * 
 * Usage: node test-veo2-fast.js [image-path-or-url]
 * 
 * Note: Image is optional. If not provided, it will run in Text-to-Video mode.
 */

require('dotenv').config();
const https = require('https');
const fs = require('fs');
const path = require('path');

// 配置
const API_KEY = process.env.YUNWU_API_KEY;
const API_URL = 'https://yunwu.ai/v1/video/create';
const STATUS_URL = 'https://yunwu.ai/v1/video/query';

if (!API_KEY) {
    console.error('❌ Error: YUNWU_API_KEY environment variable not set');
    console.error('   Please set it in your .env file or export it:');
    console.error('   export YUNWU_API_KEY="your-api-key"');
    process.exit(1);
}

// 解析命令行参数
const args = process.argv.slice(2);
const imageInput = args.find(arg => !arg.startsWith('--'));

// 测试参数
const TEST_PROMPT = '一只可爱的猫在草地上奔跑，电影质感，高清晰度';
const TEST_CONFIG = {
    model: 'veo2-fast',
    enhance_prompt: true
};

console.log('='.repeat(60));
console.log('🎬 Yunwu Veo 2 Fast Test');
console.log('='.repeat(60));
console.log('Model:', TEST_CONFIG.model);
console.log('Mode:', imageInput ? 'Image-to-Video (I2V)' : 'Text-to-Video (T2V)');
if (imageInput) {
    console.log('Image:', imageInput);
}
console.log('Prompt:', TEST_PROMPT);
console.log('='.repeat(60));
console.log('');

// 处理图像输入
async function prepareImage(input) {
    if (!input) return null;

    // HTTP(S) URL
    if (input.startsWith('http://') || input.startsWith('https://')) {
        console.log('📎 Using image URL:', input);
        return input;
    }

    // 本地文件
    if (fs.existsSync(input)) {
        console.log('📁 Loading local image:', input);
        const imageBuffer = fs.readFileSync(input);
        const base64 = imageBuffer.toString('base64');
        const ext = path.extname(input).toLowerCase();

        let mimeType = 'image/jpeg';
        if (ext === '.png') mimeType = 'image/png';
        else if (ext === '.webp') mimeType = 'image/webp';

        const dataUrl = `data:${mimeType};base64,${base64}`;
        console.log('   Converted to base64 data URL');
        console.log('   Size:', (base64.length / 1024).toFixed(2), 'KB');
        return dataUrl;
    }

    throw new Error(`Image not found: ${input}`);
}

// 发送请求
async function sendVideoRequest() {
    const images = [];
    if (imageInput) {
        const img = await prepareImage(imageInput);
        if (img) images.push(img);
    }

    const payload = {
        model: TEST_CONFIG.model,
        prompt: TEST_PROMPT,
        enhance_prompt: TEST_CONFIG.enhance_prompt,
    };

    if (images.length > 0) {
        payload.images = images;
    }

    console.log('');
    console.log('📤 Request Body (truncated):');
    const displayBody = { ...payload };
    if (displayBody.images) {
        displayBody.images = displayBody.images.map(img =>
            img.length > 100 ? `${img.substring(0, 50)}... [${(img.length / 1024).toFixed(2)} KB]` : img
        );
    }
    console.log(JSON.stringify(displayBody, null, 2));
    console.log('');

    return new Promise((resolve, reject) => {
        const postData = JSON.stringify(payload);
        const url = new URL(API_URL);

        const options = {
            hostname: url.hostname,
            path: url.pathname,
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
                'Authorization': `Bearer ${API_KEY}`,
                'Content-Length': Buffer.byteLength(postData),
            },
            timeout: 60000,
        };

        console.log('🔄 Sending generation request...');
        const req = https.request(options, (res) => {
            let data = '';
            res.on('data', chunk => data += chunk);

            res.on('end', () => {
                try {
                    const response = JSON.parse(data);

                    if (res.statusCode !== 200) {
                        console.error('❌ Request failed:', JSON.stringify(response, null, 2));
                        reject(new Error(`API Error: ${res.statusCode} - ${JSON.stringify(response)}`));
                        return;
                    }

                    console.log('✅ Request successful!');
                    console.log('   Task ID:', response.id);
                    console.log('   Initial Status:', response.status);
                    resolve(response.id);
                } catch (error) {
                    console.error('❌ Parse error:', error);
                    console.error('Raw response:', data);
                    reject(error);
                }
            });
        });

        req.on('error', (e) => {
            console.error('❌ Network error:', e);
            reject(e);
        });

        req.write(postData);
        req.end();
    });
}

// 查询状态
async function checkStatus(taskId) {
    return new Promise((resolve, reject) => {
        const url = new URL(STATUS_URL);
        url.searchParams.append('id', taskId);

        const options = {
            hostname: url.hostname,
            path: `${url.pathname}${url.search}`,
            method: 'GET',
            headers: {
                'Content-Type': 'application/json',
                'Authorization': `Bearer ${API_KEY}`,
            },
            timeout: 30000,
        };

        const req = https.request(options, (res) => {
            let data = '';
            res.on('data', chunk => data += chunk);

            res.on('end', () => {
                try {
                    if (res.statusCode !== 200) {
                        console.log(`Debug: Status check failed with ${res.statusCode}`);
                        console.log(`Debug: Response body: ${data}`);
                        reject(new Error(`Status check failed: ${res.statusCode}`));
                        return;
                    }
                    const response = JSON.parse(data);
                    resolve(response);
                } catch (error) {
                    reject(error);
                }
            });
        });

        req.on('error', reject);
        req.end();
    });
}

// 轮询
async function pollTask(taskId) {
    console.log('');
    console.log('⏳ Polling for completion...');

    const maxPolls = 60;
    const interval = 2000;

    for (let i = 0; i < maxPolls; i++) {
        await new Promise(r => setTimeout(r, interval));

        try {
            const result = await checkStatus(taskId);
            const status = result.status || result.state;

            process.stdout.write(`\r   Poll ${i + 1}/${maxPolls}: ${status}   `);

            if (status === 'success' || status === 'succeeded' || status === 'completed') {
                console.log('\n');
                console.log('✅ Generation completed!');
                console.log('📥 Result:', JSON.stringify(result, null, 2));

                const videoUrl = result.video_url || result.video || result.output;
                if (videoUrl) {
                    console.log('🎥 Video URL:', videoUrl);
                } else {
                    console.log('⚠️ No video URL found in success response');
                }
                return;
            }

            if (status === 'failed' || status === 'error') {
                console.log('\n');
                console.error('❌ Task failed:', result.error || result.fail_reason || 'Unknown error');
                return;
            }
        } catch (error) {
            console.log('\n');
            console.error('⚠️ Poll error (retrying):', error.message);
        }
    }

    console.error('\n❌ Polling timed out');
}

// 运行
async function run() {
    try {
        const taskId = await sendVideoRequest();
        if (taskId) {
            await pollTask(taskId);
        }
    } catch (error) {
        console.error('\n❌ Test execution failed:', error.message);
    }
}

run();
