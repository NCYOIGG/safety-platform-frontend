<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref } from 'vue'
import { useRouter } from 'vue-router'
import {
  ArrowDown,
  ArrowRight,
  BadgeAlert,
  BellRing,
  Camera,
  Check,
  ClipboardCheck,
  Cpu,
  Eye,
  HardHat,
  LogIn,
  MapPinned,
  Moon,
  RadioTower,
  ScanLine,
  ShieldCheck,
  Sun,
  Users,
} from 'lucide-vue-next'
import logoMark from '@/asserts/landing/logo-mark.svg'
import siteDay from '@/asserts/landing/site-day.png'
import siteNight from '@/asserts/landing/site-night.png'
import aiSafety from '@/asserts/landing/ai-safety.png'

type Theme = 'light' | 'dark'

const router = useRouter()
const theme = ref<Theme>('dark')
const scrolled = ref(false)
let observer: IntersectionObserver | undefined

const heroStyle = computed(() => ({
  '--hero-image': `url(${theme.value === 'dark' ? siteNight : siteDay})`,
}))

const capabilityCards = [
  {
    index: '01',
    title: '现场态势感知',
    description: '融合视频、人员、机械与环境数据，一张图掌握施工现场安全状态。',
    icon: RadioTower,
    metric: '24h',
    metricLabel: '持续感知',
  },
  {
    index: '02',
    title: 'AI 风险识别',
    description: '自动识别防护缺失、区域入侵、高处作业与烟火等危险行为。',
    icon: ScanLine,
    metric: '秒级',
    metricLabel: '智能告警',
  },
  {
    index: '03',
    title: '人员设备管控',
    description: '统一管理人员实名信息、出勤状态、设备运行与异常预警。',
    icon: HardHat,
    metric: '全量',
    metricLabel: '数据可视',
  },
  {
    index: '04',
    title: '隐患闭环处置',
    description: '从发现、派发到整改复核，全流程留痕，让每项隐患有始有终。',
    icon: ClipboardCheck,
    metric: '100%',
    metricLabel: '过程追溯',
  },
]

const workflows = [
  { label: '发现风险', description: 'AI 与巡检实时发现', icon: Eye },
  { label: '自动告警', description: '风险分级即时触达', icon: BellRing },
  { label: '责任派发', description: '明确人员与整改时限', icon: Users },
  { label: '现场整改', description: '移动端上传整改记录', icon: HardHat },
  { label: '复核销项', description: '结果留痕形成闭环', icon: Check },
]

function resolveInitialTheme(): Theme {
  const saved = window.localStorage.getItem('landing-theme')
  if (saved === 'light' || saved === 'dark') return saved
  return window.matchMedia('(prefers-color-scheme: light)').matches ? 'light' : 'dark'
}

function toggleTheme() {
  theme.value = theme.value === 'dark' ? 'light' : 'dark'
  window.localStorage.setItem('landing-theme', theme.value)
}

function goToLogin() {
  void router.push('/login')
}

function scrollToSection(id: string) {
  document.getElementById(id)?.scrollIntoView({ behavior: 'smooth', block: 'start' })
}

function syncScroll() {
  scrolled.value = window.scrollY > 28
}

onMounted(() => {
  theme.value = resolveInitialTheme()
  syncScroll()
  window.addEventListener('scroll', syncScroll, { passive: true })

  observer = new IntersectionObserver(
    (entries) => {
      entries.forEach((entry) => {
        if (entry.isIntersecting) entry.target.classList.add('is-visible')
      })
    },
    { threshold: 0.12 },
  )
  document.querySelectorAll('.reveal').forEach((element) => observer?.observe(element))
})

onBeforeUnmount(() => {
  window.removeEventListener('scroll', syncScroll)
  observer?.disconnect()
})
</script>

<template>
  <div class="landing" :data-theme="theme" :style="heroStyle">
    <header class="site-header" :class="{ 'is-scrolled': scrolled }">
      <a class="brand" href="#top" aria-label="返回首页" @click.prevent="scrollToSection('top')">
        <span class="brand-mark"><img :src="logoMark" alt="" /></span>
        <span class="brand-copy">
          <strong>建筑工地安全管控平台</strong>
          <small>CONSTRUCTION SAFETY CONTROL</small>
        </span>
      </a>

      <nav class="nav-links" aria-label="页面导航">
        <button type="button" @click="scrollToSection('capabilities')">平台能力</button>
        <button type="button" @click="scrollToSection('ai-safety')">AI 识别</button>
        <button type="button" @click="scrollToSection('workflow')">管控流程</button>
      </nav>

      <div class="header-actions">
        <button
          class="theme-toggle"
          type="button"
          :aria-label="theme === 'dark' ? '切换至浅色模式' : '切换至深色模式'"
          @click="toggleTheme"
        >
          <Sun v-if="theme === 'dark'" :size="18" />
          <Moon v-else :size="18" />
        </button>
        <button class="login-button" type="button" @click="goToLogin">
          登录平台
          <LogIn :size="17" />
        </button>
      </div>
    </header>

    <main>
      <section id="top" class="hero">
        <div class="hero-image" aria-hidden="true"></div>
        <div class="hero-grid" aria-hidden="true"></div>
        <div class="hero-glow" aria-hidden="true"></div>

        <div class="hero-content page-shell">
          <div class="hero-copy">
            <div class="eyebrow"><span></span> SMART CONSTRUCTION SAFETY</div>
            <h1>让施工现场<br /><em>始终处于可控状态</em></h1>
            <p>
              融合 AI 视觉识别、物联网监测与隐患闭环管理，帮助管理人员及时发现风险、快速响应问题，让安全管理更主动、更清晰。
            </p>
            <div class="hero-actions">
              <button class="primary-cta" type="button" @click="goToLogin">
                登录管控平台
                <ArrowRight :size="19" />
              </button>
              <button class="secondary-cta" type="button" @click="scrollToSection('capabilities')">
                了解平台能力
                <ArrowDown :size="18" />
              </button>
            </div>
            <div class="hero-trust">
              <span><ShieldCheck :size="16" /> 风险实时预警</span>
              <span><Cpu :size="16" /> 多源数据融合</span>
              <span><ClipboardCheck :size="16" /> 隐患全程留痕</span>
            </div>
          </div>

          <div class="command-visual" aria-label="平台实时态势示意">
            <div class="visual-orbit orbit-one"></div>
            <div class="visual-orbit orbit-two"></div>

            <div class="command-panel">
              <div class="panel-topbar">
                <div class="panel-brand">
                  <span class="status-light"></span>
                  <div><strong>项目安全态势</strong><small>LIVE OVERVIEW</small></div>
                </div>
                <span class="live-badge">LIVE</span>
              </div>

              <div class="panel-body">
                <div class="site-map">
                  <div class="map-grid"></div>
                  <div class="building building-one"></div>
                  <div class="building building-two"></div>
                  <div class="building building-three"></div>
                  <div class="crane-line crane-one"><i></i></div>
                  <div class="crane-line crane-two"><i></i></div>
                  <span class="map-point point-a"><i></i><b>1# 塔吊</b></span>
                  <span class="map-point point-b warning"><i></i><b>风险事件</b></span>
                  <span class="map-point point-c"><i></i><b>东侧闸机</b></span>
                  <div class="scan-beam"></div>
                  <div class="map-caption"><MapPinned :size="14" /> 建设项目 · 实时态势图</div>
                </div>

                <div class="panel-side">
                  <div class="safety-score">
                    <span>项目安全指数</span>
                    <strong>96.4</strong>
                    <small><i></i> 状态良好</small>
                  </div>
                  <div class="mini-chart">
                    <div class="chart-head"><span>近 7 日风险趋势</span><b>−18%</b></div>
                    <div class="chart-bars">
                      <i v-for="height in [38, 58, 46, 72, 52, 43, 28]" :key="height" :style="{ height: `${height}%` }"></i>
                    </div>
                  </div>
                  <div class="alert-row"><BadgeAlert :size="16" /><span>待处置告警</span><strong>05</strong></div>
                </div>
              </div>

              <div class="panel-metrics">
                <div><span>今日在场</span><strong>286</strong><small>人</small></div>
                <div><span>在线设备</span><strong>24</strong><small>/ 26</small></div>
                <div><span>今日告警</span><strong>12</strong><small>条</small></div>
                <div><span>闭环率</span><strong>96.4</strong><small>%</small></div>
              </div>
            </div>

            <div class="floating-card camera-card">
              <Camera :size="17" />
              <div><small>CAM-07</small><strong>视频监控在线</strong></div>
              <span></span>
            </div>
            <div class="floating-card alert-card">
              <BadgeAlert :size="18" />
              <div><small>14:32:08</small><strong>发现安全帽异常</strong></div>
            </div>
          </div>
        </div>

        <div class="hero-status page-shell">
          <span><i></i> 平台运行正常</span>
          <span class="status-divider"></span>
          <span>DATA UPDATED · 14:32:08</span>
          <span class="status-line"></span>
          <span>向下探索平台能力</span>
        </div>
      </section>

      <section id="capabilities" class="section capabilities-section">
        <div class="page-shell">
          <div class="section-heading reveal">
            <div><span class="section-kicker">CORE CAPABILITIES</span><h2>一个平台，看清工地安全全局</h2></div>
            <p>连接现场感知设备与管理流程，将分散的信息转化为实时、清晰、可执行的安全决策。</p>
          </div>

          <div class="capability-grid">
            <article v-for="card in capabilityCards" :key="card.index" class="capability-card reveal">
              <div class="card-top"><span>{{ card.index }}</span><component :is="card.icon" :size="24" /></div>
              <div class="card-copy"><h3>{{ card.title }}</h3><p>{{ card.description }}</p></div>
              <div class="card-metric"><strong>{{ card.metric }}</strong><span>{{ card.metricLabel }}</span></div>
              <div class="card-corner"></div>
            </article>
          </div>
        </div>
      </section>

      <section id="ai-safety" class="section ai-section">
        <div class="page-shell ai-layout">
          <div class="ai-visual reveal">
            <img :src="aiSafety" alt="建筑工地 AI 安全识别场景" />
            <div class="ai-overlay"></div>
            <div class="detection detection-worker">
              <span class="corner tl"></span><span class="corner tr"></span><span class="corner bl"></span><span class="corner br"></span>
              <div class="detection-label"><b>未佩戴安全帽</b><small>96.8%</small></div>
            </div>
            <div class="detection detection-zone">
              <span class="corner tl"></span><span class="corner tr"></span><span class="corner bl"></span><span class="corner br"></span>
              <div class="detection-label safe"><b>作业人员</b><small>99.1%</small></div>
            </div>
            <div class="camera-meta">
              <span><i></i> CAM-03 · 东侧作业区</span>
              <span>2026-07-22&nbsp;&nbsp;14:32:08</span>
            </div>
            <div class="ai-event-card">
              <div class="event-icon"><BadgeAlert :size="19" /></div>
              <div><small>AI EVENT · HIGH</small><strong>防护装备异常</strong><span>已自动生成风险事件</span></div>
              <b>刚刚</b>
            </div>
          </div>

          <div class="ai-copy reveal">
            <span class="section-kicker">AI SAFETY VISION</span>
            <h2>AI 持续关注<br />每一个高风险瞬间</h2>
            <p>接入现场视频监控，通过智能算法自动识别违规行为与危险状态，缩短从发现到响应的时间。</p>
            <ul>
              <li><span><HardHat :size="19" /></span><div><strong>防护装备识别</strong><small>安全帽、反光衣佩戴状态实时检测</small></div></li>
              <li><span><MapPinned :size="19" /></span><div><strong>危险区域入侵</strong><small>重点区域布控，异常进入即时提醒</small></div></li>
              <li><span><BadgeAlert :size="19" /></span><div><strong>异常事件告警</strong><small>识别结果自动进入隐患处置流程</small></div></li>
            </ul>
            <button class="text-link" type="button" @click="goToLogin">进入平台查看实时监控 <ArrowRight :size="18" /></button>
          </div>
        </div>
      </section>

      <section id="workflow" class="section workflow-section">
        <div class="page-shell">
          <div class="section-heading centered reveal">
            <div><span class="section-kicker">CLOSED-LOOP CONTROL</span><h2>从发现到销项，每一步都有记录</h2></div>
            <p>告警不止于提醒，而是进入责任清晰、时限明确、结果可追溯的处置闭环。</p>
          </div>

          <div class="workflow-track reveal">
            <div v-for="(step, index) in workflows" :key="step.label" class="workflow-step">
              <div class="step-number">0{{ index + 1 }}</div>
              <div class="step-icon"><component :is="step.icon" :size="23" /></div>
              <h3>{{ step.label }}</h3>
              <p>{{ step.description }}</p>
            </div>
          </div>

          <div class="case-strip reveal">
            <div class="case-id"><span>风险事件</span><strong>SAFE-0722-0186</strong></div>
            <div><span>发生区域</span><strong>3# 楼东侧作业区</strong></div>
            <div><span>风险类型</span><strong>安全防护异常</strong></div>
            <div><span>处理用时</span><strong>18 分钟</strong></div>
            <div class="case-status"><span><Check :size="14" /> 已完成整改</span></div>
          </div>
        </div>
      </section>

      <section class="cta-section">
        <div class="cta-image" aria-hidden="true"></div>
        <div class="cta-grid" aria-hidden="true"></div>
        <div class="page-shell cta-content reveal">
          <div class="cta-mark"><ShieldCheck :size="28" /></div>
          <span class="section-kicker">SAFER SITE · BETTER CONTROL</span>
          <h2>让安全管理，从被动处置走向主动预防</h2>
          <p>实时掌握现场状态，快速响应风险事件，让每一次安全决策都有数据支撑。</p>
          <button class="primary-cta large" type="button" @click="goToLogin">
            登录建筑工地安全管控平台
            <ArrowRight :size="20" />
          </button>
        </div>
      </section>
    </main>

    <footer class="site-footer">
      <div class="page-shell footer-inner">
        <div class="brand footer-brand">
          <span class="brand-mark"><img :src="logoMark" alt="" /></span>
          <span class="brand-copy"><strong>建筑工地安全管控平台</strong><small>CONSTRUCTION SAFETY CONTROL</small></span>
        </div>
        <p>以数字化连接现场，以智能化守护安全。</p>
        <span>© 2026 建筑工地安全管控平台</span>
      </div>
    </footer>
  </div>
</template>

<style scoped src="./landing.css"></style>
