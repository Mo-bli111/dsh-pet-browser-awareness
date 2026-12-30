# 发布到 GitHub

本仓库设计为可以直接上传到 GitHub 公开仓库：源码中不包含配对令牌，本地生成的令牌文件已被 `.gitignore` 忽略。

## 上传前检查

在仓库根目录运行：

```powershell
npm test
npm run verify-upload
```

`verify-upload` 会确认：

- 必需的源码、文档、扩展文件都存在；
- 不存在 `bridge-token.txt` 和 `extension/bridge-config.js`；
- `cordis.patch.yml` 和 `extension/background.js` 中没有硬编码令牌。

不要把以下内容上传到仓库：

- `bridge-token.txt`
- `extension/bridge-config.js`
- `node_modules/`
- `dist/`（生成的扩展 ZIP）
- 任何 `*.bak-*` 或日志文件

## 通过 GitHub 网页上传

打开仓库的 **Add file → Upload files**，把本目录**里面的文件和文件夹**（不是把本目录作为上层文件夹再套一层）拖进去，然后 Commit。必须保证仓库根目录能看到 `package.json`、`README.md`、`extension/`、`docs/` 等。

也可以通过命令行：

```powershell
git init
git branch -M main
git add .
git commit -m "feat: add dsh-pet browser awareness plugin"
git remote add origin https://github.com/<owner>/<repo>.git
git push -u origin main
```

## 发布浏览器扩展 ZIP

生成 ZIP（需要 Python + Pillow）：

```powershell
npm run pack:extension
```

输出位于 `dist/dsh-pet-browser-extension-1.0.0.zip`，其中已经在压缩包顶层包含 `dsh-pet-browser-extension/` 文件夹和 `manifest.json`。推荐在 GitHub 创建 Release（例如 tag `v1.0.0`），把该 ZIP 作为 Release 附件上传，不需要把 `dist/` 提交到 Git。

## 用户如何安装

从仓库 Clone 或下载后，用户按以下顺序操作：

1. 在仓库根目录运行 `node scripts/configure-token.mjs`；
2. 把仓库目录作为本地插件安装到 DSH 并启用；
3. 在 Chrome/Edge 扩展管理页加载 `extension/` 为已解压的扩展；
4. 在桌宠设置里选择“浏览器感知（按需）”作为记忆实现。

详细步骤见 [`DETAIL.zh.md`](DETAIL.zh.md)。

## 安全提醒

- 配对令牌只保护本机 `127.0.0.1:7341` 桥接，**不是**用来保护公网服务的凭据；不要在任何 Issue、截图、提交或 Release 中公开它。
- 如果令牌曾经误提交，请立刻在本地运行 `node scripts/configure-token.mjs --force` 轮换，并重新加载扩展和 DSH 插件。
- 扩展需要 `http://*/*` 和 `https://*/*` 主机权限才能读取任意网页的选中文字；如果以后缩小权限范围，需要同步更新安装说明和隐私说明。
