
import * as tencentcloud from "tencentcloud-sdk-nodejs";
import dotenv from "dotenv";

dotenv.config();

const VodClient = tencentcloud.vod.v20180717.Client;

// Define interfaces if not exported by SDK (or just use any for simplicity in this test script)
// The SDK usually exports types, but for a quick test script, we can rely on inference or simple objects.

async function main() {
    const secretId = process.env.TENCENT_SECRET_ID;
    const secretKey = process.env.TENCENT_SECRET_KEY;
    const appId = process.env.TENCENT_APP_ID; // Used for SubAppId if needed

    if (!secretId || !secretKey) {
        console.error("Error: TENCENT_SECRET_ID and TENCENT_SECRET_KEY must be set in environment variables.");
        process.exit(1);
    }

    const clientConfig = {
        credential: {
            secretId: secretId,
            secretKey: secretKey,
        },
        region: "", // Region is optional for some VOD interfaces, but good to specify if known. "ap-guangzhou" is common for VOD but global is often used.
        profile: {
            httpProfile: {
                // endpoint: "vod.tencentcloudapi.com",
                endpoint: "vod.ap-guangzhou.tencentcloudapi.com",
            },
        },
    };

    const client = new VodClient(clientConfig);

    const params = {
        SubAppId: appId ? parseInt(appId, 10) : 0, // 0 if not provided, though doc says it might be required for new users.
        ModelName: "GEM",
        ModelVersion: "2.5",
        Prompt: "A futuristic city with flying cars, cyberpunk style, high detail",
        EnhancePrompt: "Enabled",
        OutputConfig: {
            StorageMode: "Temporary", // Use temporary storage for testing to avoid VOD storage costs/clutter if possible
            AspectRatio: "16:9",
        },
        TasksPriority: 0,
    };

    // If you have a file to upload, you'd use FileInfos, but for text-to-image (implied by Prompt usage without files), we just use Prompt.
    // The doc says: "Prompt: 生成图片的提示词。FileInfos 为空时必填。" -> So we can do T2I.

    console.log("Creating AIGC Image Task with params:", JSON.stringify(params, null, 2));

    try {
        const data = await client.CreateAigcImageTask(params);
        console.log("Success! Response:");
        console.log(JSON.stringify(data, null, 2));

        const taskId = data.TaskId || "";
        console.log(`\nTask ID: ${taskId}`);
        console.log(`Request ID: ${data.RequestId}`);

        // Poll for result
        console.log("\nPolling for result...");
        let finished = false;
        let retries = 0;
        const maxRetries = 180; // ~30 minutes max

        while (!finished && retries < maxRetries) {
            const delay = retries === 0 ? 30000 : 10000;
            await new Promise(resolve => setTimeout(resolve, delay));

            try {
                const taskDetailResponse = await client.DescribeTaskDetail({ TaskId: taskId });
                const taskDetail = taskDetailResponse as any;

                // Debug logging
                console.log(`\n[${new Date().toISOString()}] Polling...`);
                const status = taskDetail.TaskStatus || taskDetail.Status;
                console.log("Current Status:", status);

                if (status === "FINISH" || status === "SUCCESS") {
                    finished = true;
                    console.log("\nTask Finished!");

                    // Check structure based on recent observation
                    if (taskDetail.AigcImageTask && taskDetail.AigcImageTask.Output && taskDetail.AigcImageTask.Output.FileInfos && taskDetail.AigcImageTask.Output.FileInfos[0]) {
                        console.log("Image URL:", taskDetail.AigcImageTask.Output.FileInfos[0].FileUrl);
                        console.log("Full Result:", JSON.stringify(taskDetail.AigcImageTask, null, 2));
                    } else if (taskDetail.AigcImageResult && taskDetail.AigcImageResult.ResultUrl) {
                        // Fallback
                        console.log("Image URL:", taskDetail.AigcImageResult.ResultUrl);
                    } else {
                        console.log("Task finished but no ResultUrl found in response.");
                        console.log("Response:", JSON.stringify(taskDetail, null, 2));
                    }
                } else if (taskDetail.TaskStatus === "FAIL" || taskDetail.TaskStatus === "ABORTED") {
                    finished = true;
                    console.error("\nTask Failed!");
                    console.error(`Error Code: ${taskDetail.ErrCode}`);
                    console.error(`Message: ${taskDetail.Message}`);
                } else {
                    process.stdout.write("."); // Progress indicator
                    retries++;
                }

            } catch (pollErr) {
                console.warn("\nError polling task status:", pollErr);
                retries++;
            }
        }

        if (!finished) {
            console.error("\nPolling timed out.");
        }

    } catch (err: any) {
        console.error("Error creating task:");
        console.error(err);
        if (err.code === "FailedOperation.InvalidVodUser") {
            console.error("\nTip: Make sure the VOD service is activated for this account.");
        }
    }
}

main();
