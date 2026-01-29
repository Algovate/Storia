/* eslint-disable @typescript-eslint/no-require-imports */
/**
 * Wan 2.6 T2V (Text-to-Video) Test Script
 * 阿里云通义万相文本转视频测试脚本
 * 
 * Usage: node test-wan2.6-t2v.js
 */

require('dotenv').config();
const https = require('https');

// 配置
const API_KEY = process.env.ALIBABA_API_KEY;
const API_URL = 'https://dashscope.aliyuncs.com/api/v1/services/aigc/video-generation/video-synthesis';

if (!API_KEY) {
    console.error('❌ Error: ALIBABA_API_KEY environment variable not set');
    console.error('   Please set it in your .env file or export it:');
    console.error('   export ALIBABA_API_KEY="your-api-key"');
    process.exit(1);
}

// 测试参数
const TEST_PROMPT = '一只可爱的小猫在阳光下玩耍，镜头缓缓推进';
const TEST_CONFIG = {
    model: 'wan2.6-t2v',
    duration: 5,  // 5 seconds
    resolution: '720P',
    aspectRatio: '16:9'
};

console.log('='.repeat(60));
console.log('🎬 Wan 2.6 T2V (Text-to-Video) Test');
console.log('='.repeat(60));
console.log('Model:', TEST_CONFIG.model);
console.log('Prompt:', TEST_PROMPT);
console.log('Duration:', TEST_CONFIG.duration, 'seconds');
console.log('Resolution:', TEST_CONFIG.resolution);
console.log('Aspect Ratio:', TEST_CONFIG.aspectRatio);
console.log('='.repeat(60));
console.log('');

// 构建请求体
const requestBody = {
    model: TEST_CONFIG.model,
    input: {
        prompt: TEST_PROMPT,
    },
    parameters: {
        resolution: TEST_CONFIG.resolution,
        duration: TEST_CONFIG.duration,
        prompt_extend: true,
        watermark: false,
    },
};

console.log('📤 Request Body:');
console.log(JSON.stringify(requestBody, null, 2));
console.log('');

// 发送异步视频生成请求
async function sendVideoRequest() {
    return new Promise((resolve, reject) => {
        const postData = JSON.stringify(requestBody);

        const options = {
            hostname: 'dashscope.aliyuncs.com',
            port: 443,
            path: '/api/v1/services/aigc/video-generation/video-synthesis',
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
                'Authorization': `Bearer ${API_KEY}`,
                'X-DashScope-Async': 'enable',
                'Content-Length': Buffer.byteLength(postData),
            },
            timeout: 60000, // 60 seconds
        };

        console.log('🔄 Sending video generation request...');
        const startTime = Date.now();

        const req = https.request(options, (res) => {
            const elapsed = ((Date.now() - startTime) / 1000).toFixed(2);
            console.log(`✅ Request sent successfully (${elapsed}s)`);
            console.log(`   Status: ${res.statusCode}`);

            let data = '';
            res.on('data', (chunk) => {
                data += chunk;
            });

            res.on('end', () => {
                try {
                    const response = JSON.parse(data);
                    console.log('');
                    console.log('📥 Response:');
                    console.log(JSON.stringify(response, null, 2));
                    console.log('');

                    if (res.statusCode === 200 && response.output && response.output.task_id) {
                        console.log('✅ Task created successfully!');
                        console.log('   Task ID:', response.output.task_id);
                        console.log('   Status:', response.output.task_status);
                        resolve(response.output.task_id);
                    } else {
                        console.error('❌ Request failed:', response);
                        reject(new Error('Failed to create task'));
                    }
                } catch (error) {
                    console.error('❌ Failed to parse response:', error.message);
                    console.error('   Raw response:', data);
                    reject(error);
                }
            });
        });

        req.on('error', (error) => {
            const elapsed = ((Date.now() - startTime) / 1000).toFixed(2);
            console.error(`❌ Request failed after ${elapsed}s`);
            console.error(`   Error: ${error.message}`);
            console.error(`   Code: ${error.code || 'N/A'}`);
            reject(error);
        });

        req.on('timeout', () => {
            console.error('❌ Request timed out after 60 seconds');
            req.destroy();
            reject(new Error('Request timeout'));
        });

        req.write(postData);
        req.end();
    });
}

// 轮询任务状态
function pollTaskStatus(taskId) {
    return new Promise((resolve, reject) => {
        const options = {
            hostname: 'dashscope.aliyuncs.com',
            port: 443,
            path: `/api/v1/tasks/${taskId}`,
            method: 'GET',
            headers: {
                'Authorization': `Bearer ${API_KEY}`,
            },
            timeout: 30000,
        };

        const req = https.request(options, (res) => {
            let data = '';
            res.on('data', (chunk) => {
                data += chunk;
            });

            res.on('end', () => {
                try {
                    const response = JSON.parse(data);
                    resolve(response);
                } catch (error) {
                    reject(error);
                }
            });
        });

        req.on('error', reject);
        req.on('timeout', () => {
            req.destroy();
            reject(new Error('Poll timeout'));
        });

        req.end();
    });
}

// 主轮询循环
async function waitForCompletion(taskId) {
    console.log('');
    console.log('⏳ Polling for task completion...');
    console.log('   (This may take 1-3 minutes for video generation)');
    console.log('');

    const maxPolls = 120; // 最多轮询 120 次
    const pollInterval = 2000; // 每 2 秒轮询一次

    for (let i = 0; i < maxPolls; i++) {
        await new Promise(resolve => setTimeout(resolve, pollInterval));

        try {
            const result = await pollTaskStatus(taskId);
            const status = result.output.task_status;

            process.stdout.write(`\r   Poll ${i + 1}/${maxPolls}: ${status}...`);

            if (status === 'SUCCEEDED') {
                console.log('\n');
                console.log('✅ Video generation completed!');
                console.log('');
                console.log('📥 Final Result:');
                console.log(JSON.stringify(result, null, 2));
                console.log('');

                if (result.output.video_url) {
                    console.log('🎥 Video URL:', result.output.video_url);
                } else if (result.output.results && result.output.results.length > 0) {
                    console.log('🎥 Video URL:', result.output.results[0].url);
                } else {
                    console.log('⚠️  No video URL found in response');
                }

                console.log('');
                console.log('='.repeat(60));
                console.log('✅ Test completed successfully!');
                console.log('='.repeat(60));
                return;

            } else if (status === 'FAILED') {
                console.log('\n');
                console.error('❌ Video generation failed!');
                console.error('');
                console.error(JSON.stringify(result, null, 2));
                throw new Error('Task failed');
            }

            // PENDING or RUNNING - continue polling

        } catch (error) {
            console.log('\n');
            console.error('❌ Error polling task:', error.message);
            throw error;
        }
    }

    console.log('\n');
    console.error('❌ Task timed out after', (maxPolls * pollInterval / 1000), 'seconds');
    throw new Error('Task timeout');
}

// 执行测试
async function runTest() {
    try {
        const taskId = await sendVideoRequest();
        await waitForCompletion(taskId);
    } catch (error) {
        console.error('');
        console.error('❌ Test failed:', error.message);
        console.error('');

        if (error.message.includes('SSL') || error.message.includes('timeout')) {
            console.error('💡 Network issue detected. Try:');
            console.error('   1. Check your network connection');
            console.error('   2. Disable VPN if active');
            console.error('   3. Check firewall settings');
        }

        process.exit(1);
    }
}

// 开始测试
runTest();
