
import * as tencentcloud from "tencentcloud-sdk-nodejs";
import dotenv from "dotenv";

dotenv.config();

const VodClient = tencentcloud.vod.v20180717.Client;

async function main() {
    const secretId = process.env.TENCENT_SECRET_ID;
    const secretKey = process.env.TENCENT_SECRET_KEY;
    const appId = process.env.TENCENT_APP_ID;

    if (!secretId || !secretKey) {
        console.error("Error: TENCENT_SECRET_ID and TENCENT_SECRET_KEY must be set in environment variables.");
        process.exit(1);
    }

    const clientConfig = {
        credential: {
            secretId: secretId,
            secretKey: secretKey,
        },
        region: "",
        profile: {
            httpProfile: {
                // endpoint: "vod.tencentcloudapi.com",
                endpoint: "vod.ap-guangzhou.tencentcloudapi.com",
            },
        },
    };

    const client = new VodClient(clientConfig);

    // Params based on the user's example in docs/tencent/AIGC-VIDEO.md
    // They used GV 3.1-fast.
    const params = {
        SubAppId: appId ? parseInt(appId, 10) : 0,
        ModelName: "GV",
        ModelVersion: "3.1-fast",
        Prompt: "A futuristic city with flying cars, cyberpunk style, high detail", // Simple prompt for testing
        EnhancePrompt: "Enabled",
        OutputConfig: {
            StorageMode: "Temporary",
            AspectRatio: "16:9", // Changed to 16:9 as 9:16 is often for mobile, either is fine.
            AudioGeneration: "Enabled",
            PersonGeneration: "AllowAdult",
            InputComplianceCheck: "Enabled",
            OutputComplianceCheck: "Enabled"
        },
        TasksPriority: 0,
        // FileInfos: [] // Not providing files for T2V test
    };

    console.log("Creating AIGC Video Task with params:", JSON.stringify(params, null, 2));

    try {
        const data = await client.CreateAigcVideoTask(params);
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
                // Check if TaskStatus or Status exists
                const status = taskDetail.TaskStatus || taskDetail.Status;
                console.log("Current Status:", status);

                if (status === "FINISH" || status === "SUCCESS") {
                    finished = true;
                    console.log("\nTask Finished!");

                    // Check structure based on image script findings but adapted for video
                    // Assuming AigcVideoTask structure if present
                    if (taskDetail.AigcVideoTask && taskDetail.AigcVideoTask.Output && taskDetail.AigcVideoTask.Output.FileInfos && taskDetail.AigcVideoTask.Output.FileInfos[0]) {
                        console.log("Video URL:", taskDetail.AigcVideoTask.Output.FileInfos[0].FileUrl);
                        console.log("Full Result:", JSON.stringify(taskDetail.AigcVideoTask, null, 2));
                    } else if (taskDetail.AigcVideoResult && taskDetail.AigcVideoResult.ResultUrl) {
                        // Fallback
                        console.log("Video URL:", taskDetail.AigcVideoResult.ResultUrl);
                    } else {
                        console.log("Task finished but no ResultUrl found in response.");
                        console.log("Response:", JSON.stringify(taskDetail, null, 2));
                    }
                } else if (status === "FAIL" || status === "ABORTED") {
                    finished = true;
                    console.error("\nTask Failed!");
                    console.error(`Error Code: ${taskDetail.ErrCode}`);
                    console.error(`Message: ${taskDetail.Message}`);
                    console.log("Full Detail:", JSON.stringify(taskDetail, null, 2));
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
    }
}

main();
