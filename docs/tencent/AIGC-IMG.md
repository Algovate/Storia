## 1. 接口描述

**接口请求域名**：`vod.tencentcloudapi.com`

该接口用于 [生成 AIGC 图片](https://cloud.tencent.com/document/product/266/124473)。

> **说明**
>
> * **接口处于内测阶段**，如需使用请 [联系我们](https://cloud.tencent.com/online-service?from=sales_sales&source=PRESALE)。
> * 接口调用会产生实际费用，计费规则请参考 [点播 AIGC 生图片计费文档](https://cloud.tencent.com/document/product/266/95125#9c4dc6ff-4b3f-4b25-bf2d-393889dfb9ac)。
> * 该功能为 [后付费](https://cloud.tencent.com/document/product/266/2838) 模式：
>
>   * 日结客户：次日出账
>   * 月结客户：次月 1 日统一出账

**默认接口请求频率限制**：20 次/秒。

---

## 2. 输入参数

以下仅列出接口请求参数和部分公共参数，完整公共参数列表请参见
👉 [公共请求参数](https://cloud.tencent.com/document/api/266/31756)

| 参数名称           | 必选 | 类型                                                                                                                 | 描述                                                                                                                              |
| -------------- | -- | ------------------------------------------------------------------------------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------- |
| Action         | 是  | String                                                                                                             | 公共参数，本接口取值：`CreateAigcImageTask`                                                                                                |
| Version        | 是  | String                                                                                                             | 公共参数，本接口取值：`2018-07-17`                                                                                                         |
| Region         | 否  | String                                                                                                             | 公共参数，可选                                                                                                                         |
| SubAppId       | 是  | Integer                                                                                                            | 点播[应用](https://cloud.tencent.com/document/product/266/14574) ID。<br/>**2023-12-25 起新开通点播的客户，访问任意应用资源时必须填写。**<br/>示例：`251007502` |
| ModelName      | 是  | String                                                                                                             | 模型名称：<br/>• `GEM`：Gemini<br/>• `Qwen`：千问<br/>• `Hunyuan`：混元<br/>示例：`GEM`                                                        |
| ModelVersion   | 是  | String                                                                                                             | 模型版本：<br/>• GEM：`2.5`、`3.0`<br/>• Qwen：`0925`<br/>• Hunyuan：`3.0`<br/>示例：`2.5`                                                  |
| FileInfos.N    | 否  | Array of [AigcImageTaskInputFileInfo](https://cloud.tencent.com/document/api/266/31773#AigcImageTaskInputFileInfo) | 输入图片文件信息。<br/>默认 1 个；<br/>GEM 2.5 最多 3 个；<br/>GEM 3.0 最多 14 个                                                                   |
| Prompt         | 否  | String                                                                                                             | 生成图片的提示词。`FileInfos` 为空时必填。<br/>示例：`generate a car`                                                                             |
| NegativePrompt | 否  | String                                                                                                             | 阻止生成内容的提示词。<br/>示例：`red`                                                                                                        |
| EnhancePrompt  | 否  | String                                                                                                             | 是否自动优化提示词：<br/>• `Enabled`：开启<br/>• `Disabled`：关闭<br/>示例：`Enabled`                                                              |
| OutputConfig   | 否  | [AigcImageOutputConfig](https://cloud.tencent.com/document/api/266/31773#AigcImageOutputConfig)                    | 输出图片配置                                                                                                                          |
| SessionId      | 否  | String                                                                                                             | 去重识别码，三天内重复将返回错误。<br/>最长 50 字符，空表示不去重。<br/>示例：`mysession`                                                                       |
| SessionContext | 否  | String                                                                                                             | 来源上下文，回调时透传返回。<br/>最长 1000 字符。<br/>示例：`mySessionContext`                                                                        |
| TasksPriority  | 否  | Integer                                                                                                            | 任务优先级：-10 ～ 10，默认 0。<br/>示例：`10`                                                                                                |
| ExtInfo        | 否  | String                                                                                                             | 保留字段。<br/>示例：`myextinfo`                                                                                                        |

---

## 3. 输出参数

| 参数名称      | 类型     | 描述                                                       |
| --------- | ------ | -------------------------------------------------------- |
| TaskId    | String | 任务 ID<br/>示例：`251007502-AigcImage***2782aff1e896673f1ft` |
| RequestId | String | 唯一请求 ID，用于问题定位                                           |

---

## 4. 示例

### 示例 1：发起生成 AIGC 图片任务

#### 输入示例

```http
POST / HTTP/1.1
Host: vod.tencentcloudapi.com
Content-Type: application/json
X-TC-Action: CreateAigcImageTask
<公共请求参数>

{
  "SubAppId": 251007502,
  "ModelName": "GEM",
  "ModelVersion": "2.5",
  "FileInfos": [
    {
      "FileId": "3704211***509819"
    }
  ],
  "Prompt": "generate a car",
  "NegativePrompt": "red",
  "EnhancePrompt": "Enabled",
  "OutputConfig": {
    "StorageMode": "Temporary",
    "AspectRatio": "16:9",
    "PersonGeneration": "AllowAdult",
    "InputComplianceCheck": "Enabled",
    "OutputComplianceCheck": "Enabled"
  },
  "SessionId": "mysession",
  "SessionContext": "mySessionContext",
  "TasksPriority": 10,
  "ExtInfo": "myextinfo"
}
```

#### 输出示例

```json
{
  "Response": {
    "TaskId": "251007502-AigcImage***2782aff1e896673f1ft",
    "RequestId": "f50d7667-72d8-46bb-a7e3-0613588971b6"
  }
}
```

---

## 5. 错误码

仅列出业务相关错误码，完整列表见
👉 [公共错误码](https://cloud.tencent.com/document/api/266/31774#.E5.85.AC.E5.85.B1.E9.94.99.E8.AF.AF.E7.A0.81)

| 错误码                                         | 描述                |
| ------------------------------------------- | ----------------- |
| FailedOperation                             | 操作失败              |
| FailedOperation.InvalidVodUser              | 未开通点播业务           |
| InternalError                               | 内部错误              |
| InvalidParameter                            | 参数错误              |
| InvalidParameterValue.FileId                | FileId 不存在        |
| InvalidParameterValue.SessionContextTooLong | SessionContext 过长 |
| InvalidParameterValue.SessionId             | 去重识别码重复           |
| InvalidParameterValue.SessionIdTooLong      | SessionId 过长      |
| InvalidParameterValue.SubAppId              | 应用 ID 参数错误        |
| UnauthorizedOperation                       | 未授权操作             |
