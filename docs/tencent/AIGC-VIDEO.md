## 1. 接口描述

**接口请求域名**：`vod.tencentcloudapi.com`

该接口用于 [生成 AIGC 视频](https://cloud.tencent.com/document/product/266/124474)。

> **说明**
>
> * **接口处于内测阶段**，如需使用请 [联系我们](https://cloud.tencent.com/online-service?from=sales_sales&source=PRESALE)
> * 接口调用会产生实际费用，计费规则请参考
>   👉 [点播 AIGC 生视频计费文档](https://cloud.tencent.com/document/product/266/95125#96b3b59a-f9e1-49e9-966a-bedb70a4bf12)
> * 计费模式为 [后付费](https://cloud.tencent.com/document/product/266/2838)：
>
>   * 日结客户：次日出账
>   * 月结客户：次月 1 日统一出账

**默认接口请求频率限制**：20 次 / 秒。

---

## 2. 输入参数

以下仅列出接口请求参数和部分公共参数，完整公共参数列表请参见
👉 [公共请求参数](https://cloud.tencent.com/document/api/266/31756)

| 参数名称            | 必选 | 类型                                                                                                                 | 描述                                                                                                                                                                                                                                                          |
| --------------- | -- | ------------------------------------------------------------------------------------------------------------------ | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Action          | 是  | String                                                                                                             | 公共参数，本接口取值：`CreateAigcVideoTask`                                                                                                                                                                                                                            |
| Version         | 是  | String                                                                                                             | 公共参数，本接口取值：`2018-07-17`                                                                                                                                                                                                                                     |
| Region          | 否  | String                                                                                                             | 公共参数，可选                                                                                                                                                                                                                                                     |
| SubAppId        | 是  | Integer                                                                                                            | 点播[应用](https://cloud.tencent.com/document/product/266/14574) ID。<br/>**2023-12-25 起新开通点播的客户必须填写。**<br/>示例：`251007502`                                                                                                                                       |
| ModelName       | 是  | String                                                                                                             | 模型名称：<br/>• `Hailuo`：海螺<br/>• `Kling`：可灵<br/>• `Jimeng`：即梦<br/>• `Vidu`<br/>• `GV`<br/>• `Hunyuan`：混元<br/>• `Mingmou`：明眸<br/>示例：`GV`                                                                                                                        |
| ModelVersion    | 是  | String                                                                                                             | 模型版本：<br/>• Hailuo：`02` / `2.3` / `2.3-fast`<br/>• Kling：`1.6` / `2.0` / `2.1` / `2.5` / `O1`<br/>• Jimeng：`3.0pro`<br/>• Vidu：`q2` / `q2-pro` / `q2-turbo`<br/>• GV：`3.1` / `3.1-fast`<br/>• OS：`2.0`<br/>• Hunyuan：`1.5`<br/>• Mingmou：`1.0`<br/>示例：`3.1` |
| FileInfos.N     | 否  | Array of [AigcVideoTaskInputFileInfo](https://cloud.tencent.com/document/api/266/31773#AigcVideoTaskInputFileInfo) | 输入素材文件列表，**最多 3 张图片**。<br/><br/>**首尾帧生视频**：<br/>• FileInfos[0]：首帧<br/>• LastFrameFileId / LastFrameUrl：尾帧<br/><br/>**多图输入支持**：<br/>• GV：支持多图，不可使用尾帧参数<br/>• Vidu：q2 模型支持 1–7 张图片，可通过 ObjectId 指定主体<br/><br/>**限制**：<br/>• 单张图片 ≤ 10MB<br/>• 格式：jpeg / png   |
| LastFrameFileId | 否  | String                                                                                                             | 尾帧图片文件 ID。<br/>**仅支持 GV / Kling / Vidu**，且需满足对应模型与版本条件。<br/>图片 ≤ 5MB，格式：jpeg / jpg / png / webp<br/>示例：`3704211***509911`                                                                                                                                   |
| LastFrameUrl    | 否  | String                                                                                                             | 尾帧图片 URL。<br/>限制与 `LastFrameFileId` 相同。<br/>示例：`https://test.com/1.png`                                                                                                                                                                                     |
| Prompt          | 否  | String                                                                                                             | 生成视频提示词。`FileInfos` 为空时必填。<br/>示例：`generate a car`                                                                                                                                                                                                          |
| NegativePrompt  | 否  | String                                                                                                             | 阻止生成内容的提示词。<br/>示例：`red`                                                                                                                                                                                                                                    |
| EnhancePrompt   | 否  | String                                                                                                             | 是否自动优化提示词：<br/>• `Enabled`：开启<br/>• `Disabled`：关闭                                                                                                                                                                                                           |
| OutputConfig    | 否  | [AigcVideoOutputConfig](https://cloud.tencent.com/document/api/266/31773#AigcVideoOutputConfig)                    | 输出视频配置                                                                                                                                                                                                                                                      |
| InputRegion     | 否  | String                                                                                                             | 输入文件区域：<br/>• `Mainland`（默认）<br/>• `Oversea`                                                                                                                                                                                                                |
| SceneType       | 否  | String                                                                                                             | 场景类型（仅 Kling 支持）：<br/>• `motion_control`：动作控制<br/>• `avatar_i2v`：数字人<br/>• `lip_sync`：对口型                                                                                                                                                                   |
| SessionId       | 否  | String                                                                                                             | 去重识别码，3 天内重复将返回错误。<br/>最长 50 字符。                                                                                                                                                                                                                            |
| SessionContext  | 否  | String                                                                                                             | 来源上下文，回调时透传返回。<br/>最长 1000 字符。                                                                                                                                                                                                                              |
| TasksPriority   | 否  | Integer                                                                                                            | 任务优先级：-10 ～ 10，默认 0                                                                                                                                                                                                                                         |
| ExtInfo         | 否  | String                                                                                                             | 保留字段                                                                                                                                                                                                                                                        |

---

## 3. 输出参数

| 参数名称      | 类型     | 描述                                                       |
| --------- | ------ | -------------------------------------------------------- |
| TaskId    | String | 任务 ID<br/>示例：`251007502-AigcVideo***25dacdcef7dd2b20fdt` |
| RequestId | String | 唯一请求 ID，用于问题定位                                           |

---

## 4. 示例

### 示例：发起生成 AIGC 视频任务

#### 输入示例

```http
POST / HTTP/1.1
Host: vod.tencentcloudapi.com
Content-Type: application/json
X-TC-Action: CreateAigcVideoTask
<公共请求参数>

{
  "SubAppId": 251007502,
  "ModelName": "GV",
  "ModelVersion": "3.1-fast",
  "FileInfos": [
    {
      "FileId": "3704211***509819"
    }
  ],
  "LastFrameFileId": "3704211***509911",
  "Prompt": "generate a car",
  "NegativePrompt": "red",
  "EnhancePrompt": "Enabled",
  "OutputConfig": {
    "StorageMode": "Temporary",
    "AspectRatio": "9:16",
    "AudioGeneration": "Enabled",
    "PersonGeneration": "AllowAdult",
    "InputComplianceCheck": "Enabled",
    "OutputComplianceCheck": "Enabled"
  },
  "SessionId": "mysession2",
  "SessionContext": "mysessionContext",
  "TasksPriority": 10,
  "ExtInfo": "myextinfo"
}
```

#### 输出示例

```json
{
  "Response": {
    "TaskId": "251007502-AigcVideo***25dacdcef7dd2b20fdt",
    "RequestId": "d68920a4-c989-4afe-ac4d-2f06de99368e"
  }
}
```

---

## 5. 错误码

仅列出业务相关错误码，完整列表请参见
👉 [公共错误码](https://cloud.tencent.com/document/api/266/31774)

| 错误码                                         | 描述                |
| ------------------------------------------- | ----------------- |
| FailedOperation                             | 操作失败              |
| FailedOperation.InvalidVodUser              | 未开通点播业务           |
| InternalError                               | 内部错误              |
| InvalidParameter                            | 参数错误              |
| InvalidParameterValue.FileId                | FileId 不存在        |
| InvalidParameterValue.SessionContextTooLong | SessionContext 过长 |
| InvalidParameterValue.SessionIdTooLong      | SessionId 过长      |
| InvalidParameterValue.SubAppId              | 应用 ID 参数错误        |
| UnauthorizedOperation                       | 未授权操作             |
