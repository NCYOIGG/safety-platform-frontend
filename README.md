# BuildSafe 前端协作指南

本仓库是 BuildSafe 建筑安全智能监控平台的 Vue 3 前端。当前视频功能包括摄像头配置、HLS 播放、流状态检测、单画面/四宫格监控、有限自动重连和 Docker 反向代理。AI 识别结果区域目前是预留空状态；JavaCV 抽帧、AI 调用和证据列表不属于本阶段范围。

## 1. 分支与协作约定

- 前端开发分支：`develop`。
- `master` 仅作为远端保留分支，开发、合并和推送都不要使用 `master`。
- 提交使用中文版约定式提交，例如：`feat(视频): 新增摄像头配置与HLS监控页面`。
- 提交前检查 `git status`、类型检查和生产构建，不要提交 `.env`、`node_modules` 或构建产物。

## 2. 技术栈和运行要求

| 项目 | 约定 |
| --- | --- |
| Node.js | 推荐 22.18.0（或满足 package.json engines 的 >=24.12.0） |
| 包管理器 | npm |
| Vue | 3.5+ |
| Vite | 8 |
| Element Plus | 2.13+ |
| HLS 播放 | hls.js 1.6.13，Safari 使用原生 HLS |
| 端口（Vite） | 5173 |
| 端口（Docker） | 宿主机 8080 |

建议用 nvm 或 Node 官方安装包准备 Node 22.18.0。安装依赖前先确认：

~~~bat
node --version
npm --version
~~~

## 3. 本地开发

在前端仓库根目录执行：

~~~bat
copy .env.example .env
npm ci
npm run dev
~~~

浏览器访问：

~~~text
http://localhost:5173
~~~

开发环境变量：

~~~dotenv
VITE_API_BASE_URL=
VITE_DEV_PROXY_TARGET=http://localhost:9000
VITE_HLS_PROXY_TARGET=http://127.0.0.1:8068
~~~

`VITE_API_BASE_URL` 保持为空时，浏览器统一使用同源 `/api`，避免把 API 地址硬编码到构建产物。Vite 开发代理把 `/api` 转发到网关，把 `/hls` 转发到宿主机 Nginx 的 8068 端口。若后端或 Nginx 端口变化，只修改对应代理变量。

宿主机必须先启动后端网关和 VideoUtil 的 Nginx。FFmpeg/OBS 的启动顺序和 HLS 地址见工具目录的 README。

## 4. Docker 运行

前端容器和后端容器通过外部网络 `buildsafe-safety-net` 通信。前端 Compose 不负责创建外部网络，首次启动前执行：

~~~bat
docker network inspect buildsafe-safety-net >nul 2>&1 || docker network create buildsafe-safety-net
~~~

在前端仓库根目录执行：

~~~bat
docker compose config
docker compose up -d --build
docker compose ps
~~~

默认页面：

~~~text
http://localhost:8080
~~~

停止：

~~~bat
docker compose down
~~~

当前 Compose 支持通过 `BACKEND_NETWORK` 指定网络名，默认必须保持为 `buildsafe-safety-net`：

~~~dotenv
BACKEND_NETWORK=buildsafe-safety-net
FRONTEND_PORT=8080
~~~

生产镜像中的 Nginx 代理关系：

| 浏览器路径 | 目标 |
| --- | --- |
| `/api/` | `http://gateway-service:9000` |
| `/hls/` | `http://host.docker.internal:8068/hls/` |
| `/health` | 前端容器健康响应 |

`/hls/` 代理关闭缓存和缓冲，确保读取最新切片；Compose 已配置 `host.docker.internal:host-gateway`。容器内不要把宿主机地址写成 `127.0.0.1`。

## 5. 动态路由和菜单

登录后前端从后端 `/api/system/menus/current` 获取菜单，并由 `src/router/dynamicRoutes.ts` 按 `componentPath` 注册页面。视频菜单必须使用以下值：

| 菜单 | routePath | routeName | componentPath | 权限 |
| --- | --- | --- | --- | --- |
| 摄像头配置 | `/video/cameras` | `CameraStreamManagement` | `video/cameras/index` | `safety:camera:list`（按钮/API权限） |
| 实时监控 | `/video/monitor` | `VideoMonitor` | `video/monitor/index` | `safety:monitor:view`（按钮/API权限） |

如果数据库菜单迁移没有执行、`componentPath` 拼写不一致或账号没有权限，直接访问页面可能出现 404 或 403。开发新动态页面时，必须同时补组件映射、菜单迁移和权限种子。

## 6. 视频功能

### 6.1 摄像头配置页

页面：`/video/cameras`，文件：`src/views/video/cameras/index.vue`。

功能：

- 按场地、启停状态、流状态筛选并分页；
- 新增、编辑摄像头流配置；
- 发起 HLS 连通检测；
- 使用统一状态标签展示在线、离线等状态，并兼容检测中/未知状态标签；当前列表不会主动轮询为检测中。
- 不回显完整的已保存源地址；
- 所有操作按钮同时使用 `v-permission`。

表单字段：

| 字段 | 说明 |
| --- | --- |
| 摄像头设备 | 已启用且类型为 `CAMERA` 的设备 |
| 流标识 | 与 FFmpeg/OBS 串流密钥完全一致，1 至 64 位字母、数字、下划线或短横线 |
| 视频源地址 | 仅允许 `rtmp`、`rtsp`、`http`、`https`；编辑时留空表示保留旧值 |
| 启用状态 | `ENABLED` 或 `DISABLED` |

### 6.2 实时监控页

页面：`/video/monitor`，文件：`src/views/video/monitor/index.vue`。

布局为左侧摄像头列表、中间视频宫格、右侧 AI 结果预留区。中间支持单画面和四宫格，蓝色边框表示当前操作画面；先点击画面，再从左侧选择摄像头即可切换该槽位。已分配的摄像头显示画面编号，重复选择时聚焦已有画面，不重复创建播放器。每个画面保持 16:9，显示摄像头名称、场地、在线状态、AI 预留状态和全屏按钮；窄屏下三栏按顺序折行，四宫格在空间不足时仅在宫格内部横向滚动。

监控页先调用播放接口取得服务端生成的相对地址，例如：

~~~text
/hls/test1/index.m3u8
~~~

浏览器通过当前站点的 `/hls/` 代理播放，不要在组件中拼接 Docker 内部地址。

每个槽位独立保护播放地址请求，迟到响应不能覆盖该槽位后来选择的摄像头。从四宫格切回单画面时保留当前活动画面，并卸载其余播放器。

### 6.3 CameraGrid

组件：`src/components/CameraGrid/CameraGrid.vue`，槽位契约：`src/components/CameraGrid/types.ts`。

`CameraGrid` 只负责稳定宫格、活动画面、播放器挂载和槽位状态展示；摄像头分配、重复检查和请求并发控制由监控页负责。槽位必须使用稳定 `id`，不能用摄像头数组下标临时重建全部播放器。

### 6.4 HlsPlayer

组件：`src/components/HlsPlayer/HlsPlayer.vue`。

播放策略：

1. Safari 优先使用原生 HLS。
2. 其他浏览器使用 hls.js 1.6.13。
3. 首次加载超过约 10 秒、原生 HLS 失败或 hls.js 报告致命错误后进入自动重连。
4. 自动重连固定使用 `1 / 2 / 5 / 10 / 30` 秒，最多 5 次；实际播放成功后从第 1 次重新计数，达到上限后保留人工“重新加载”操作。
5. “立即重试”会取消当前等待并从第 1 次重新计数；同一播放器不能存在重叠重连定时器。
6. 切换播放地址或组件卸载时取消加载和重连定时器、销毁 hls 实例、移除媒体事件与媒体源，避免隐藏画面继续占用资源。

直接访问 m3u8 返回 404 通常表示没有活动推流或首个切片尚未生成，不应在播放器中伪造成功状态。

## 7. API 和权限

API 封装位于 `src/api/safety/camera.ts`：

| 方法 | 请求 |
| --- | --- |
| 查询 | `GET /api/safety/cameras` |
| 详情 | `GET /api/safety/cameras/{id}` |
| 新增 | `POST /api/safety/cameras` |
| 更新 | `PUT /api/safety/cameras/{id}` |
| 检测 | `POST /api/safety/cameras/{id}/check` |
| 播放 | `GET /api/safety/cameras/{id}/playback` |

更新请求必须携带服务端返回的 `version`，冲突由后端返回 409。播放接口返回的 `playbackUrl` 是相对地址；前端不应把源地址或完整内部 HLS 地址写入页面。

前端权限指令与后端权限必须一致：

- `safety:camera:list`
- `safety:camera:create`
- `safety:camera:update`
- `safety:camera:check`
- `safety:monitor:view`
- `safety:ai-config:view`
- `safety:ai-config:update`

AI 配置权限是后端和菜单的后续预留项，本阶段没有 AI 配置页面或对应前端 API。视频菜单的 `permission_code` 目前由按钮权限承载，表格中的权限不是动态路由自身的拦截字段；菜单未分配时通常表现为菜单不显示，接口仍由后端鉴权。

前端隐藏按钮不能替代后端鉴权；后端 403 也不能作为不加 `v-permission` 的理由。

## 8. Docker 构建和健康检查

本项目按 Docker 环境交付，不要求在宿主机执行 npm 测试或生产构建。修改后在前端仓库根目录执行：

~~~bat
docker compose config
docker compose up -d --build
docker compose ps
~~~

确认前端容器为运行状态，并打开 `http://localhost:8080/health`。当前仓库保留了单元测试和 Mock E2E 作为 CI/容器环境的回归资产；它们不是本地交付前置步骤，真实摄像头联调仍以 HLS 和页面行为为准。

## 9. 与后端、VideoUtil 联调

建议顺序：

1. 启动 Docker 后端，确认 `gateway-service`、`safety-service` 健康。
2. 在宿主机启动 Nginx-RTMP。
3. 用 FFmpeg 推 `test1` 或用 OBS 推 `webcam1`。
4. 确认宿主机 HLS：`http://127.0.0.1:8068/hls/{streamKey}/index.m3u8`。
5. 启动前端开发服务器或 Docker 容器。
6. 在摄像头配置页保存流标识，等待 5 至 10 秒后点击检测。
7. 检测为 `ONLINE` 后进入监控页播放。

Docker 中的源地址示例（保存到后端配置）：

~~~text
rtmp://host.docker.internal:1935/live/test1
rtmp://host.docker.internal:1935/live/webcam1
~~~

Docker 模式的前端播放地址应使用：

~~~text
http://localhost:8080/hls/{streamKey}/index.m3u8
~~~

Vite 开发模式将端口替换为 `5173`；应用代码本身只使用后端返回的相对 `playbackUrl`。

停止 FFmpeg/OBS 后，重新点击检测才能看到 `OFFLINE`；当前没有后台自动离线轮询。

## 10. 常见问题

### 页面 404 或菜单不显示

检查系统菜单是否包含正确的 `componentPath`，并确认登录用户拥有 `safety:camera:list` 或 `safety:monitor:view`。动态路由是在登录菜单加载后注册的。

### 页面请求 502、网络错误

Docker 模式检查三点：

- 后端网关服务名为 `gateway-service`；
- 前后端都加入 `buildsafe-safety-net`；
- 前端 Nginx 的 `/api/` 和 `/hls/` 代理目标可解析。

本地 Vite 模式检查 `VITE_DEV_PROXY_TARGET` 和 `VITE_HLS_PROXY_TARGET`。

### 播放区显示无流或 404

先打开宿主机状态页 `http://127.0.0.1:8068/stat`，确认对应流标识存在。推流刚启动时等待首个 5 秒切片。`test1` 和 `webcam1` 不能被两个源同时占用。

### 摄像头检测在线但浏览器不能播放

检测发生在后端容器，播放发生在浏览器；两者地址不同。后端使用 `host.docker.internal:8068`，浏览器使用同源 `/hls/` 代理。检查前端 Nginx 或 Vite 的 HLS 代理，不要把容器地址直接交给浏览器。

### 页面出现横向滚动或文字重叠

不要恢复全局的 `min-width: 1180px`。视频页面使用 16:9、网格和可折行布局；新增按钮、状态标签和表格列需在窄屏下检查。

## 11. 提交前检查

~~~bat
git status --short --branch
git diff --check
npm run type-check
npm run test:unit -- --run
npm run build
~~~

确认当前分支：

~~~bat
git branch --show-current
git push origin develop
~~~

只推送 `develop`，不要执行 `git push origin master`。
