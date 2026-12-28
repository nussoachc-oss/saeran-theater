# 和Saeran走进剧场
本地记录已观舞台剧、音乐剧、话剧、舞剧、舞蹈剧场、音乐会、演唱会等演出的轻量应用。粉色与薄荷色为主，蛋糕、冰淇淋、糖果作为视觉元素；数据、图片和提醒设置都保存在当前浏览器本地。
![观剧日历](preview-calendar.png)
| 我的剧目 | 剧目详情 |
| --- | --- |
| ![我的剧目](preview-library.png) | ![剧目详情](preview-detail.png) |
| 新增 / 编辑 | 日程提醒 |
| --- | --- |
| ![新增 / 编辑](preview-form.png) | ![日程提醒](preview-reminders.png) |
<p>
  <img src="preview-mobile-library.png" width="250" alt="手机端 · 我的剧目">
  <img src="preview-mobile-detail.png" width="250" alt="手机端 · 剧目详情">
  <img src="preview-mobile-form.png" width="250" alt="手机端 · 新增剧目">
</p>
## 功能
- **观剧日历**：按月查看，演出当天用大图海报铺满日期格，日期和当天多场数量显示在海报上；选择日期可查看当天的剧目、时间、剧场与座位。支持切换月份和回到今天。
- **我的剧目**：新增、编辑、删除剧目；按状态（想看 / 待观演 / 已观演）、类型筛选，按剧名、剧场或类型搜索。
- **海报与剧照**：上传 1 张海报和最多 4 张剧照，图片在浏览器内压缩后保存；日历和详情页展示海报，详情页可查看剧照。
- **10 分制评分**：支持 0.5 分步进，0–10 分；详情页显示评分与 `/10`。
- **剧场地座**：记录剧场、楼层、座位号，支持输入联想。
- **观演与开票提醒**：为剧目设置观演日期时间、开票日期时间，分别开关提醒；设置观演/开票提前量。到达提醒时间时弹出应用内提示；授权后弹出浏览器通知。
- **提醒日历**：按“观剧日程 / 开票日程”分组显示即将到来的提醒；支持导出全部 `.ics`，详情页支持导出单个剧目的 `.ics`，导入系统日历后可获得系统级闹钟提醒。
- **数据备份**：导出 JSON 备份（包含图片和设置），导入备份时覆盖当前数据；移除示例剧目、清空全部数据。
- **PWA**：本地服务下可安装到桌面，Service Worker 缓存应用外壳，断网后仍能打开。手机浏览器可通过同一 Wi-Fi 的局域网地址访问。
- **响应式**：桌面端侧栏；手机端顶部栏 + 底部导航；新增/编辑在手机上为全屏表单。
> “示例剧目”共 5 条，首次打开时会自动放入，方便直接看到日历、海报、评分、提醒等效果。修改示例后，它会作为你的剧目保留；只删除尚未修改的示例，使用“数据与设置 → 移除示例”。
## 快速开始
### 直接打开
双击 `start.bat`，或直接双击 `index.html`。不需要安装任何依赖。
直接打开时使用 `file://`，字体已内嵌，上传和本地存储正常。需要浏览器通知、PWA 安装或离线缓存时，建议使用下面的本地服务方式。
### 本地服务（推荐，用于通知 / PWA / 离线）
双击 `start-server.bat`。它会用本机 Node 或 Python 在 `127.0.0.1:8788` 启动静态服务（窗口会最小化）并打开浏览器；不用时关闭任务栏里的 `和Saeran走进剧场 · 本地服务` 窗口即可。也可以手动运行：
```bash
node serve.mjs 8788 127.0.0.1
# 或
python -m http.server 8788 --bind 127.0.0.1
```
然后打开 <http://127.0.0.1:8788/>。浏览器地址栏出现“安装”时，可安装为桌面应用。
### 同一 Wi-Fi 下用手机访问
双击 `start-mobile.bat`，保持窗口开启；让手机和电脑连接同一个 Wi-Fi，在手机浏览器打开窗口显示的局域网地址，例如：
```text
http://192.168.1.2:8788/
```
手机和电脑的数据分别保存在各自浏览器中，不会自动同步；通过“数据与设置 → 导出备份 / 导入备份”迁移。
> **重要：** `file://` 直接打开和 `http://127.0.0.1:8788` 是两种不同的浏览器来源，本地数据互不相通。请固定使用一种入口；需要换入口时先导出备份再导入。手机、电脑之间也一样。
### 部署到 HTTPS 静态网址（手机可打开）
这是一个纯静态应用，不需要服务器、数据库或后端。可以直接使用 **`saeran-theater-deploy.zip`**：压缩包根目录就是 `index.html`，解压后是一个可直接部署的站点。
**Netlify Drop（最简单）**
1. 打开 <https://app.netlify.com/> 并登录免费账号。
2. 打开 <https://app.netlify.com/drop>。
3. 把 `saeran-theater-deploy.zip` 拖进页面；如果页面不识别 zip，就先解压，再拖入解压后的文件夹。
4. 等待几秒，会得到一个类似 `https://xxxx.netlify.app` 的 HTTPS 地址。
5. 手机浏览器打开这个地址。Android Chrome 可在菜单里选择“安装应用 / 添加到主屏幕”；iPhone Safari 点击分享 →“添加到主屏幕”。
6. 以后更新时，在同一个站点的 Deploys 页面重新上传新的部署包即可，网址不会变。
**Cloudflare Pages（备选）**
登录 <https://dash.cloudflare.com/> → Workers & Pages → Create → Pages → Direct Upload，上传 `saeran-theater-deploy.zip` 或解压后的文件夹，完成部署后即可获得 HTTPS 地址。
**GitHub Pages**
1. 登录 GitHub，新建一个 **Public** 仓库，例如 `saeran-theater`。
2. 解压 `saeran-theater-deploy.zip`，把里面的 `index.html`、`fonts.css`、`styles.css`、`app.js`、`manifest.webmanifest`、`sw.js` 和 `assets/` 上传到仓库根目录（不要上传 zip 本身）。
3. 进入仓库的 Settings → Pages，Build and deployment 的 Source 选择 **Deploy from a branch**，Branch 选择 `main`，目录选择 `/ (root)`，保存。
4. 等 1–3 分钟，网址通常是 `https://<GitHub用户名>.github.io/<仓库名>/`；如果仓库名正好是 `<GitHub用户名>.github.io`，网址就是 `https://<GitHub用户名>.github.io/`。
5. 以后更新时，把新文件提交到 `main` 分支即可，GitHub Pages 会自动重新发布。
GitHub Pages 同样支持 HTTPS、PWA 安装（添加到主屏幕）和离线缓存；不需要单独的工作流。免费账号通常需要公开仓库。
如果主要面向国内手机访问，免费托管域名（如 `netlify.app`、`pages.dev`、`github.io`）在部分网络环境下可能偏慢或不稳定；更稳妥的是绑定自己的域名并使用国内可稳定访问的静态托管 / CDN，一般需要实名和备案。
部署后：
- 每台手机、每个浏览器仍各自保存自己的剧目数据，彼此不会自动同步；通过 `导出备份 / 导入备份` 迁移。
- PWA 安装和浏览器通知需要 HTTPS；在手机上打开站点后按提示授权通知。
- 应用关闭后的后台提醒依然需要“导出日历 → 导入系统日历”。
- 如果更新后手机仍显示旧版本，强制刷新一次或清除该站点的缓存后再打开。
## 提醒怎么工作
- 每个剧目可以单独开启 **观演提醒**、**开票提醒**，并填写对应日期与时间。日期输入后会自动填入默认时间（观演 19:30，开票 12:00），仍可手动修改。
- 在“数据与设置”里设置两类提醒分别提前多久：准时、10 分钟、15 分钟、30 分钟、1 小时、2 小时、1 天或 2 天。
- **应用打开时**：到达提醒时间会弹出应用内提示；如果已经授权浏览器通知，还会同时发送系统通知。
- **应用关闭后**：浏览器无法在后台主动弹出本地通知。此时请使用“日程提醒 → 导出日历”或剧目详情里的“导出日历”，把 `.ics` 导入系统日历；导出的日历事件带有闹钟，提前量与设置一致。
- 浏览器通知需要在“日程提醒”或“数据与设置”中点击“开启通知”授权。权限被拒绝后，需要在浏览器站点设置中重新允许。
## 数据与隐私
- 所有数据都保存在当前浏览器的本地数据库中：优先 IndexedDB，不可用时回退到 localStorage。
- 图片会在本机压缩为 JPEG 后保存，不会上传到网络。
- 应用没有账号、没有服务器、没有统计脚本。
- 清除浏览器站点数据、换浏览器或重装系统会导致本地数据丢失，建议定期导出备份。
- JSON 备份包含全部剧目、海报、剧照和提醒设置；导入会覆盖当前全部数据。
- 图片较大时，浏览器本地存储可能达到配额；保存失败时会给出提示，可先备份并清理部分旧剧照。
## 项目结构
```text
saeran-theater/
├─ index.html                # 页面结构、图标与插画符号
├─ fonts.css                 # 内嵌的 ZCOOL KuaiLe / Fredoka 字体
├─ styles.css                # 粉色 + 薄荷视觉系统与响应式布局
├─ app.js                    # 日历、剧目、图片、评分、提醒、备份与导入
├─ manifest.webmanifest      # PWA 清单
├─ sw.js                     # Service Worker（离线缓存）
├─ serve.mjs                 # 零依赖本地 / 局域网静态服务
├─ start.bat                 # 直接打开 index.html
├─ start-server.bat          # 启动本地服务并打开浏览器
├─ start-mobile.bat          # 局域网服务，供同一 Wi-Fi 的手机访问
├─ assets/
│  ├─ icon.svg / icon-192.png / icon-512.png
│  ├─ icon-maskable-512.png
│  ├─ fonts/                 # 字体源文件及 OFL 许可
│  └─ demo/                  # 5 张示例海报、3 张示例剧照
├─ tests/
│  ├─ cdp.mjs                # 轻量 Chrome DevTools Protocol 驱动
│  ├─ smoke.mjs              # 71 项端到端交互检查
│  ├─ platform-check.mjs     # file://、离线缓存、通知权限检查
│  ├─ quick-preview.mjs      # 重新生成预览截图
│  ├─ make-icons.mjs         # 从 SVG 生成 PNG 图标
│  ├─ build-fonts.py         # 生成内嵌字体的 fonts.css
│  ├─ package.py             # 生成完整包与静态部署包
│  └─ fixture-poster.png     # 上传测试素材
├─ preview-*.png             # 界面预览
└─ README.md
```
## 浏览器与验证
应用不依赖任何第三方运行时库。已在 Windows Chrome 无头浏览器中验证：
- 日历切换、日期选择、海报显示；
- 剧目新增、编辑、删除、搜索、状态与类型筛选；
- 海报和剧照上传、浏览器内压缩、刷新后本地持久化；
- 10 分制评分（含 10 分与 0.5 分步进）、剧场/楼层/座位记录；
- 观演与开票提醒开关、提前量、到达时应用内提示；
- `.ics` 日历导出、JSON 备份导出与导入、移除示例、清空全部数据；
- 390 × 844 手机视口下的布局与全屏表单；
- `file://` 直接打开和数据持久化；
- Service Worker 离线打开；
- 授予通知权限后的通知状态显示；
- 浏览器控制台没有脚本异常。
测试脚本需要本地服务和 Chrome；运行前启动 `start-server.bat` 或 `node serve.mjs 8788 127.0.0.1`：
```bash
node tests/smoke.mjs
node tests/platform-check.mjs
node tests/quick-preview.mjs
```
Node 需要 22 或更高版本（测试脚本使用内置 WebSocket/fetch）。若 Chrome 不在默认安装路径，可设置环境变量 `CHROME_PATH`。
## 字体与素材
- 中文标题字体：ZCOOL KuaiLe（站酷快乐体），SIL Open Font License。
- 拉丁字母和数字：Fredoka，SIL Open Font License。
- OFL 许可文本保存在 `assets/fonts/`。
- 应用图标、甜品插画和示例海报均为本项目自绘，未使用第三方演出海报图片。
