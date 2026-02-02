## DescribeTaskDetail 接口文档

### 1. 接口概述

* **接口名称**：DescribeTaskDetail
* **请求域名**：`vm.tencentcloudapi.com`
* **接口功能**：
  用于查询视频审核任务的详细检测结果。
  在创建任务后，可通过轮询该接口主动获取审核结果。
* **请求频率限制**：默认 **20 次 / 秒**

---

### 2. 输入参数

以下仅列出接口请求参数及部分公共参数，完整公共参数请参考
[公共请求参数](https://cloud.tencent.com/document/api/1265/80022)。

| 参数名称            | 必选 | 类型      | 描述                                                                                                     |
| --------------- | -- | ------- | ------------------------------------------------------------------------------------------------------ |
| Action          | 是  | String  | 公共参数，固定值：`DescribeTaskDetail`                                                                          |
| Version         | 是  | String  | 公共参数，固定值：`2021-09-22`                                                                                  |
| Region          | 是  | String  | 公共参数，详见 [地域列表](https://cloud.tencent.com/document/api/1265/80022#.E5.9C.B0.E5.9F.9F.E5.88.97.E8.A1.A8) |
| TaskId          | 是  | String  | 任务 ID，创建任务后返回的 `TaskId`<br/>示例：`w-video-aqwfdNiA4vq3Zysfa1`                                            |
| ShowAllSegments | 否  | Boolean | 是否展示所有分片结果：<br/>- `true`：展示全部分片<br/>- `false`（默认）：仅展示命中规则的分片                                           |

---

### 3. 输出参数

| 参数名称              | 类型                   | 描述                                                                                                        |
| ----------------- | -------------------- | --------------------------------------------------------------------------------------------------------- |
| TaskId            | String               | 审核任务 ID                                                                                                   |
| DataId            | String               | 创建任务时传入的数据 ID                                                                                             |
| BizType           | String               | 创建任务时传入的业务类型                                                                                              |
| Name              | String               | 创建任务时指定的任务名称                                                                                              |
| Status            | String               | 任务状态：<br/>- `FINISH`：已完成<br/>- `PENDING`：等待中<br/>- `RUNNING`：处理中<br/>- `ERROR`：任务出错<br/>- `CANCELLED`：已取消 |
| Type              | String               | 视频审核类型：<br/>- `VIDEO`：点播视频（默认）<br/>- `LIVE_VIDEO`：直播视频<br/>- `VIDEO_AIGC`：AI 生成内容                         |
| Suggestion        | String               | 系统建议的处理方式：<br/>- `Block`：建议屏蔽<br/>- `Review`：建议人工复审<br/>- `Pass`：建议通过                                     |
| Labels            | Array<TaskLabel>     | 命中的恶意标签列表，如 `Porn`、`Abuse`、`Ad`、`Custom` 等                                                                |
| Label             | String               | 综合判定标签：<br/>- 未命中恶意：`Normal`<br/>- 命中恶意：返回 `Labels` 中优先级最高的标签                                             |
| MediaInfo         | MediaInfo            | 媒体文件信息（编码、分辨率、时长等）                                                                                        |
| InputInfo         | InputInfo            | 输入媒体信息（类型、URL、COS 信息等）                                                                                    |
| ImageSegments     | Array<ImageSegments> | 视频截图审核结果                                                                                                  |
| AudioSegments     | Array<AudioSegments> | 音频审核结果                                                                                                    |
| AudioText         | String               | 音频识别文本（最多 1000 字符）                                                                                        |
| Asrs              | Array<RcbAsr>        | 音频 ASR 识别结果                                                                                               |
| SegmentCosUrlList | SegmentCosUrlList    | 审核明细结果对应的 COS 文件地址                                                                                        |
| CreatedAt         | String               | 任务创建时间（ISO 8601 格式）                                                                                       |
| UpdatedAt         | String               | 任务最后更新时间（ISO 8601 格式）                                                                                     |
| TryInSeconds      | Integer              | 建议多少秒后重试                                                                                                  |
| ErrorType         | String               | 任务状态为 `ERROR` 时的错误类型，如：<br/>`DECODE_ERROR`、`URL_ERROR`、`TIMEOUT_ERROR` 等                                  |
| ErrorDescription  | String               | 错误详细描述                                                                                                    |
| RequestId         | String               | 唯一请求 ID，用于问题定位                                                                                            |

---

### 4. 示例

#### 示例 1：查看任务详情

创建审核任务后，通过 `TaskId` 查询任务执行结果。

##### 请求示例

```http
POST / HTTP/1.1
Host: vm.tencentcloudapi.com
Content-Type: application/json
X-TC-Action: DescribeTaskDetail
<公共请求参数>

{
  "TaskId": "task-video-Xw0mjnmaiu-Uv1fs"
}
```

##### 响应示例

（示例内容略，字段含义参考 **输出参数** 说明）

---

### 5. 错误码

仅列出业务相关错误码，完整错误码说明请参考
[公共错误码](https://cloud.tencent.com/document/api/1265/80027#.E5.85.AC.E5.85.B1.E9.94.99.E8.AF.AF.E7.A0.81)。

| 错误码                   | 描述                   |
| --------------------- | -------------------- |
| DryRunOperation       | DryRun 操作，表示请求本身是成功的 |
| FailedOperation       | 操作失败                 |
| InternalError         | 内部错误                 |
| InvalidParameter      | 参数错误                 |
| InvalidParameterValue | 参数取值错误               |
| MissingParameter      | 缺少必填参数               |
| RequestLimitExceeded  | 请求超过频率限制             |
| ResourceNotFound      | 资源不存在                |
| UnauthorizedOperation | 未授权操作                |
| UnsupportedOperation  | 不支持的操作               |
