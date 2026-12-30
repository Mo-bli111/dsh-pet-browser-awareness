# dsh-pet-browser-awareness

让 `dsh-pet` 桌宠在你和它聊天时，按需知道你在 Chrome 或 Edge 里正在看什么。

每当你给桌宠发一条聊天消息，这个配套插件会向浏览器扩展读取当前活动标签页，只把以下信息加入这一轮桌宠对话的上下文：

- 页面标题
- 页面网址（包含查询参数和锚点）
- 选中的文字（最多 3000 字）

它不会读取完整页面正文，也不会截图。

## 快速开始

环境要求：Windows、DSH `0.4.0-rc.1`、`dsh-pet@0.4.14`、Chrome 或 Edge、Node.js 22+。

1. **获取代码**：Clone 或下载本仓库，并在仓库根目录打开终端。

2. **生成本地配对令牌**：

   ```powershell
   node scripts/configure-token.mjs
   ```

   这会在本地生成两个文件：

   - `bridge-token.txt`：供 DSH 侧插件读取
   - `extension/bridge-config.js`：供浏览器扩展读取

   两个文件都已写入 `.gitignore`，**不要提交或上传它们**。

3. **安装 DSH 插件**：在 DSH 的 Plugins 页面选择添加本地插件/目录，选中本仓库根目录并启用。若插件管理器提示需要重启，请重启 DSH。启用成功后，本机桥接会监听 `127.0.0.1:7341`。

4. **加载浏览器扩展**：在 Chrome 打开 `chrome://extensions`，或在 Edge 打开 `edge://extensions`，开启开发者模式，点击“加载已解压的扩展程序”，选择本仓库的 `extension/` 文件夹。浏览器会提示需要“读取和更改你在所有网站上的数据”——这是为了在聊天时读取任意普通网页的选中文字。

5. **选择桌宠的记忆实现**：打开桌宠的交互/插件设置，把“记忆实现”选为 **浏览器感知（按需）**（provider id：`browser-awareness`）。

6. **开始使用**：在浏览器打开普通 `http`/`https` 页面，可以选中一段文字，然后打开桌宠聊天并提问：

   - “看看我选中的这段是什么意思”
   - “我现在看的页面在讲什么”
   - “帮我看看这个页面”

更详细的中文说明见 [`docs/DETAIL.zh.md`](docs/DETAIL.zh.md)，English guide: [`docs/DETAIL.md`](docs/DETAIL.md)。

## 隐私与限制

- 浏览器扩展只连接本机 `127.0.0.1:7341`，不会把页面发送到其他服务器。
- 页面内容只在内存中用于本次聊天请求；本插件不写入磁盘，也不记录页面内容日志。
- 标题、网址和选中文字会随桌宠对话发送给桌宠使用的模型。浏览敏感页面时，可以点浏览器工具栏中的扩展图标暂停共享。
- 支持普通 `http`/`https` 页面；`chrome://`、`edge://`、扩展商店、内置 PDF 查看器等页面会被跳过，或只提供标题和网址。
- 手滑或重启浏览器后第一条聊天可能读不到页面，再发一次即可。
- 更换令牌后，要同时重新加载浏览器扩展和 DSH 插件。

## 开发与检查

```powershell
npm test                 # 桥接、上下文拼接与插件入口测试
npm run verify-upload    # 检查上传前没有本地令牌文件或硬编码令牌
npm run pack:extension   # 需要 Python + Pillow，生成 dist/dsh-pet-browser-extension-1.0.0.zip
```

## 发布

见 [`docs/PUBLISHING.zh.md`](docs/PUBLISHING.zh.md)。生成的扩展 ZIP 建议作为 GitHub Release 附件，而不是提交到源码目录。

## 许可

MIT，见 [`LICENSE`](LICENSE)。本项目是社区配套插件，不是 DeepSeek 官方插件。
