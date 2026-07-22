# BuildSafe 前端协作指南

本仓库是建筑安全智能监控平台的 Vue 3 前端，当前已接入摄像头配置、HLS 实时监控、聚合 AI 风险事件、人工复核和风险报警处理。后端 AI 服务组合 PPE、香烟和烟火三套检测模型，前端只消费后端归一化后的风险契约，不直接解析模型原始类别。

## 1. 分支与技术栈

- 开发分支：`develop`，不要向 `master` 提交或推送。
- 提交信息使用中文约定式格式，例如：`feat(风险): 接入AI证据复核与报警处理`。
- 技术栈：Vue 3、TypeScript、Vite、Vue Router、Pinia、Axios、Element Plus、Lucide、hls.js。
- Docker 构建固定使用 Node.js `22.18.0`，生产容器使用 Nginx。

提交前不要加入 `.env`、`node_modules`、`dist`、测试报告或本地日志。

## 2. Docker 启动

前后端通过外部网络 `buildsafe-safety-net` 通信。先在后端仓库启动服务，再启动前端：

```powershell
Set-Location E:\Code\Service\safety-platform
docker compose up -d --build
docker compose ps

Set-Location E:\Code\Vue\safety-platform-frontend
docker compose up -d --build
docker compose ps
```

浏览器访问：

```text
http://localhost:8080
```

健康检查：

```powershell
curl.exe http://localhost:8080/health
curl.exe http://localhost:8080/api/gateway/health
```

生产 Nginx 使用同源代理：

| 浏览器路径 | 代理目标 |
| --- | --- |
| `/api/` | `http://gateway-service:9000` |
| `/hls/` | `http://nginx-rtmp:8068/hls/` |
| `/health` | 前端容器健康响应 |

`VITE_API_BASE_URL` 必须保持为空，页面只访问同源 `/api`。生产 Nginx 使用 Docker DNS 在请求时解析 `nginx-rtmp`，媒体容器暂时不可用不会阻止前端容器启动。查询参数和原始 `/hls/...` 路径会原样转发。

本地运行 `npm run dev` 时，Vite 默认把 `/hls` 转发到 `http://127.0.0.1:8068`；可通过 `VITE_HLS_PROXY_TARGET` 覆盖。该本地代理不用于 Docker 生产容器。

## 3. 页面与动态菜单

登录后，前端从 `/api/system/menus/current` 获取菜单，并在 `src/router/dynamicRoutes.ts` 注册页面。

| 页面 | 路由 | componentPath | 主要权限 |
| --- | --- | --- | --- |
| 摄像头配置 | `/video/cameras` | `video/cameras/index` | `safety:camera:list` |
| 视频监控 | `/video/monitor` | `video/monitor/index` | `safety:monitor:view` |
| AI 任务配置 | `/ai/config` | `ai/config/index` | `safety:ai-config:view` |
| 风险证据 | `/risk/evidence` | `risk/evidence/index` | `safety:evidence:list` |
| 风险报警 | `/alarms` | `alarms/index` | `safety:alarm:list` |

按钮权限：

- 摄像头：`safety:camera:create|update|check`
- AI 任务：`safety:ai-config:update`
- 证据复核：`safety:evidence:review`
- 报警处理：`safety:alarm:handle`

前端 `v-permission` 只负责隐藏无权操作，最终权限仍由后端校验。

### AI 任务配置页

`/ai/config` 集中展示每个摄像头的任务启用状态、运行状态、抽帧间隔、抓帧超时、累计帧数、连续失败次数、最后成功时间和错误信息。页面同时维护五类 `ai_risk_rule` 的启停状态和 `0.50` 至 `1.00` 置信度阈值。拥有 `safety:ai-config:update` 权限的用户可以编辑任务和规则，并在中文确认框中启动或停止任务；更新请求始终携带当前 `version`，发生 HTTP 409 时需要刷新后重试。

运行状态包括 `STOPPED`（已停止）、`IDLE`（待命）、`RUNNING`（抽帧中）和 `ERROR`（可重试异常）。默认抽帧间隔为 5 秒，配置范围为 1 至 3600 秒；抓帧超时范围为 500 至 15000 毫秒。

## 4. AI 风险证据

风险证据页支持按场地、摄像头、风险类型和复核状态筛选。列表每行代表同一摄像头、风险类型和匿名人员/火源的一次持续事件，展示首次/最近命中时间、持续时间、命中次数、活动状态和最高置信度。详情抽屉通过鉴权 Blob 接口读取图片，不暴露证据卷路径，并提供 FIRST、BEST、LATEST 三类快照切换；每类快照可查看：

- 原图加归一化目标框覆盖；
- 后端生成的标注图片。

前端风险契约固定支持以下五类。PPE 模型负责前三类；独立香烟模型将关联到附近人员的 `cigarette` 映射为 `SMOKING`；用户指定的 Kaggle 烟火模型只将 `fire` 映射为 `OPEN_FLAME`，`smoke` 仅保留为后端原始观察，不作为前端风险事件展示：

| riskType | 中文名称 |
| --- | --- |
| `NO_HELMET` | 未佩戴安全帽 |
| `NO_SAFETY_VEST` | 未穿反光衣 |
| `NO_MASK` | 未佩戴口罩 |
| `SMOKING` | 现场吸烟 |
| `OPEN_FLAME` | 现场明火 |

证据筛选、目标框、监控结果和报警页面只展示上述统一风险类型。旧接口中的 `detectedAt` 仍表示最近命中时间，缺少聚合字段或快照列表的历史响应继续兼容。

复核状态只允许：

```text
PENDING_REVIEW -> CONFIRMED | FALSE_POSITIVE
```

确认风险会生成或合并报警；标记误报不会生成报警。所有复核请求必须携带当前 `version`，HTTP 409 表示数据已被其他操作更新，需要刷新后重试。

相关组件：

- `ProtectedEvidenceImage`：鉴权加载 Blob，并在切换或卸载时释放 Object URL。
- `EvidenceOverlay`：按归一化坐标绘制目标框。
- `RiskReviewPanel`：提交确认风险或误报结论。

## 5. 风险报警

风险报警页支持查询、查看证据关联和处理时间线。状态只能按以下顺序前进：

```text
OPEN -> ACKNOWLEDGED -> CLOSED
```

同一摄像头和风险类型在后端配置窗口内合并到同一未关闭报警。确认和关闭请求都必须提交当前 `version`，防止重复或并发操作覆盖。

## 6. 视频监控

视频监控页保留左侧摄像头列表、中部单画面/四宫格播放器和右侧 AI 结果区。右侧仅在用户拥有 `safety:evidence:list` 时请求当前活动摄像头的最近证据。

播放器使用后端返回的相对 `/hls/{streamKey}/index.m3u8` 地址。hls.js 重连间隔为 `1 / 2 / 5 / 10 / 30` 秒，切换画面或卸载组件时必须销毁实例和定时器。

摄像头配置支持两种接入方式：

- `MANAGED_RTMP`：由 OBS 向后端 Compose 中的媒体服务推流。页面从 `/api/safety/media/config` 读取客户端可访问的 OBS 服务器地址，并与 `streamKey` 分开复制；前端不得展示 Docker 内部服务地址。
- `CUSTOM`：保存 RTSP、RTMP、HTTP 或 HTTPS 视频源。新增时地址必填；编辑时后端不回显凭据，留空表示保留原地址。

前端新增和更新请求始终显式提交 `sourceMode`。托管模式不提交 `sourceUrl`；修改托管流的 `streamKey` 前会提示同步调整 OBS 串流密钥，以及当前直播和 AI 抽帧会短暂中断。

## 7. API 文件

- `src/api/safety/camera.ts`：摄像头配置、检测和播放地址。
- `GET /api/safety/media/config`：返回 `{ publishServerUrl }`，供页面展示客户端可访问的 OBS 发布地址。
- `src/api/safety/aiTask.ts`：AI 任务查询、参数更新和启停控制。
- `src/api/safety/riskRule.ts`：风险规则查询、启停和置信度阈值更新。
- `src/api/safety/evidence.ts`：证据列表、详情、Blob 图片和复核。
- `src/api/safety/alarm.ts`：报警列表、详情、确认和关闭。
- `src/api/request.ts`：令牌、刷新、统一错误提示和响应解包。

普通 API 返回 `{code,message,data,traceId}`，请求封装会返回 `data`；证据 Blob 响应必须直接返回二进制内容，不能按普通 JSON 解包。

## 8. 测试与验收

前端镜像构建会依次执行类型检查、Vitest 和生产构建：

```text
npm run type-check
npm run test:unit -- --run --maxWorkers=2
npm run build-only
```

Docker 验收：

```powershell
Set-Location E:\Code\Vue\safety-platform-frontend
docker compose config
docker compose up -d --build
docker compose ps
docker compose logs --tail=200 frontend
```

页面检查至少覆盖 `1920x1080`、`1440x900`、`1366x768` 和窄屏布局，确认表格、抽屉、图片、目标框、状态标签及操作按钮无重叠或页面级横向溢出。

## 9. 联调顺序

1. 确认后端 `ai-service`、`safety-service`、`gateway-service` 健康。
2. 确认后端 Compose 中的 `nginx-rtmp` 健康；演示流可由后端 `demo` profile 启动，真实流由 OBS 推送。
3. 启动前端容器并登录。
4. 在摄像头配置页复制 OBS 服务器与串流密钥，推流后确认 HLS 状态为在线。
5. 启动摄像头 AI 任务，等待推理和证据生成。
6. 在风险证据页复核结果，确认风险后进入风险报警页处理。
7. 停止推流后确认历史证据与报警仍可查询。

`D:\VideoUtil` 仅作为 Windows 本地替代链路和 OBS 工具包；它与后端媒体容器会竞争 `1935/8068` 端口，同一时间只能启用一套。

开发种子账号为 `admin / Admin@123456`；已有数据库卷若已修改密码，以实际数据为准。

## 10. 提交前检查

```powershell
git status --short --branch
git diff --check
docker compose config
docker compose up -d --build
git diff --stat
```

确认当前分支为 `develop`，并检查所有新增提示、确认框、空状态和错误信息均为中文。

## 11. 高德地图配置

`/dashboard` 使用高德地图 JavaScript API 2.0 展示施工场地定位，场地新增和编辑弹窗支持地图选点、拖动标记、地址定位及逆地理编码。

本地开发在 `.env.local` 中配置：

```text
VITE_AMAP_KEY=高德Web端Key
VITE_AMAP_SECURITY_CODE=高德安全密钥
```

Docker Compose 构建会从同名环境变量向 Vite 构建阶段传递配置；可将配置放在前端目录的 `.env` 中供 Compose 读取。本地 `.env`、`.env.local` 均不会进入 Docker 构建上下文。真实 Key 不要写入 `.env.example` 或提交到仓库。
