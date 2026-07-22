<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { useRouter } from 'vue-router'
import { gsap } from 'gsap'
import { ScrollTrigger } from 'gsap/ScrollTrigger'
import {
  ArrowDown,
  ArrowRight,
  BadgeAlert,
  BellRing,
  Building2,
  Check,
  ClipboardCheck,
  Eye,
  HardHat,
  LogIn,
  MapPinned,
  Moon,
  Pause,
  Play,
  ScanLine,
  ShieldCheck,
  Sun,
  Users,
  Wind,
} from 'lucide-vue-next'
import logoMark from '@/asserts/landing/logo-mark.svg'
import siteDay from '@/asserts/landing/site-day.png'
import siteNight from '@/asserts/landing/site-night.png'
import aiSafety from '@/asserts/landing/ai-safety.png'
import splashVideo from '@/asserts/videos/SplashScreen_Promo.mp4'

type Theme = 'light' | 'dark'

gsap.registerPlugin(ScrollTrigger)

const router = useRouter()
const pageRoot = ref<HTMLElement>()
const splashVideoRef = ref<HTMLVideoElement>()
const theme = ref<Theme>('light')
const activeCapability = ref(0)
const videoReady = ref(false)
const videoPlaying = ref(false)
let animationContext: gsap.Context | undefined

const backgroundStyle = computed(() => ({
  '--site-image': `url(${theme.value === 'dark' ? siteNight : siteDay})`,
}))

const capabilities = [
  {
    number: '01',
    label: 'SITE INTELLIGENCE',
    title: '一张图看清\n现场安全态势',
    description: '把视频、人员、设备和环境数据连接起来，让项目状态不再散落在不同系统中。',
    metric: '24h',
    metricLabel: '现场持续感知',
    icon: Eye,
    tags: ['实时地图', '视频监控', '数据驾驶舱'],
  },
  {
    number: '02',
    label: 'AI SAFETY VISION',
    title: '让风险在事故前\n被系统看见',
    description: 'AI 持续分析现场视频，识别防护装备缺失、区域入侵、高处作业等风险。',
    metric: '秒级',
    metricLabel: '识别与告警',
    icon: ScanLine,
    tags: ['安全帽识别', '区域入侵', '高处作业'],
  },
  {
    number: '03',
    label: 'CONNECTED WORKSITE',
    title: '人员与设备\n始终在线可控',
    description: '统一掌握人员出勤、作业区域、塔吊与升降机运行状态，异常情况即时触达。',
    metric: '98.6%',
    metricLabel: '设备在线率',
    icon: Building2,
    tags: ['实名人员', '塔吊监测', '设备预警'],
  },
  {
    number: '04',
    label: 'CLOSED LOOP',
    title: '每一项隐患\n都有明确结果',
    description: '从发现、派发、整改到复核销项，全流程责任清晰、数据留痕、结果可追溯。',
    metric: '96.4%',
    metricLabel: '隐患闭环率',
    icon: ClipboardCheck,
    tags: ['责任派发', '整改复核', '历史追溯'],
  },
]

const workflow = [
  { name: '发现', detail: 'AI 与巡检捕获风险', icon: Eye },
  { name: '告警', detail: '按风险等级即时触达', icon: BellRing },
  { name: '派发', detail: '明确责任人与时限', icon: Users },
  { name: '整改', detail: '现场上传处置记录', icon: HardHat },
  { name: '销项', detail: '复核通过完整归档', icon: Check },
]

function initialTheme(): Theme {
  const saved = window.localStorage.getItem('landing-theme')
  if (saved === 'light' || saved === 'dark') return saved
  return window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light'
}

function toggleTheme() {
  theme.value = theme.value === 'light' ? 'dark' : 'light'
  window.localStorage.setItem('landing-theme', theme.value)
}

function enterPlatform() {
  void router.push('/login')
}

function scrollToStory() {
  document.getElementById('story')?.scrollIntoView({ behavior: 'smooth' })
}

function scrollTop() {
  window.scrollTo({ top: 0, behavior: 'smooth' })
}

function toggleVideoPlayback() {
  const video = splashVideoRef.value
  if (!video) return
  if (video.paused) {
    void video.play().catch(() => undefined)
  } else {
    video.pause()
  }
}

function setupAnimations() {
  if (!pageRoot.value) return
  animationContext?.revert()

  animationContext = gsap.context(() => {
    const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    if (reduceMotion) {
      gsap.set(['.hero-copy', '.hero-copy .word', '.hero-console', '.hero-data-card'], { opacity: 1, y: 0, scale: 1 })
      return
    }

    gsap
      .timeline({
        scrollTrigger: {
          trigger: '.opening-story',
          start: 'top top',
          end: 'bottom bottom',
          scrub: 1,
        },
      })
      .to('.opening-kicker', { opacity: 0, y: -40, duration: 0.12 }, 0)
      .to('.opening-rule', { opacity: 0, duration: 0.1 }, 0.05)
      .to(
        '.opening-mask',
        {
          scale: 2.55,
          clipPath: 'polygon(0% 0%, 100% 0%, 100% 100%, 50% 100%, 0% 100%, 0% 0%)',
          duration: 0.38,
          ease: 'power2.inOut',
        },
        0.04,
      )
      .to('.opening-mask-media', { scale: 0.78, duration: 0.38, ease: 'power2.inOut' }, 0.04)
      .to('.scene-shade', { opacity: 1, duration: 0.18 }, 0.24)
      .to('.hero-copy', { opacity: 1, y: 0, duration: 0.18 }, 0.26)
      .to('.hero-copy .word', { opacity: 1, y: 0, stagger: 0.035, duration: 0.16 }, 0.26)
      .to('.hero-console', { opacity: 1, y: 0, scale: 1, duration: 0.26, ease: 'power2.out' }, 0.48)
      .to('.hero-copy', { y: -74, scale: 0.84, opacity: 0.72, duration: 0.18 }, 0.64)
      .to('.hero-console', { y: -82, scale: 1.06, duration: 0.22 }, 0.64)
      .to('.hero-data-card', { opacity: 1, y: 0, stagger: 0.04, duration: 0.18 }, 0.7)
      .to('.opening-progress span', { scaleX: 1, duration: 0.9, ease: 'none' }, 0)

    gsap.utils.toArray<HTMLElement>('.capability-step').forEach((step, index) => {
      ScrollTrigger.create({
        trigger: step,
        start: 'top 55%',
        end: 'bottom 45%',
        onEnter: () => (activeCapability.value = index),
        onEnterBack: () => (activeCapability.value = index),
      })
    })

    gsap
      .timeline({
        scrollTrigger: {
          trigger: '.ai-story',
          start: 'top top',
          end: 'bottom bottom',
          scrub: 1,
        },
      })
      .fromTo('.ai-frame', { scale: 0.72, borderRadius: 42 }, { scale: 1, borderRadius: 0, duration: 0.28 }, 0)
      .to('.ai-intro', { opacity: 0, y: -80, duration: 0.15 }, 0.12)
      .fromTo('.ai-frame img', { scale: 1.18 }, { scale: 1, duration: 0.45 }, 0)
      .to('.ai-darken', { opacity: 0.36, duration: 0.16 }, 0.24)
      .to('.detect-box', { opacity: 1, scale: 1, stagger: 0.04, duration: 0.16 }, 0.32)
      .to('.ai-alert', { opacity: 1, x: 0, duration: 0.16 }, 0.46)
      .to('.ai-side-copy', { opacity: 1, y: 0, duration: 0.2 }, 0.56)
      .to('.ai-frame', { width: '64vw', xPercent: -24, duration: 0.24 }, 0.56)

    gsap.fromTo(
      '.workflow-line span',
      { scaleX: 0 },
      {
        scaleX: 1,
        ease: 'none',
        scrollTrigger: { trigger: '.workflow-section', start: 'top 68%', end: 'center 38%', scrub: 0.8 },
      },
    )
    gsap.from('.workflow-item', {
      opacity: 0,
      y: 44,
      stagger: 0.1,
      scrollTrigger: { trigger: '.workflow-grid', start: 'top 70%' },
    })
  }, pageRoot.value)
}

watch(theme, () => nextTick(() => ScrollTrigger.refresh()))

onMounted(async () => {
  theme.value = initialTheme()
  await nextTick()
  if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
    splashVideoRef.value?.pause()
  } else {
    void splashVideoRef.value?.play().catch(() => undefined)
  }
  setupAnimations()
})

onBeforeUnmount(() => {
  splashVideoRef.value?.pause()
  animationContext?.revert()
  ScrollTrigger.getAll().forEach((trigger) => trigger.kill())
})
</script>

<template>
  <div ref="pageRoot" class="immersive-landing" :data-theme="theme" :style="backgroundStyle">
    <header class="minimal-header">
      <a class="wordmark" href="#" aria-label="建筑工地安全管控平台首页" @click.prevent="scrollTop">
        <span class="logo-box"><img :src="logoMark" alt="" /></span>
        <span>SAFE<span>GRID</span></span>
      </a>
      <div class="header-right">
        <span class="header-caption">建筑工地安全管控平台</span>
        <button class="round-control" type="button" :aria-label="theme === 'light' ? '切换深色模式' : '切换浅色模式'" @click="toggleTheme">
          <Moon v-if="theme === 'light'" :size="18" />
          <Sun v-else :size="18" />
        </button>
        <button class="enter-button" type="button" @click="enterPlatform">登录平台 <LogIn :size="16" /></button>
      </div>
    </header>

    <main>
      <section class="opening-story">
        <div class="opening-sticky">
          <div class="opening-kicker">
            <span>01 / CONSTRUCTION SAFETY</span>
            <strong>让风险在事故前被看见</strong>
          </div>

          <div class="opening-mask" :class="{ 'is-video-ready': videoReady }">
            <img class="opening-mask-media opening-poster" :src="theme === 'dark' ? siteNight : siteDay" alt="建筑工地现场" />
            <video
              ref="splashVideoRef"
              class="opening-mask-media opening-video"
              :src="splashVideo"
              muted
              autoplay
              loop
              playsinline
              preload="metadata"
              aria-label="建筑工地安全管控平台宣传视频"
              @canplay="videoReady = true"
              @play="videoPlaying = true"
              @pause="videoPlaying = false"
            ></video>
          </div>
          <div class="scene-shade"></div>
          <button class="opening-video-control" type="button" :aria-label="videoPlaying ? '暂停开场视频' : '播放开场视频'" @click="toggleVideoPlayback">
            <span>
              <Pause v-if="videoPlaying" :size="14" />
              <Play v-else :size="14" />
            </span>
            <i></i>
            <strong>{{ videoPlaying ? 'PROMO FILM · PLAYING' : 'PROMO FILM · PAUSED' }}</strong>
          </button>

          <div class="opening-rule">
            <button type="button" @click="scrollToStory">SCROLL TO DISCOVER</button>
            <span></span>
            <ArrowDown :size="30" />
          </div>

          <div class="hero-copy">
            <small>SMART CONSTRUCTION CONTROL</small>
            <h1 aria-label="看见风险，快速响应，闭环处置">
              <span><i class="word">看见风险</i></span>
              <span><i class="word accent">快速响应</i></span>
              <span><i class="word">闭环处置</i></span>
            </h1>
            <p>融合 AI 视觉识别、现场感知与隐患闭环，让施工现场的每一个风险都清晰、可控、可追溯。</p>
          </div>

          <div class="hero-console">
            <div class="console-top">
              <div><span class="online-dot"></span><strong>项目实时态势</strong><small>LIVE SITE INTELLIGENCE</small></div>
              <span>2026.07.22&nbsp;&nbsp;14:32:08</span>
            </div>
            <div class="console-main">
              <div class="console-map">
                <div class="map-mesh"></div>
                <div class="site-block block-a"></div>
                <div class="site-block block-b"></div>
                <div class="site-block block-c"></div>
                <div class="tower tower-a"><span></span></div>
                <div class="tower tower-b"><span></span></div>
                <div class="map-radar"></div>
                <div class="map-pin pin-one"><i></i><span>1# 塔吊 · 正常</span></div>
                <div class="map-pin pin-two danger"><i></i><span>东侧作业区 · 告警</span></div>
                <div class="map-pin pin-three"><i></i><span>实名制闸机</span></div>
                <div class="map-location"><MapPinned :size="15" /> 智慧工地实时总览</div>
              </div>
              <div class="console-side">
                <div class="score-card"><span>安全指数</span><strong>96.4</strong><small><i></i>运行良好</small></div>
                <div class="risk-chart"><span>风险趋势</span><div><i v-for="h in [56,42,68,36,50,28,18]" :key="h" :style="{ height: `${h}%` }"></i></div><small>近 7 日 <b>−18%</b></small></div>
                <div class="console-alert"><BadgeAlert :size="17" /><span>待处置告警</span><b>05</b></div>
              </div>
            </div>
            <div class="console-bottom">
              <div><span>今日在场</span><strong>286</strong><small>人</small></div>
              <div><span>在线设备</span><strong>24</strong><small>/ 26</small></div>
              <div><span>今日告警</span><strong>12</strong><small>条</small></div>
              <div><span>闭环率</span><strong>96.4</strong><small>%</small></div>
            </div>
          </div>

          <div class="hero-data-card data-card-left"><span>CAM · 07</span><strong>视频监控在线</strong><i></i></div>
          <div class="hero-data-card data-card-right"><BadgeAlert :size="17" /><div><span>刚刚</span><strong>发现安全防护异常</strong></div></div>
          <div class="opening-progress"><span></span></div>
        </div>
      </section>

      <section id="story" class="manifesto-section">
        <div class="manifesto-index">02 / THE PLATFORM</div>
        <p>不是更多的报表，<br />而是<span>更早一步的判断。</span></p>
        <div class="manifesto-foot"><span>数据从现场发生</span><span>决策在风险之前</span></div>
      </section>

      <section class="capabilities-story">
        <div class="capability-stage">
          <div class="stage-top"><span>PLATFORM CAPABILITIES</span><strong>{{ capabilities[activeCapability]?.number }} / 04</strong></div>
          <div class="stage-orbit orbit-outer"></div>
          <div class="stage-orbit orbit-inner"></div>
          <div class="stage-core">
            <component :is="capabilities[activeCapability]?.icon" :size="34" />
            <small>{{ capabilities[activeCapability]?.label }}</small>
            <strong>{{ capabilities[activeCapability]?.metric }}</strong>
            <span>{{ capabilities[activeCapability]?.metricLabel }}</span>
          </div>
          <div class="stage-signal signal-a"></div>
          <div class="stage-signal signal-b"></div>
          <div class="stage-signal signal-c"></div>
          <div class="stage-readout readout-a"><span>WORKERS</span><strong>286</strong></div>
          <div class="stage-readout readout-b"><span>DEVICES</span><strong>24 / 26</strong></div>
          <div class="stage-readout readout-c"><span>ALERTS</span><strong>05</strong></div>
          <div class="stage-floor"></div>
        </div>

        <div class="capability-steps">
          <article v-for="(item, index) in capabilities" :key="item.number" class="capability-step" :class="{ active: index === activeCapability }">
            <div class="step-heading"><span>{{ item.number }}</span><small>{{ item.label }}</small></div>
            <h2><template v-for="line in item.title.split('\n')" :key="line">{{ line }}<br /></template></h2>
            <p>{{ item.description }}</p>
            <div class="step-tags"><span v-for="tag in item.tags" :key="tag">{{ tag }}</span></div>
          </article>
        </div>
      </section>

      <section class="ai-story">
        <div class="ai-sticky">
          <div class="ai-intro">
            <span>03 / AI SAFETY VISION</span>
            <h2>一双不会疲惫的眼睛，<br />持续守护施工现场。</h2>
          </div>

          <div class="ai-frame">
            <img :src="aiSafety" alt="AI 施工安全识别场景" />
            <div class="ai-darken"></div>
            <div class="camera-stamp"><i></i> CAM-03 · EAST WORKING AREA <span>14:32:08</span></div>
            <div class="detect-box detect-one"><b>未佩戴安全帽</b><span>96.8%</span></div>
            <div class="detect-box detect-two safe"><b>作业人员</b><span>99.1%</span></div>
            <div class="ai-alert"><span><BadgeAlert :size="21" /></span><div><small>HIGH RISK · JUST NOW</small><strong>防护装备异常</strong><p>风险事件已生成并派发</p></div><ArrowRight :size="18" /></div>
          </div>

          <div class="ai-side-copy">
            <span>REAL-TIME DETECTION</span>
            <h3>识别不是终点，<br />处置才是。</h3>
            <p>系统将识别结果自动转化为可处理的风险事件，第一时间触达现场责任人。</p>
            <ul>
              <li><ShieldCheck :size="18" /> 防护装备识别</li>
              <li><MapPinned :size="18" /> 危险区域入侵</li>
              <li><Wind :size="18" /> 烟火与环境异常</li>
            </ul>
          </div>
        </div>
      </section>

      <section class="workflow-section">
        <div class="workflow-head">
          <span>04 / CLOSED-LOOP CONTROL</span>
          <h2>每一项隐患，<br />都有明确结果。</h2>
          <p>风险发现、责任派发、现场整改、复核销项，所有过程在一个连续链路中完成。</p>
        </div>
        <div class="workflow-line"><span></span></div>
        <div class="workflow-grid">
          <article v-for="(item, index) in workflow" :key="item.name" class="workflow-item">
            <div><span>0{{ index + 1 }}</span><component :is="item.icon" :size="22" /></div>
            <h3>{{ item.name }}</h3>
            <p>{{ item.detail }}</p>
          </article>
        </div>
        <div class="case-ticket">
          <div><span>RISK EVENT</span><strong>SAFE-0722-0186</strong></div>
          <div><span>区域</span><strong>3# 楼东侧作业区</strong></div>
          <div><span>处理用时</span><strong>18 分钟</strong></div>
          <div class="ticket-status"><Check :size="15" /> 已完成整改</div>
        </div>
      </section>

      <section class="final-section">
        <div class="final-bg"></div>
        <div class="final-copy">
          <span>SAFER SITE · BETTER CONTROL</span>
          <h2>安全不只是被记录，<br />更应该被提前管理。</h2>
          <button type="button" @click="enterPlatform">进入建筑工地安全管控平台 <ArrowRight :size="20" /></button>
        </div>
        <div class="final-footer"><strong>SAFE<span>GRID</span></strong><span>建筑工地安全管控平台 · 2026</span></div>
      </section>
    </main>
  </div>
</template>

<style scoped src="./immersive.css"></style>
