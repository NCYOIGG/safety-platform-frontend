import { computed, ref } from 'vue'

type Reading = { id: string; collectedAt: string; pm25: number; pm10: number; noise: number; temperature: number; humidity: number }
type Alarm = { id: string; metric: string; level: '预警' | '严重'; value: number; unit: string; status: '新建' | '处理中' | '已关闭'; notification: string; createdAt: string }
const now = () => new Date().toLocaleTimeString('zh-CN', { hour: '2-digit', minute: '2-digit', hour12: false })
const makeReading = (index: number): Reading => ({ id: `ENV-${index}`, collectedAt: now(), pm25: 42 + (index * 11) % 54, pm10: 74 + (index * 15) % 105, noise: 55 + (index * 7) % 32, temperature: 27 + (index % 6), humidity: 59 + (index * 3) % 19 })
const history = ref(Array.from({ length: 12 }, (_, index) => makeReading(index + 1)))
const alarms = ref<Alarm[]>([{ id: 'ENV-ALARM-20260716-001', metric: 'PM2.5', level: '严重', value: 96, unit: 'μg/m³', status: '处理中', notification: '邮件已送达', createdAt: '10:42' }, { id: 'ENV-ALARM-20260716-002', metric: '噪声', level: '预警', value: 84, unit: 'dB', status: '新建', notification: '系统通知已记录', createdAt: '10:51' }])
const events = ref([{ id: '1', type: 'alarm', title: 'PM2.5 连续 3 次超标', detail: '已合并至报警 ENV-ALARM-20260716-001，并发送邮件通知。', time: '10:42' }, { id: '2', type: 'spray', title: '自动喷淋任务已启动', detail: '由严重 PM2.5 报警触发，任务已使用幂等键去重。', time: '10:43' }, { id: '3', type: 'normal', title: '天气数据更新', detail: '已获得工地坐标对应的实时天气缓存。', time: '10:35' }])
const sprinkler = ref({ state: 'AUTO_RUNNING', stateLabel: '自动喷淋运行中', reason: 'PM2.5 严重报警触发，待环境恢复后延时停止', taskId: 'SPRAY-20260716-001', stopAt: '环境恢复后 10 分钟', updatedAt: '10:43', idempotencyKey: 'spray:site-001:alarm-001' })
const audits = ref([{ id: '1', time: '10:43', action: '自动启动', source: '规则引擎', detail: 'PM2.5 连续超标，创建任务 SPRAY-20260716-001' }, { id: '2', time: '09:18', action: '自动停止', source: '延时任务', detail: '环境恢复正常后延时 10 分钟停止' }])
const weather = ref({ temperature: 28, humidity: 62, windSpeed: 2.4, description: '晴，轻风', source: '天气 API · 10:35 更新' })
let index = 12
export function useEnvironmentDemo() {
  const latest = computed(() => history.value[history.value.length - 1]!)
  const overallLevel = computed(() => latest.value.pm25 > 75 || latest.value.pm10 > 150 ? '预警' : '正常')
  function generateReading() { index++; history.value = [...history.value.slice(-11), makeReading(index)] }
  function triggerExceedance() { history.value = [...history.value.slice(-9), ...[1, 2, 3].map((x) => ({ ...makeReading(index + x), id: `EX-${x}`, pm25: 96 + x, pm10: 188 + x, collectedAt: now() }))]; index += 3; const existing = alarms.value.find((x) => x.metric === 'PM2.5' && x.status !== '已关闭'); if (existing) { events.value.unshift({ id: crypto.randomUUID(), type: 'alarm', title: '重复环境报警已合并', detail: `报警 ${existing.id} 已更新，未重复发送通知。`, time: now() }) } else alarms.value.unshift({ id: `ENV-ALARM-${Date.now()}`, metric: 'PM2.5', level: '严重', value: 99, unit: 'μg/m³', status: '新建', notification: '邮件已送达', createdAt: now() }) }
  function transitionAlarm(id: string, status: Alarm['status']) { const alarm = alarms.value.find(x => x.id === id); if (alarm) alarm.status = status }
  function setManual(running: boolean) { sprinkler.value = running ? { ...sprinkler.value, state: 'MANUAL_RUNNING', stateLabel: '手动喷淋运行中', reason: '管理员手动开启，自动停止策略已暂停', stopAt: '由管理员手动停止', updatedAt: now() } : { ...sprinkler.value, state: 'STOPPED', stateLabel: '喷淋已停止', reason: '管理员手动停止，关联自动任务已取消', taskId: '', stopAt: '—', updatedAt: now() }; audits.value.unshift({ id: crypto.randomUUID(), time: now(), action: running ? '手动启动' : '手动停止', source: '管理员', detail: running ? '人工控制优先，已覆盖自动停止策略' : '已取消未完成自动喷淋任务' }) }
  return { history, latest, alarms, events, sprinkler, audits, weather, overallLevel, generateReading, triggerExceedance, transitionAlarm, setManual }
}
