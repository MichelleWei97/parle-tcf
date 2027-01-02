# Parle TCF 法语朗读插件

为 TCF Canada 法语学习者设计的 Chrome 扩展。选中文字即可朗读，也能在 BonTCF 阅读去重题库及阅读/听力闪卡中自动朗读网站已经公布的正确答案。

- **手动朗读**：划线、右键或快捷键。
- **自动朗读**：显示正确答案后播放，返回旧题也能重听。
- **两种语音引擎**：本机 / Chrome 语音，以及可选的 Google Cloud Neural2、30 种法国法语 Chirp 3 HD 音色。
- **本地缓存**：相同文字、音色、语速重复播放无需重新请求 Google。
- **无需构建**：直接安装到 Chrome，不需要 Node.js 或 npm。

[下载最新版本（GitHub Releases）](https://github.com/MichelleWei97/parle-tcf/releases/latest) | [版本更新记录](CHANGELOG.md)

## 目录

- [1. 选择安装方式](#1-选择安装方式)
- [2. 安装 Chrome 插件（Mac / Windows）](#2-安装-chrome-插件mac--windows)
- [3. 如何使用](#3-如何使用)
- [4. 可选：配置 Google Cloud](#4-可选配置-google-cloud)
- [5. Mac：部署本地语音服务](#5-mac部署本地语音服务)
- [6. Windows：部署本地语音服务](#6-windows部署本地语音服务)
- [7. 在插件中连接 Google Cloud](#7-在插件中连接-google-cloud)
- [8. 更新、停止与卸载](#8-更新停止与卸载)
- [9. 常见问题](#9-常见问题)
- [10. 费用、隐私及开发](#10-费用隐私及开发)

## 1. 选择安装方式

| | 本机 / Chrome（推荐先试） | Google Cloud（可选） |
| --- | --- | --- |
| 适用系统 | Mac / Windows | Mac / Windows |
| 准备工具 | Chrome 116+ | Chrome 116+、Python 3.12（推荐）、Google Cloud CLI |
| Google Cloud 账号、账单 | 不需要 | 需要自己的项目及账单 |
| 本地语音服务 | 不需要 | 需要 Python 服务 |
| 自动朗读 BonTCF | 支持 | 支持 |
| 音色 | 电脑或 Chrome 已提供的法语声音 | 法国法语 Neural2 / Chirp 3 HD |

**第一次使用？** 先完成第 2、3 节，确认插件可以朗读。如果对声音满意，就不需要配置 Google Cloud、安装 Python 或运行任何终端命令。

本项目的「部署」是把扩展安装在自己的浏览器、可选地把语音服务运行在自己的电脑上；不需要购买服务器，也不需要部署到 Google Cloud 虚拟机。

## 2. 安装 Chrome 插件（Mac / Windows）

### Step 1 — 下载

1. 打开 [最新 Release](https://github.com/MichelleWei97/parle-tcf/releases/latest)。
2. 展开 **Assets**，下载 **`Parle-TCF-vX.Y.Z.zip`**（完整包，版本号以实际发布为准）。不要选网页自动生成的 Source code 压缩包，也不要选仅有扩展文件的 `Parle-TCF-extension-...`（后者没有 Google Cloud 服务）。
3. 解压 ZIP，在其中找到同时包含以下文件的 `Parle-TCF` 文件夹：

   ```text
   Parle-TCF/
     extension/
       manifest.json
     cloud/
       server.py
       requirements.txt
     scripts/
     tests/
     README.md
   ```

4. 将这个完整文件夹移动到自己的用户主目录，并重命名为 **`Parle-TCF-source`**。
   - Mac：在 Finder 按 `Command + Shift + H` 打开用户主目录，例如 `/Users/你的用户名`。
   - Windows：在文件资源管理器地址栏输入 `%USERPROFILE%`（例如 `C:\Users\你的用户名`）。
5. 在下载目录中新建 `Parle-TCF` 文件夹，**复制**（不是移动）源文件夹内的 `extension` 文件夹到这里。最终得到：

   | 系统 | 源文件目录 | Chrome 加载的目录 |
   | --- | --- | --- |
   | Mac | `~/Parle-TCF-source` | `~/Downloads/Parle-TCF/extension` |
   | Windows | `%USERPROFILE%\Parle-TCF-source` | `%USERPROFILE%\Downloads\Parle-TCF\extension` |

   如果下载文件夹的位置被修改过，可以用自己的实际绝对路径。分开保存源代码和扩展，后续更新更容易保留设置。旧用户继续使用原来的扩展路径，不要创建重复扩展。

### Step 2 — 加载到 Chrome

1. 在 Chrome 地址栏手动输入 `chrome://extensions/`，回车。
2. 打开右上角 **Developer mode（开发者模式）**。
3. 点击左上角 **Load unpacked（加载未打包的扩展程序）**，不是 Pack extension。
4. 选择上一步复制的 `extension` 文件夹，即直接包含 `manifest.json` 的那一层。
5. 确认列表出现 **Parle TCF**，并且开关已启用。
6. 点击 Chrome 工具栏的拼图图标，将 Parle 固定到工具栏。

官方参考：[Chrome 加载未打包扩展教程](https://developer.chrome.com/docs/extensions/get-started/tutorial/hello-world#load-unpacked)。

### Step 3 — 试听

打开 Parle 弹窗，保持语音引擎为 **本机 / Chrome 免费**，点击 **试听 / 朗读**。听到法语后即可使用。若找不到法国法语声音，可在操作系统的语音设置中安装 French (France) 语音，然后重启 Chrome。

- Mac：系统设置 → 辅助功能 → Read & Speak（或 Spoken Content）→ 系统语音，下载法国法语声音。
- Windows：设置 → 时间和语言 → 语音（或语言选项），添加法国法语语音；具体菜单可能随 Windows 版本而异。只有 Chrome 能访问的声音才会出现在扩展列表。

## 3. 如何使用

### BonTCF 一键复制题目（v1.5.1）

在阅读或听力去重题库和闪卡，显示正确答案后，点击可拖动浮窗内的 **📋 复制题目**，无需划选文字。复制结果包含法语题目、当前可见的法语原文、页面上实际显示顺序的 A/B/C/D 四个选项，以及 ✅ 正确答案。可直接粘贴到 ChatGPT、Mémo TCF 的相关学习对话或笔记。闪卡需要先选择一次答案，等待正确选项显示。原文折叠时请先展开；没有显示原文时会明确标注；没有显示正确答案时会提醒先显示答案，不会读取隐藏答案。不读取中文翻译或答案解析，不调用 TTS 或 AI，不新增权限。其他网页不显示该按钮。关闭原有浮窗设置也会隐藏复制按钮。



### 手动模式

1. 打开要练习的网页，若安装后网页已在打开状态，先刷新。
2. 鼠标选中法语文字。
3. 点击出现的 **🔊 朗读** 小按钮，也可右键选择「朗读法语」。
4. 点击方块停止，或使用快捷键：

   | 操作 | Mac | Windows |
   | --- | --- | --- |
   | 朗读选区 | Option + Shift + R | Alt + Shift + R |
   | 停止朗读 | Option + Shift + X | Alt + Shift + X |

   快捷键冲突时，到 `chrome://extensions/shortcuts` 自定义。

如果浮动朗读框挡住网站自带的高亮或翻译按钮，按住框左侧的 **⠿** 拖动到任意不遮挡的位置。同一页面内后续选中文字会沿用该位置；双击拖动手柄或刷新网页可恢复默认位置。也可以通过 Tab 聚焦手柄，用方向键调整位置，按 Enter 恢复默认位置。

在插件设置中可选择声音、语速（默认 0.9×）、播放次数（默认 1 次），并点击保存。纯图片、Canvas 中不能选中的文字、部分 PDF 及 Chrome 内置页面不支持浮动朗读按钮。

### Google Docs（1.4.0 起）

Google Docs 的 Canvas 正文不能保证通过普通网页选区 API 取得文字。无需额外安装插件或配置 Google Cloud：

1. 打开 Parle TCF 弹窗，在 Google Docs 朗读区域点击「授权剪贴板朗读」，同意 Chrome 的可选权限。
2. 打开 Google Docs 编辑页面，选中需要朗读的法语，按 Command+C（Mac）或 Ctrl+C（Windows）复制。
3. 按 Option+Shift+D（Mac）或 Alt+Shift+D（Windows）朗读已复制的文字。请确保复制的是你想朗读的内容。
4. 对于能够获取真实 DOM 选区的 Docs 视图，也可尝试原快捷键 Option/Alt+Shift+R；如果无法获取，会提示使用复制快捷键。

此功能只在 Google Docs 编辑页、主动触发专用快捷键且授予权限时读取剪贴板，不会自动监控或写入剪贴板，也不会编辑文档。使用相同的语音引擎、音色、语速、重复次数和缓存，单次最多 1000 字符。可在弹窗撤销剪贴板授权。未授权时仍可手动复制粘贴到试听框。快捷键冲突时，在 chrome://extensions/shortcuts 重新设置。

### 自动模式（BonTCF）

1. 打开 [BonTCF 阅读去重题库](https://www.bontcf.com/practice/reading/dedupe) 新版页面，或 [阅读闪卡](https://www.bontcf.com/practice/reading/flashcards)、[听力闪卡](https://www.bontcf.com/practice/listening/flashcards)。
2. 打开 Parle 弹窗，将朗读模式选为 **自动 BonTCF 正确答案**。
3. 点击答案或「显示答案」。网站实际显示绿色正确选项（✓）后，插件会朗读该选项中的法语。

闪卡模式中，点击任意一个选项或按 A/B/C/D，网站公布正确选项后自动朗读一次（仍遵循设置中的重复次数）。已经打开的已答卡片、评分、翻页或页面重绘不会误触发；重新作答同一道闪卡时可以再次朗读。即使你选错，也只朗读网站标记的正确答案。阅读去重题库中，停留在同一道题时，点击「隐藏答案」再点击「显示答案」可重新朗读正确答案，每次重新显示播放一次。滚动、普通 DOM 重绘或高亮不会重复触发；切换到另一题后再返回旧题，也可重新朗读已显示的正确答案。后台标签页不会自动朗读，手动功能在两种模式下均可使用。不读取隐藏答案，也不会替你作答。

## 4. 可选：配置 Google Cloud

希望使用更自然的法国法语音色时，再完成本节。Mac 与 Windows 的 Google Cloud 配置相同。

### Step 1 — 创建自己的 Google Cloud 项目

1. 用自己的 Google 账号打开 [Google Cloud Console](https://console.cloud.google.com/)。
2. 点击页面上方项目选择器 → 新建项目（New Project），给项目取名，例如 `Parle TCF`。
3. 记下项目的 **Project ID（项目 ID）**，而非显示名称。每个人的 ID 不同。
4. 打开 [Billing（账单）](https://console.cloud.google.com/billing)，将自己的项目关联到有效的账单账户。Google Cloud 可能要求付款方式；使用免费额度也需要满足其计费条件。
5. 打开 [Cloud Text-to-Speech API](https://console.cloud.google.com/apis/library/texttospeech.googleapis.com)，确保顶部选中了自己的项目，点击 Enable（启用）。不要启用不相关的 API。

无需创建 API Key、下载服务账号密钥、或使用项目作者的 Google Cloud 账号。

### Step 2 — 安装 Python 和 Google Cloud CLI

- **Mac**：从 [Python 官网](https://www.python.org/downloads/) 安装 Python 3.12（推荐），再根据 [Google Cloud CLI 官方安装指南](https://docs.cloud.google.com/sdk/docs/install-sdk) 选择 macOS 对应架构。
- **Windows**：从 [Python 官网](https://www.python.org/downloads/windows/) 安装 Python 3.12，安装时勾选 Add Python to PATH（若安装器提供），再从 [官方指南](https://docs.cloud.google.com/sdk/docs/install-sdk) 下载 Windows Google Cloud CLI 安装器并完成安装。CLI 自带的 Python 不替代本项目需要的独立 Python。

安装后重新打开 Mac 的 Terminal（终端）或 Windows 的 PowerShell：

Mac：

```bash
python3 --version
gcloud --version
```

Windows（PowerShell）：

```powershell
py -3.12 --version
gcloud --version
```

如果 Windows 没有 `py` 命令，但 `python --version` 显示兼容的 Python 3 版本，后续可用 `python` 代替 `py -3.12`。如果 `gcloud` 不识别，重新打开终端，或使用安装器创建的 Google Cloud SDK Shell 完成下一步。

### Step 3 — 登录及授权（两个系统相同）

依次执行以下命令（将所有 `YOUR_PROJECT_ID` 替换为 Step 1 记下的真实项目 ID）：

```sh
gcloud init
gcloud config set project YOUR_PROJECT_ID
gcloud services enable texttospeech.googleapis.com --project=YOUR_PROJECT_ID
gcloud auth application-default login
gcloud auth application-default set-quota-project YOUR_PROJECT_ID
```

- `gcloud init` 会打开浏览器，登录后选择自己的项目。如果提示 Compute Engine API 未启用、无法设置 region/zone，但最后显示 CLI 已配置完成，可以忽略该 Compute Engine 提示；本工具不需要 VM。
- `gcloud auth application-default login` 是另一次授权，**不要跳过**。在 Google 登录页面确认同意 Google Cloud 所需权限。如果出现 `cloud-platform scope is required but not consented`，重新执行登录并允许所需的权限。
- 最后两个命令成功通常会显示凭据已保存，以及 quota project 已添加的信息。
- 如果因为权限不足无法设置 quota project，请找自己的项目管理员确认 Service Usage Consumer 等必要权限。

这一步建立应用默认凭据（ADC），Python 会自动使用，凭据留在自己的电脑上。不要把 ADC 文件或登录令牌发给其他人。[官方认证指南](https://docs.cloud.google.com/text-to-speech/docs/authentication)

完成本节后，根据操作系统继续第 5 节或第 6 节。

## 5. Mac：部署本地语音服务

推荐使用项目提供的安装脚本。它会在当前 macOS 用户下创建 Python 虚拟环境、安装依赖，并把服务注册成 LaunchAgent；以后登录 Mac 时自动运行，**不需要一直打开 Terminal**。

### Step 1 — 运行安装脚本

如果之前手动启动过 `server.py`，先回到原终端按 Ctrl+C 停止。

按照第 2 节的示例目录，在 Terminal 执行：

```bash
cd "$HOME/Parle-TCF-source"
bash scripts/install.sh "$HOME/Downloads/Parle-TCF/extension"
```

如果使用的是其他源码目录或 Chrome 扩展路径，请按实际路径修改，两个目录应分开。不要使用 `sudo`。

第一次安装需要联网下载 Python 依赖。看到下面的提示，说明本地服务已经开始监听端口：

```text
Parle service is listening on localhost:8765.
```

### Step 2 — 复制本地 Token

```bash
cat "$HOME/.parle-tcf/token"
```

终端会显示随机 Token。仅复制到自己的 Parle 插件设置，不要截图、上传或共享。

### Step 3 — 重新加载插件

到 `chrome://extensions/`，点击原 Parle 扩展的重新加载按钮，然后刷新 BonTCF。继续第 7 节连接语音。

安装脚本保留已有的本地 Token、音频缓存、用量统计及 Google ADC。服务安装在 `~/Library/Application Support/Parle TCF/cloud`。如果仅需临时运行服务或排查问题，也可使用：

```bash
cd "$HOME/Parle-TCF-source/cloud"
python3 -m venv .venv
./.venv/bin/python -m pip install -r requirements.txt
./.venv/bin/python server.py
```

手动方式需要保持终端运行，Ctrl+C 停止。不要和后台 LaunchAgent 同时启动。

## 6. Windows：部署本地语音服务

Windows 暂无项目自带的一键安装脚本，使用下面的 PowerShell 命令即可部署。首先按第 4 节完成 Google Cloud 认证。

### Step 1 — 安装 Python 依赖

打开普通 PowerShell（不需要管理员权限）：

```powershell
cd "$HOME\Parle-TCF-source\cloud"
py -3.12 -m venv .venv
.\.venv\Scripts\python.exe -m pip install -r requirements.txt
```

这里直接使用虚拟环境内的 Python，**不需要激活虚拟环境或改变 PowerShell 执行策略**。第一次安装需要几分钟。

### Step 2 — 启动服务

仍在同一个 PowerShell 中执行：

```powershell
.\.venv\Scripts\python.exe server.py
```

成功后会显示类似：

```text
Parle TCF 本地服务: http://127.0.0.1:8765
请将下面的 Token 填入 Chrome 插件设置（勿分享）:
<你的随机 Token>
```

复制自己的 Token，保持这个 PowerShell 窗口打开，然后继续第 7 节。不要复制示例文字或使用别人的 Token。

忘记 Token 时，可另开 PowerShell 执行：

```powershell
Get-Content "$HOME\.parle-tcf\token"
```

以后无需重复安装依赖。每次开机后如果未设置后台启动，只需运行：

```powershell
cd "$HOME\Parle-TCF-source\cloud"
.\.venv\Scripts\python.exe server.py
```

按 Ctrl+C 可停止手动服务。

### Step 3 — 可选：Windows 登录后后台运行

仅在上述手动方式试听成功之后设置。使用 Windows 自带的 **Task Scheduler（任务计划程序）**，不用安装额外软件。

1. 先停止手动服务（Ctrl+C），避免两个服务同时占用端口 8765。
2. 在开始菜单搜索并打开「任务计划程序」，点击 **创建任务（Create Task）**。
3. **常规（General）**：名称填 `Parle TCF`，选择仅在当前用户登录时运行，不勾选最高权限。
4. **触发器（Triggers）**：新建 → 登录时（At log on）→ 当前用户。
5. **操作（Actions）**：新建 → 启动程序（Start a program）。根据实际路径填入下面三项（替换 `你的用户名`；程序和脚本必须真实存在）：

   | 字段 | 示例 |
   | --- | --- |
   | 程序或脚本 | `C:\Users\你的用户名\Parle-TCF-source\cloud\.venv\Scripts\pythonw.exe` |
   | 添加参数 | `"C:\Users\你的用户名\Parle-TCF-source\cloud\server.py"` |
   | 起始于 | `C:\Users\你的用户名\Parle-TCF-source\cloud` |

   `pythonw.exe` 是无控制台窗口的 Python 入口，避免一直打开 PowerShell。若找不到该文件，请继续使用手动方式。
6. **设置（Settings）**：如果有「任务运行超过指定时间则停止」选项，取消该限制；任务已运行时不要启动新实例。笔记本电脑可按需调整只在接通交流电源时运行的条件。
7. 保存，在任务列表找到 `Parle TCF`，右键选择运行。之后在 PowerShell 检查：

   ```powershell
   Test-NetConnection 127.0.0.1 -Port 8765
   ```

   `TcpTestSucceeded : True` 表明端口可连接；最后还要打开 Parle 试听以验证语音服务。需要停用时，在任务计划程序中结束并禁用该任务。

> Windows 手动部署与后台任务说明基于现有跨平台 Python 服务；本项目未提供 Windows 自动安装器，后台任务方案需在自己的 Windows 电脑上验证。如后台启动失败，先禁用任务，再返回 Step 2 手动运行查看错误。

## 7. 在插件中连接 Google Cloud

Mac / Windows 操作完全相同。

1. 点击 Chrome 工具栏上的 Parle 图标。
2. 将 **语音引擎** 选择为 **Google Cloud 高品质**。
3. 在 Google Cloud 声音下选择音色，例如 Chirp 3 HD 的 Aoede、Kore、Leda 或 Charon。所有云端可选声音均为法国法语（`fr-FR`）；保留原 Neural2 音色。
4. 将第 5 或第 6 节拿到的随机 Token 粘贴到 **本地服务 Token**。
5. 点击 **保存设置**，若 Chrome 询问访问权限，只允许该插件连接自己的 `http://127.0.0.1:8765` 服务。
6. 点击 **试听 / 朗读**，确认能听到法语。可再访问 BonTCF，测试手动和自动朗读。

Google Cloud ADC 与本地 Token 是两件不同的事：ADC 让 Python 调用你自己的 Google Cloud；Token 让 Chrome 扩展连接你的电脑上的语音服务。不要填写 Google API Key 或上传任何凭据文件。

## 8. 更新、停止与卸载

### 更新 Chrome 扩展

更新时请保留 Chrome 原先加载的路径，并**重新加载而非删除扩展**，这样可保留模式、音色、Token 等设置。

- 使用 ZIP 的用户：下载新的完整 Release 并解压到另一个临时目录。将新 `extension` 中的文件复制、覆盖到原 Chrome 加载的 `extension` 中。仅本机语音的用户做到这一步即可。
- Mac 已安装 Google Cloud 后台服务：从新解压的源码目录运行 `bash scripts/install.sh "$HOME/Downloads/Parle-TCF/extension"`（如果原扩展目录不同，请指定实际路径）。服务和扩展会一起更新。保留原有 ADC、Token、缓存。
- Windows 已安装 Google Cloud：先 Ctrl+C 停止手动进程，或在任务计划程序结束后台任务。将新版本的 `cloud/server.py` 和 `cloud/requirements.txt` 复制覆盖到原 `Parle-TCF-source/cloud` 中（保留 `.venv`），再执行：

  ```powershell
  cd "$HOME\Parle-TCF-source\cloud"
  .\.venv\Scripts\python.exe -m pip install -r requirements.txt
  .\.venv\Scripts\python.exe server.py
  ```

  确认能运行后，如果之前配置了后台任务，就 Ctrl+C 停止手动进程并重新运行任务。

完成后，在 `chrome://extensions/` 点击原插件的重新加载按钮并刷新 BonTCF。

### Mac：用 Git 更新（可选）

面向已安装 Git、喜欢用命令行的用户。公共仓库使用 HTTPS 克隆即可，不需要配置 SSH Key。

```bash
cd "$HOME/Documents"
git clone https://github.com/MichelleWei97/parle-tcf.git
cd parle-tcf
bash scripts/update.sh
```

已经 clone 过的用户，只需：

```bash
cd "$HOME/Documents/parle-tcf"
bash scripts/update.sh
```

`update.sh` 会拉取已发布的版本标签，选择最高稳定版本并安装到默认路径 `~/Downloads/Parle-TCF/extension`。如果 Chrome 原加载路径不同，将实际绝对路径作为参数传入。该脚本会安装并启动 Mac 云端服务；只用本机语音的用户可使用上述 ZIP 更新方式。

### 停止服务 / 卸载

- Mac 后台服务：在源码目录执行 `bash scripts/stop.sh`，会停止当前运行的服务但保留登录时自动启动的配置。如果不再需要自动启动，按照脚本提示移出 LaunchAgent 文件。
- Windows：手动服务按 Ctrl+C 停止；任务计划程序中的服务，结束并禁用对应任务。
- 删除扩展：在 Chrome 扩展管理页选择移除 Parle；这不会自动删除本地缓存、Google 凭据或后台服务，请先按上文停止服务。
- 若不再使用自己的 Google Cloud 项目，可以在 Google Cloud Console 检查账单并按需要禁用 Text-to-Speech API。若其他工具也使用同一项目或 ADC，不要随意撤销共享凭据。

## 9. 常见问题

| 问题 | 怎么解决 |
| --- | --- |
| Chrome 提示没有 manifest.json | 选择直接包含 manifest.json 的 extension 文件夹，不是整个 ZIP 或项目根目录。 |
| 没有显示朗读小按钮 | 刷新网页；确认扩展已启用、浮动按钮已开启。也可右键或使用快捷键。 |
| 点击显示答案没有自动朗读 | 确认已选择自动模式，在 BonTCF 阅读去重题库新版页面或阅读/听力闪卡，正确选项已显示。闪卡需要先实际选择答案。切到另一题后返回可重新播放，更新后须重新加载扩展并刷新网页。 |
| gcloud 找不到命令 | 安装或重新安装 Google Cloud CLI；关闭并重新打开终端。Windows 也可使用 Google Cloud SDK Shell。 |
| Google 登录成功但 ADC 不存在 | 另行执行 `gcloud auth application-default login`，同意 Cloud 权限，再设置 quota project。 |
| 本地服务 Token 无效 | 重新读取自己的 `~/.parle-tcf/token`（Windows: `$HOME\.parle-tcf\token`），重新填写保存；不要填 Google API Key。 |
| 无法连接本地服务 | 确认服务正在运行，允许扩展连接 localhost，且端口 8765 未被其他程序占用。 |
| Google Cloud 请求失败 | 检查自己的 ADC 登录、项目 ID、API 启用、账单和权限。 |
| 达到月度上限 | 切换到本机语音，或等待下个 UTC 月份；不得通过删除数据库来绕过额度保护。 |
| pip 提示有新版本 | 这通常只是通知，不代表安装失败；没有必要为了这条提示更新 pip。 |

检查端口（不要将服务暴露到公网）：

Mac：

```bash
lsof -nP -iTCP:8765 -sTCP:LISTEN
```

Windows PowerShell：

```powershell
Test-NetConnection 127.0.0.1 -Port 8765
```

Mac 后台服务报错时可在自己的电脑私下查看 `~/Library/Application Support/Parle TCF/logs/server-error.log`。不要公开原始日志或 Token；启动日志可能包含本地服务 Token。

## 10. 费用、隐私及开发

### 费用和缓存

- 本机模式不调用本项目的 Google Cloud 付费 API；如果系统只提供在线声音，文本可能被传送给相应语音提供商。
- Google Cloud 价格及免费额度以 [官方价格表](https://cloud.google.com/text-to-speech/pricing) 为准。Neural2 与 Chirp 3 HD 的价格不同，达到免费额度后按实际计费量收费。
- 本服务按 UTF-8 字节保守统计新生成请求，每个 UTC 月份共设 700,000 字节的本地上限。相同文本、音色与语速复用 SQLite 缓存，重复播放次数也不增加合成请求；换音色或语速可能产生新的缓存。
- 这并非 Google Cloud 的账单硬上限，其他客户端使用量不受此服务控制。建议设置 [Google Cloud 预算提醒](https://console.cloud.google.com/billing)，预算提醒不等于硬性封顶。

### 隐私和安全

- Google Cloud 模式会将需要朗读的文本发送给 Google。不要朗读机密文字。
- Python 服务仅监听本机地址 `127.0.0.1:8765`，由随机 Token 验证，不应对公网开放。
- 音频和用量数据库保存在用户主目录下的 `.parle-tcf/speech.sqlite3`，未加密；Token 存在 `.parle-tcf/token`。如果需要清空音频，应停止服务后仅删除 SQLite 的 cache 表中记录（保留 usage 表）。
- 仓库和发布包不需要项目作者的 API Key 或 Google 凭据；每个用户自行配置 Google Cloud 项目和 ADC。不要把自己的 Token、ADC、日志或数据库提交到 GitHub。
- 本扩展是独立学习工具，未发布至 Chrome Web Store，也不是 BonTCF 或 Google 官方产品。

### 开发与 CI/CD

- `extension/`：Chrome Manifest V3、JavaScript、HTML、CSS，无第三方 npm 依赖。
- `cloud/`：Python 本地语音服务、Google Cloud ADC、SQLite 缓存。
- `scripts/`：Mac 安装、更新、停止和发行包构建。
- `tests/`：自动朗读测试。
- `bash scripts/check.sh`：在 Mac / Linux 或 CI（需要 Node.js、Python）运行 JavaScript、Python 与 manifest 检查；无需真实 Google Cloud 凭据。
- GitHub Actions 在 main 的 push、PR 以及手动触发时测试代码并构建发布包。main 测试成功后，若 manifest 版本尚未发布，则创建对应的 GitHub Release/tag；已存在的版本不会覆盖。
- 更新功能时递增 manifest 版本、维护 [CHANGELOG](CHANGELOG.md)，然后在 Chrome 中重新加载和刷新测试页面。Windows 安装与实际 Google Cloud 播放需在目标设备上验证。
