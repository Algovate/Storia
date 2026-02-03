
import * as tencentcloud from "tencentcloud-sdk-nodejs";
import * as dotenv from "dotenv";
import * as path from "path";

// Load environment variables
dotenv.config({ path: path.resolve(__dirname, "../.env") });

const VodClient = tencentcloud.vod.v20180717.Client;

async function checkTaskStatus(taskId: string) {
    const secretId = process.env.TENCENT_SECRET_ID;
    const secretKey = process.env.TENCENT_SECRET_KEY;

    if (!secretId || !secretKey) {
        console.error("Missing TENCENT_SECRET_ID or TENCENT_SECRET_KEY in .env");
        return;
    }

    const clientConfig = {
        credential: {
            secretId: secretId,
            secretKey: secretKey,
        },
        region: "ap-guangzhou",
        profile: {
            httpProfile: {
                endpoint: "vod.ap-guangzhou.tencentcloudapi.com",
            },
        },
    };

    const client = new VodClient(clientConfig);

    try {
        console.log(`Checking status for task: ${taskId}`);
        const response = await client.DescribeTaskDetail({ TaskId: taskId });
        console.log("Full Task Response:");
        console.log(JSON.stringify(response, null, 2));
    } catch (error) {
        console.error("Error fetching task details:", error);
    }
}

// Get task ID from command line arg
const taskId = process.argv[2];
if (!taskId) {
    console.error("Please provide a Task ID as an argument");
    process.exit(1);
}

checkTaskStatus(taskId);
