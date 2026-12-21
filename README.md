# Parle · TCF 法语朗读插件

适用于 Chrome 116+，专门为选中网页的法语选项后朗读设计。无需注册、无需构建。默认使用本机语音。

## 1. 安装（Mac）

1. 解压 Parle-TCF.zip，保留整个文件夹。
2. 在 Chrome 地址栏打开 `chrome://extensions/`。
3. 右上角打开 **Developer mode（开发者模式）**。
4. 点击 **Load unpacked（加载已解压扩展程序）**，选择解压后的 **Parle-TCF/extension** 文件夹（里面有 manifest.json）。
5. 打开原来的刷题网页并刷新。可把 Parle 固定到工具栏。

## 2. 使用

- 鼠标拖选答案的文字，小工具条出现，点击「🔊 朗读」。点方块停止。
- 或选中文字后右键 → 朗读法语。
- 快捷键：Mac Option + Shift + R（朗读），Option + Shift + X（停止）。若冲突，在 `chrome://extensions/shortcuts` 重新设置。
- 点击浏览器工具栏里的插件图标，选择法语声音、语速（默认 0.9×）、播放次数（默认 1 次），保存。可直接试听。
- 若列表没有合适的法国法语声音，在 Mac 系统设置 → Accessibility（辅助功能）→ Read & Speak（或 Spoken Content）→ System Voice 中下载 French (France) 语音。下载后重启 Chrome、检查插件语音列表。默认优先本机法语声音；如果只有在线语音，可能传送文本给其提供商。
- 选择必须是实际网页文字；图片或 Canvas 中无法直接选中的答案不支持。不会自动判断题目的正确答案。站点如果限制选择或使用特殊 iframe，需要具体网址才能适配。Chrome 内置页面不支持浮动按钮。PDF 阅读器可能有额外限制。

## 3. 可选：Google Cloud Neural2 / Chirp 3 HD 语音

这部分完全可选。只在对本机法语音色不满意时启用。它通过本地 Python 服务使用你自己的 Google Cloud 项目，不需要把 Google Cloud 凭据复制到 Chrome 扩展中。

### Google Cloud 准备

1. 在 https://console.cloud.google.com/ 创建或选择项目，开通 Billing（账单）。
2. 在 APIs & Services 中启用 Cloud Text-to-Speech API。
3. 安装 Google Cloud CLI： https://cloud.google.com/sdk/docs/install
4. 终端运行以下命令，用你的真实项目 ID 替换 YOUR_PROJECT_ID：

```sh
gcloud init
gcloud config set project YOUR_PROJECT_ID
gcloud services enable texttospeech.googleapis.com --project=YOUR_PROJECT_ID
gcloud auth application-default login
gcloud auth application-default set-quota-project YOUR_PROJECT_ID
```

如遇权限错误，请确认账户有该项目的 Service Usage Consumer 等所需权限。官方认证文档：https://docs.cloud.google.com/text-to-speech/docs/authentication

### 启动本地服务

在 Finder 中找到解压后的 Parle-TCF 文件夹，打开终端，进入此文件夹下的 cloud 目录。示例（请按实际解压路径修改）：

```sh
cd ~/Downloads/Parle-TCF/cloud
python3 -m venv .venv
source .venv/bin/activate
python -m pip install -r requirements.txt
python server.py
```

终端会显示一个随机生成的本地 Token。复制该 Token（不是 Google API Key），打开 Chrome 插件，切换「Google Cloud」，选择 Neural2 或 Chirp 3 HD 声音，填入 Token，然后点保存并同意仅访问 localhost 的权限。点击试听。终端服务需要保持运行；按 Ctrl+C 停止。

下次使用只需再次进入 cloud 文件夹、激活 .venv、运行 python server.py。Token 不变。

### 成本与隐私

- 本机模式不使用此付费 API。Google Cloud 模式在手动朗读、试听、快捷键或开启自动模式后检测到正确答案时，发送对应法语文本给 Google。
- 根据 Google Cloud 价格表，Neural2 和 Chirp 3 HD 的每月免费用量各为 100 万字符（可能变化，且需启用账单）：https://cloud.google.com/text-to-speech/pricing
- 本机服务按 UTF-8 字节保守记录每月最多 700,000 字节的新文本生成请求；同一句话、同声音、同语速自动缓存 MP3，反复播放不再调用 Google API，重复次数也不增加请求。
- 服务使用 UTC 月份统计。这不是 Google 官方账单上限；其他客户端/项目使用量、计费规则变化等不受本服务控制。建议另设 Google Cloud 预算提醒，了解预算提醒并非硬性费用封顶。
- 本机服务监听 127.0.0.1:8765，需要随机 Token；不要对外暴露该端口或共享 Token。音频与用量数据保存在 `~/.parle-tcf/speech.sqlite3`（本机磁盘，未加密）；本地访问 Token 保存在 `~/.parle-tcf/token`。不要朗读机密文本。
- 如需清空音频，停止服务后在 SQLite 中执行 `DELETE FROM cache;`（保留 usage 表，避免重置本地计数）。不要删除整个数据库来清空音频。
- 本扩展是个人学习工具，未发布到 Chrome Web Store。Google Cloud 模式的真实端到端调用需要你的账户和已开通服务；没有实际凭据时只能完成静态检查和模拟测试。

## 4. 开发与检查

- extension/: Manifest V3、JS、HTML、CSS，无第三方 npm 依赖。
- cloud/: Python 本地服务，Google Cloud ADC、SQLite 音频缓存和用量限制。
- 测试（无需 Google Cloud 凭据）：`cd cloud && python3 -m unittest -v`。
- 修改扩展后，在 chrome://extensions/ 点击重新加载，并刷新刷题网页。

## 5. v1.1 新功能：BonTCF 自动正确答案朗读

适配 https://www.bontcf.com/practice/reading/dedupe （阅读去重题库新版页面）。
在插件设置顶部选择「手动」或「自动」。模式切换立即保存，无需重新保存其他设置。
自动模式在网站已经显示绿色正确答案（.ew-correct + ✓）后才朗读该选项的法语部分；即使选错也会朗读网站显示的正确答案。每个 BonTCF canonical question ID 在当前页面生命周期内只自动朗读一次，刷新网页后重新计数；在后台标签页不自动朗读。手动功能在两种模式下均可使用。
未改动 Python 后端、缓存、语音设置及原先手动朗读代码。自动模式复用原先的朗读 API 和语速/次数设置。
更新方式：用压缩包里的 extension 文件夹内文件覆盖现有 extension 文件夹的同名文件并添加新文件；不要删除旧扩展或替换 cloud 文件夹。到 chrome://extensions 点击原插件的重新加载，然后刷新 BonTCF 网页。保留原插件的路径即保留其 Chrome 本地设置。
自动功能测试：在项目根目录运行 `node --test tests/auto.test.js`。

## 6. GitHub CI/CD 和 Mac 自动后台服务

主仓库： https://github.com/MichelleWei97/parle-tcf （私有）

- CI：main push、PR 和手动触发，执行 JavaScript/Python 测试和 manifest 检查，构建全包及纯扩展 ZIP。
- CD：main 上测试成功后，若 manifest 版本尚未发布，自动创建对应 GitHub Release/tag，并上传两个 ZIP；更新功能时递增 manifest 版本，维护 CHANGELOG。
- 安装包不包含虚拟环境、Google ADC、Token、数据库或日志。GitHub Actions 不调用真实 Google API。
- macOS 安装前停止原先手动运行的 server.py（Ctrl+C）。如果当时是 nohup 后台进程，请先停止该进程，再安装。
- 在已登录 GitHub 且拥有仓库权限的电脑上 clone（SSH 或 HTTPS），或下载并解压 GitHub Release 全包。

```sh
# 如果你的 GitHub SSH 已配置：
git clone git@github.com:MichelleWei97/parle-tcf.git
cd parle-tcf
# 首次安装（指定当前 Chrome 加载的原扩展目录，保留 Chrome 设置）
bash scripts/install.sh "$HOME/Downloads/Parle-TCF/extension"
# 后续发布更新后，执行：
bash scripts/update.sh "$HOME/Downloads/Parle-TCF/extension"
```

默认路径需要与你实际 Chrome 加载的 extension 路径一致，脚本支持传入不同绝对路径。第一次运行 install.sh 会将 Python 服务部署到 ~/Library/Application Support/Parle TCF/cloud，安装依赖并注册 LaunchAgent，以后登录时自动启动。已有 ~/.parle-tcf 中的 Token、额度计数和音频缓存不变。Google ADC 登录不会被修改。脚本将更新扩展文件并备份旧扩展；完成后在 chrome://extensions/ 点击原扩展重新加载并刷新 BonTCF（Chrome 不会自动重新加载未打包扩展）。
如果要停止服务，运行 `bash scripts/stop.sh`。该脚本不删除配置、缓存或凭据。
release 对个人私有仓库可见；未发布到 Chrome Web Store。版本已存在时 CI 会继续执行，但不会覆盖已经发布的 Release。

## 7. v1.3 新功能：法国法语 Chirp 3 HD

在插件中选择 Google Cloud，再从语音下拉框内的 Chirp 3 HD 女声或男声分组选择。新增 30 种法国法语 (fr-FR) 音色，不包含 fr-CA；原 Neural2 音色仍保留。建议先试听 Kore、Aoede、Leda 或 Charon。语速、重复次数、手动和自动朗读均可用。切换音色会产生新的缓存键，仍与 Neural2 共用本地每月 700,000 UTF-8 字节上限。官方说明：https://docs.cloud.google.com/text-to-speech/docs/chirp3-hd
