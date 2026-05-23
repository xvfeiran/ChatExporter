# ChatExporter

<div align="center">

![Chrome Extension](https://img.shields.io/badge/Chrome-Extension-green?logo=google-chrome)
![License](https://img.shields.io/badge/License-MIT-blue.svg)
![Version](https://img.shields.io/badge/Version-2.0.0-brightgreen.svg)

**One-Click Export Your AI Chat History**

Currently supporting: DeepSeek | [中文文档](README.zh-CN.md)

</div>

---

## ✨ Features

- 🎯 **One-Click Export** - Export complete chat history with a simple click
- 📦 **Batch Processing** - Automatically export all conversations in bulk
- 📊 **Formatted Output** - Standard JSON format for data analysis and machine learning
- 🔒 **Privacy First** - All data processed locally, no server uploads
- 📅 **Smart Naming** - Auto-extract timestamps with intelligent file naming

## 🚀 Installation

### Developer Mode Installation

1. **Download Extension**
   ```bash
   git clone https://github.com/xvfeiran/ChatExporter.git
   cd ChatExporter
   ```

2. **Open Chrome Extensions Page**
   - Visit `chrome://extensions/` in Chrome
   - Or click Menu → More Tools → Extensions

3. **Enable Developer Mode**
   - Toggle "Developer mode" in the top right

4. **Load Extension**
   - Click "Load unpacked"
   - Select the `extension` folder

### Install from ZIP

1. **Build Extension Package**
   ```bash
   ./build-extension.sh
   ```

2. **Extract and Load**
   - Extract the generated ZIP file
   - Load the extracted folder in `chrome://extensions/`

## 📖 Usage Guide

### Basic Usage

1. **Open Supported AI Service**
   - Visit [chat.deepseek.com](https://chat.deepseek.com)
   - Currently only supports DeepSeek

2. **Open Control Panel**
   - Click the extension icon in browser toolbar

3. **Choose Export Method**
   - **💾 Save Current** - Export current conversation
   - **▶️ Collect All** - Batch export all conversations
   - **⏩ Start from Current** - Export from current conversation onwards

### ⚠️ Important Notice
Please keep focus on the conversation area during collection. Do not click elsewhere on the page, otherwise data collection may fail.

## 🔧 Technical Architecture

### Supported Platforms
- ✅ **[DeepSeek](https://chat.deepseek.com)** - Fully supported
- 🚧 **[Claude](https://claude.ai)** - In development
- 🚧 **[ChatGPT](https://chatgpt.com)** - Planned
- 🚧 **[Kimi](https://kimi.moonshot.cn)** - Planned
- 🚧 **[通义千问](https://tongyi.aliyun.com)** - Planned

### Tech Stack
- **Manifest V3** - Chrome extension latest standard
- **Vanilla JavaScript** - No dependencies, lightweight and efficient
- **Content Scripts** - Secure page interaction
- **Chrome Downloads API** - Reliable file downloads

## 📊 Data Format

Exported JSON file format:

```json
{
  "title": "Conversation Title",
  "url": "Conversation URL",
  "conversationId": "Unique ID",
  "timestamp": 1734321234567,
  "capturedAt": 1734327890123,
  "messages": [
    {
      "role": "user",
      "content": "User message content",
      "timestamp": 1734321234567
    },
    {
      "role": "assistant",
      "content": "AI response content",
      "timestamp": 1734321245678
    }
  ]
}
```

## 🛠️ Development Guide

### Local Development

```bash
# Clone repository
git clone https://github.com/xvfeiran/ChatExporter.git
cd ChatExporter

# Modify files in extension/ directory
# Reload extension in chrome://extensions/

# Build release package
./build-extension.sh
```

### Project Structure
```
ChatExporter/
├── extension/           # Chrome extension source
│   ├── manifest.json   # Extension config
│   ├── popup.html/js  # Popup window
│   ├── content/        # Content scripts
│   ├── background/     # Background service
│   └── icons/          # Extension icons
├── build-extension.sh # Build script
├── LICENSE           # MIT License
└── README.md         # Project documentation
```

## 🤝 Contributing

Contributions are welcome! Please follow these steps:

1. Fork this repository
2. Create feature branch (`git checkout -b feature/AmazingFeature`)
3. Commit changes (`git commit -m 'Add some AmazingFeature'`)
4. Push to branch (`git push origin feature/AmazingFeature`)
5. Open Pull Request

## ❓ FAQ

<details>
<summary><b>Extension not working?</b></summary>

1. Ensure you're using on supported AI service sites
2. Refresh the page and retry
3. Check browser console for error messages
4. Try disabling and reloading the extension
</details>

<details>
<summary><b>Where are exported files saved?</b></summary>

All exported JSON files are automatically saved to your browser's default download folder.
</details>

<details>
<summary><b>Is data secure?</b></summary>

Completely secure! All data processing happens locally in your browser, nothing is uploaded to any server.
</details>

<details>
<summary><b>Why only DeepSeek?</b></summary>

The current version focuses on stability and feature completeness for DeepSeek. Other platforms are under development, stay tuned!
</details>

## 📜 License

This project is licensed under the MIT License - see [LICENSE](LICENSE) file for details

## 📮 Contact

- **Issues**: [GitHub Issues](https://github.com/xvfeiran/ChatExporter/issues)
- **Feature Requests**: [GitHub Discussions](https://github.com/xvfeiran/ChatExporter/discussions)

---

<div align="center">

**If this project helps you, please give it a ⭐️Star!**

Made with ❤️ by AI Assistant

</div>
