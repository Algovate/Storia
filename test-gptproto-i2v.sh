#!/bin/bash
# GPTProto Sora2 Image-to-Video 测试脚本
# 使用公开可访问的图片测试 image-to-video 功能

# 从 .env 读取 API Key
ENV_FILE="/Users/rodin/Workspace/algovate/Storia/.env"
if [ -f "$ENV_FILE" ]; then
    export $(grep -v '^#' "$ENV_FILE" | grep GPTPROTO_API_KEY | xargs)
fi

if [ -z "$GPTPROTO_API_KEY" ]; then
    echo "❌ 错误: GPTPROTO_API_KEY 未设置"
    exit 1
fi

# 使用公开可访问的测试图片
TEST_IMAGE_URL="https://images.unsplash.com/photo-1506905925346-21bda4d32df4?w=1280&h=720&fit=crop"

echo "=========================================="
echo "GPTProto Sora2 Image-to-Video 测试"
echo "=========================================="
echo "API Key: ${GPTPROTO_API_KEY:0:10}..."
echo "测试图片: $TEST_IMAGE_URL"
echo ""

# 测试 Official 格式 (FormData with image URL fetch)
echo "📡 测试 Official 格式 API (Image-to-Video)..."
echo "   端点: https://gptproto.com/v1/videos"
echo ""

# 先下载图片
echo "   下载测试图片..."
curl -s -o /tmp/test_image.jpg "$TEST_IMAGE_URL"

if [ -f "/tmp/test_image.jpg" ]; then
    echo "   图片下载成功: $(ls -lh /tmp/test_image.jpg | awk '{print $5}')"
    
    RESPONSE=$(curl -s -w "\n%{http_code}" -X POST "https://gptproto.com/v1/videos" \
        -H "Authorization: $GPTPROTO_API_KEY" \
        -F "model=sora-2" \
        -F "prompt=Camera slowly pans across a misty mountain landscape at dawn, golden sunlight breaks through clouds, cinematic lighting" \
        -F "seconds=4" \
        -F "size=1280x720" \
        -F "input_reference=@/tmp/test_image.jpg;type=image/jpeg")
    
    HTTP_CODE=$(echo "$RESPONSE" | tail -n1)
    BODY=$(echo "$RESPONSE" | sed '$d')
    
    echo "HTTP 状态码: $HTTP_CODE"
    echo "响应内容:"
    echo "$BODY" | jq . 2>/dev/null || echo "$BODY"
    
    if [ "$HTTP_CODE" == "200" ]; then
        TASK_ID=$(echo "$BODY" | jq -r '.id')
        if [ "$TASK_ID" != "null" ] && [ -n "$TASK_ID" ]; then
            echo ""
            echo "✅ Image-to-Video 请求成功!"
            echo "   任务 ID: $TASK_ID"
            
            # 等待并检查状态
            echo ""
            echo "📊 等待 10 秒后检查状态..."
            sleep 10
            STATUS=$(curl -s "https://gptproto.com/v1/videos/$TASK_ID" \
                -H "Authorization: $GPTPROTO_API_KEY")
            echo "$STATUS" | jq .
        fi
    else
        echo ""
        echo "❌ Image-to-Video 请求失败"
    fi
else
    echo "   ❌ 图片下载失败"
fi

echo ""
echo "=========================================="
echo "测试完成"
echo "=========================================="
