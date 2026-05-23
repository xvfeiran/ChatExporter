#!/bin/bash

# Chrome Extension Build Script
# 用于创建Chrome Web Store发布的ZIP包

echo "🚀 开始构建Chrome扩展..."

# 设置变量
EXTENSION_DIR="extension"
BUILD_DIR="build"
PACKAGE_NAME="ai-chat-history-extractor-v2.0.0.zip"

# 创建构建目录
echo "📦 创建构建目录..."
rm -rf "$BUILD_DIR"
mkdir -p "$BUILD_DIR"

# 复制必要文件
echo "📋 复制扩展文件..."
cp -r "$EXTENSION_DIR/"* "$BUILD_DIR/"

# 移除开发和测试文件
echo "🧹 清理开发文件..."
cd "$BUILD_DIR"
rm -f *.backup.js
rm -f *.ts
rm -f scroll-test.html
rm -f test-direct-download.html
rm -f test.html
rm -f manifest-test.json

# 移除不需要的源文件（保留编译后的JS）
find content/ -name "*.ts" -delete
find background/ -name "*.ts" -delete
rm -f popup.ts

# 移除backup文件
find . -name "*.backup.js" -delete

echo "✅ 清理完成"

# 创建ZIP包
echo "📦 创建发布包..."
cd ..
zip -r "$PACKAGE_NAME" "$BUILD_DIR"

# 清理临时目录
rm -rf "$BUILD_DIR"

echo "🎉 构建完成！发布包: $PACKAGE_NAME"
echo ""
echo "📝 下一步："
echo "1. 测试ZIP包中的扩展功能"
echo "2. 访问 https://chrome.google.com/webstore/devconsole"
echo "3. 上传 $PACKAGE_NAME 到Chrome Web Store"
echo "4. 填写商店信息和截图"
echo "5. 提交审核"