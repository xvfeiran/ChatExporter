# ChatExporter

<div align="center">

![Chrome Extension](https://img.shields.io/badge/Chrome-Extension-green?logo=google-chrome)
![License](https://img.shields.io/badge/License-MIT-blue.svg)
![Version](https://img.shields.io/badge/Version-2.0.0-brightgreen.svg)

**一键导出你的AI对话记录**

当前支持：DeepSeek | [English](README.md)

</div>

---

## ✨ 功能特性

- 🎯 **一键导出** - 简单点击即可导出完整对话记录
- 📦 **批量处理** - 自动批量导出所有对话
- 📊 **格式化输出** - 标准JSON格式，便于数据分析和机器学习
- 🔒 **隐私优先** - 所有数据在本地处理，不上传任何服务器
- 📅 **智能命名** - 自动提取对话时间戳，智能文件命名

## 🚀 安装方法

### 开发者模式安装

1. **下载扩展**
   ```bash
   git clone https://github.com/xvfeiran/ChatExporter.git
   cd ChatExporter
   ```

2. **打开Chrome扩展管理页面**
   - 在Chrome中访问 `chrome://extensions/`
   - 或点击菜单 → 更多工具 → 扩展程序

3. **启用开发者模式**
   - 打开右上角的"开发者模式"开关

4. **加载扩展**
   - 点击"加载已解压的扩展程序"
   - 选择项目的 `extension` 文件夹

### 从ZIP文件安装

1. **构建扩展包**
   ```bash
   ./build-extension.sh
   ```

2. **解压并加载**
   - 解压生成的ZIP文件
   - 在 `chrome://extensions/` 中加载解压后的文件夹

## 📖 使用指南

### 基础使用

1. **打开支持的AI服务网站**
   - 访问 [chat.deepseek.com](https://chat.deepseek.com)
   - 当前仅支持DeepSeek

2. **打开控制面板**
   - 点击浏览器工具栏中的扩展图标

3. **选择导出方式**
   - **💾 保存当前** - 导出当前对话
   - **▶️ 收集所有** - 批量导出所有对话
   - **⏩ 从当前开始** - 从当前对话开始导出后续对话

### ⚠️ 重要提示
在收集过程中请保持焦点在对话区域，不要点击页面其他位置，否则可能无法正常滚动抓取数据。

## 🔧 技术架构

### 支持的平台
- ✅ **[DeepSeek](https://chat.deepseek.com)** - 已完全支持
- 🚧 **[Claude](https://claude.ai)** - 开发中
- 🚧 **[ChatGPT](https://chatgpt.com)** - 计划中
- 🚧 **[Kimi](https://kimi.moonshot.cn)** - 计划中
- 🚧 **[通义千问](https://tongyi.aliyun.com)** - 计划中

### 技术栈
- **Manifest V3** - Chrome扩展最新标准
- **Vanilla JavaScript** - 无依赖，轻量高效
- **Content Scripts** - 安全的页面交互
- **Chrome Downloads API** - 可靠的文件下载

## 📊 数据格式

导出的JSON文件格式：

```json
{
  "title": "对话标题",
  "url": "对话链接",
  "conversationId": "唯一ID",
  "timestamp": 1734321234567,
  "capturedAt": 1734327890123,
  "messages": [
    {
      "role": "user",
      "content": "用户的消息内容",
      "timestamp": 1734321234567
    },
    {
      "role": "assistant", 
      "content": "AI的回复内容",
      "timestamp": 1734321245678
    }
  ]
}
```

## 🛠️ 开发指南

### 本地开发

```bash
# 克隆仓库
git clone https://github.com/xvfeiran/ChatExporter.git
cd ChatExporter

# 修改 extension/ 目录下的文件
# 在 chrome://extensions/ 中重新加载扩展即可

# 构建发布包
./build-extension.sh
```

### 项目结构
```
ChatExporter/
├── extension/           # Chrome扩展源码
│   ├── manifest.json   # 扩展配置
│   ├── popup.html/js  # 弹出窗口
│   ├── content/        # 内容脚本
│   ├── background/     # 后台服务
│   └── icons/          # 扩展图标
├── build-extension.sh # 构建脚本
├── LICENSE           # MIT协议
└── README.md         # 项目说明
```

## 🤝 贡献指南

欢迎贡献代码！请遵循以下步骤：

1. Fork 本仓库
2. 创建特性分支 (`git checkout -b feature/AmazingFeature`)
3. 提交更改 (`git commit -m 'Add some AmazingFeature'`)
4. 推送到分支 (`git push origin feature/AmazingFeature`)
5. 开启 Pull Request

## ❓ 常见问题

<details>
<summary><b>扩展无法正常工作怎么办？</b></summary>

1. 确保在支持的AI服务网站上使用
2. 刷新页面后重试
3. 检查浏览器控制台是否有错误信息
4. 尝试禁用后重新加载扩展
</details>

<details>
<summary><b>导出的文件保存在哪里？</b></summary>

所有导出的JSON文件会自动保存到你浏览器的默认下载文件夹中。
</details>

<details>
<summary><b>数据安全吗？</b></summary>

完全安全！所有数据处理都在你的浏览器本地进行，不会上传到任何服务器。
</details>

<details>
<summary><b>为什么只支持DeepSeek？</b></summary>

当前版本专注于DeepSeek平台的稳定性和功能完善。其他平台正在开发中，敬请期待！
</details>

## 📜 开源协议

本项目采用 MIT 协议 - 查看 [LICENSE](LICENSE) 文件了解详情

## 📮 联系方式

- **问题反馈**: [GitHub Issues](https://github.com/xvfeiran/ChatExporter/issues)
- **功能建议**: [GitHub Discussions](https://github.com/xvfeiran/ChatExporter/discussions)

---

<div align="center">

**如果这个项目对你有帮助，请给个⭐️Star支持一下！**

Made with ❤️ by AI Assistant

</div>
