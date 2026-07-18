# 环境模块 API 契约（前后端联调版）

所有响应使用 `{ "code": 0, "message": "ok", "data": ... }`，时间为 ISO-8601 或北京时间字符串。

## 环境与趋势

- `GET /api/monitoring/latest?siteId=site-001`：返回最新采样；字段为 `siteId`、`deviceId`、`collectedAt`、`pm25`、`pm10`、`noise`、`temperature`、`humidity`。
- `GET /api/monitoring/trends?siteId=site-001&metric=pm25&start=...&end=...`：返回按时间升序的采样/聚合序列。
- `GET /api/weather?siteId=site-001`：返回 `temperature`、`humidity`、`windSpeed`、`description`、`source`、`cachedAt`；第三方不可用时仍返回最后缓存，并包含 `degraded: true`。

## 报警与通知

- `GET /api/alarms?siteId=site-001&page=1&size=20&status=`：分页返回环境报警。
- `PATCH /api/alarms/{id}/status`：请求 `{ "status": "待确认|处理中|已关闭", "remark": "" }`；关闭时服务端记录处置人、措施和时间。
- `GET /api/alarms/{id}/notifications`：返回邮件/短信/企业微信等投递记录及失败原因。

报警由服务端根据连续超标规则创建或合并；同工地、同指标、同等级、冷却窗口内的未关闭报警只能保留一条。

## 喷淋

- `GET /api/sprinklers?siteId=site-001`：返回设备状态、当前任务与审计信息。
- `POST /api/sprinklers/{id}/manual-start`：人工启动；状态变为 `MANUAL_RUNNING`，覆盖自动停止策略。
- `POST /api/sprinklers/{id}/manual-stop`：人工停止；终止有效自动任务并记录原因。
- `GET /api/sprinkler-tasks?siteId=site-001&page=1&size=20`：查询自动喷淋任务。

状态枚举：`STOPPED`、`AUTO_RUNNING`、`MANUAL_RUNNING`、`STOPPING_DELAY`、`FAULT`。自动任务应使用 `siteId + deviceId + alarmId` 作为幂等键，并由 Redis 分布式锁保护创建。
