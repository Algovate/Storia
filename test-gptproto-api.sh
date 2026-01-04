#!/bin/bash
# GPTProto Sora2 API 基础测试脚本
# 用于验证 GPTProto 服务是否正常

# 从 .env 读取 API Key
ENV_FILE="/Users/rodin/Workspace/algovate/Storia/.env"
if [ -f "$ENV_FILE" ]; then
    export $(grep -v '^#' "$ENV_FILE" | grep GPTPROTO_API_KEY | xargs)
fi

if [ -z "$GPTPROTO_API_KEY" ]; then
    echo "❌ 错误: GPTPROTO_API_KEY 未设置"
    echo "请设置环境变量或在 .env 文件中配置"
    exit 1
fi

echo "=========================================="
echo "GPTProto Sora2 API 服务测试"
echo "=========================================="
echo "API Key: ${GPTPROTO_API_KEY:0:10}..."
echo ""

# 测试 Official 格式 API
echo "📡 测试 Official 格式 API..."
echo "   端点: https://gptproto.com/v1/videos"
echo ""

RESPONSE=$(curl -s -w "\n%{http_code}" -X POST "https://gptproto.com/v1/videos" \
    -H "Authorization: $GPTPROTO_API_KEY" \
    -F "model=sora-2" \
    -F "prompt=A serene mountain landscape with flowing clouds, cinematic lighting" \
    -F "seconds=4" \
    -F "size=1280x720")

HTTP_CODE=$(echo "$RESPONSE" | tail -n1)
BODY=$(echo "$RESPONSE" | sed '$d')

echo "HTTP 状态码: $HTTP_CODE"
echo "响应内容:"
echo "$BODY" | jq . 2>/dev/null || echo "$BODY"

if [ "$HTTP_CODE" == "200" ]; then
    echo ""
    echo "✅ Official API 正常"
    TASK_ID=$(echo "$BODY" | jq -r '.id')
    if [ "$TASK_ID" != "null" ] && [ -n "$TASK_ID" ]; then
        echo "   任务 ID: $TASK_ID"
        
        # 检查任务状态
        echo ""
        echo "📊 检查任务状态..."
        sleep 3
        STATUS_RESPONSE=$(curl -s "https://gptproto.com/v1/videos/$TASK_ID" \
            -H "Authorization: $GPTPROTO_API_KEY")
        echo "$STATUS_RESPONSE" | jq .
    fi
else
    echo ""
    echo "❌ Official API 错误 (HTTP $HTTP_CODE)"
fi

echo ""
echo "=========================================="
echo ""

# 测试 V3 格式 API (text-to-video)
echo "📡 测试 V3 格式 API (text-to-video)..."
echo "   端点: https://gptproto.com/api/v3/openai/sora-2/image-to-video"
echo ""

V3_RESPONSE=$(curl -s -w "\n%{http_code}" -X POST "https://gptproto.com/api/v3/openai/sora-2/image-to-video" \
    -H "Authorization: $GPTPROTO_API_KEY" \
    -H "Content-Type: application/json" \
    -d '{
        "prompt": "A serene mountain landscape with flowing clouds, cinematic lighting",
        "duration": 4
    }')

V3_HTTP_CODE=$(echo "$V3_RESPONSE" | tail -n1)
V3_BODY=$(echo "$V3_RESPONSE" | sed '$d')

echo "HTTP 状态码: $V3_HTTP_CODE"
echo "响应内容:"
echo "$V3_BODY" | jq . 2>/dev/null || echo "$V3_BODY"

if [ "$V3_HTTP_CODE" == "200" ]; then
    V3_CODE=$(echo "$V3_BODY" | jq -r '.code')
    if [ "$V3_CODE" == "200" ]; then
        echo ""
        echo "✅ V3 API 正常"
    else
        echo ""
        echo "❌ V3 API 返回错误码: $V3_CODE"
    fi
else
    echo ""
    echo "❌ V3 API HTTP 错误 ($V3_HTTP_CODE)"
fi

echo ""
echo "=========================================="
echo "测试完成"
echo "=========================================="
