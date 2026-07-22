<script setup lang="ts">
import { computed, nextTick, reactive, ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import {
  Activity,
  ArrowLeft,
  ArrowRight,
  Building2,
  Check,
  Eye,
  EyeOff,
  LockKeyhole,
  Mail,
  Moon,
  ScanLine,
  ShieldCheck,
  Smartphone,
  Sun,
  UserRound,
} from 'lucide-vue-next'
import { ElMessage, type FormInstance, type FormRules } from 'element-plus'
import { useAuthStore } from '@/stores/auth'
import { authApi } from '@/api/auth'
import { useCountdown } from '@/composables/useCountdown'
import logoMark from '@/asserts/landing/logo-mark.svg'
import siteDay from '@/asserts/landing/site-day.png'
import siteNight from '@/asserts/landing/site-night.png'

type Theme = 'light' | 'dark'
type VerificationType = 'EMAIL' | 'PHONE'

const route = useRoute()
const router = useRouter()
const auth = useAuthStore()
const loginFormRef = ref<FormInstance>()
const registerFormRef = ref<FormInstance>()
const loginLoading = ref(false)
const registerLoading = ref(false)
const sending = ref(false)
const showLoginPassword = ref(false)
const theme = ref<Theme>(initialTheme())
const { remaining, start, reset } = useCountdown()

const isRegister = computed(() => route.name === 'Register')
const backgroundImage = computed(() => (theme.value === 'dark' ? siteNight : siteDay))

const loginForm = reactive({
  username: 'admin',
  password: '',
  rememberMe: true,
})

const registerForm = reactive({
  username: '',
  realName: '',
  email: '',
  phone: '',
  verificationType: 'EMAIL' as VerificationType,
  verificationCode: '',
  password: '',
  confirmPassword: '',
  agreement: false,
})

const passwordStrength = computed(() => {
  let score = 0
  if (registerForm.password.length >= 8) score++
  if (/[A-Z]/.test(registerForm.password) && /[a-z]/.test(registerForm.password)) score++
  if (/\d/.test(registerForm.password) && /[^A-Za-z0-9]/.test(registerForm.password)) score++
  return score
})
const verificationCodeLabel = computed(() => registerForm.verificationType === 'PHONE' ? '手机验证码' : '邮箱验证码')

const loginRules: FormRules = {
  username: [{ required: true, message: '请输入用户名', trigger: 'blur' }],
  password: [{ required: true, message: '请输入密码', trigger: 'blur' }],
}

const registerRules: FormRules = {
  username: [
    { required: true, message: '请输入用户名' },
    { pattern: /^[A-Za-z][A-Za-z0-9_]{3,31}$/, message: '以字母开头，长度4至32位' },
  ],
  realName: [{ required: true, message: '请输入姓名' }],
  email: [
    { required: true, message: '请输入邮箱' },
    { type: 'email', message: '邮箱格式不正确' },
  ],
  phone: [{
    validator: (_rule, value, done) => {
      if (registerForm.verificationType !== 'PHONE') return done()
      if (!value) return done(new Error('请输入手机号'))
      return /^1[3-9]\d{9}$/.test(value) ? done() : done(new Error('手机号格式不正确'))
    },
    trigger: 'blur',
  }],
  verificationCode: [{ required: true, message: '请输入验证码' }],
  password: [
    { required: true, message: '请输入密码' },
    {
      pattern: /^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[^A-Za-z0-9]).{8,64}$/,
      message: '至少8位，且包含大小写字母、数字和特殊字符',
    },
  ],
  confirmPassword: [
    {
      validator: (_rule, value, done) =>
        value === registerForm.password ? done() : done(new Error('两次输入的密码不一致')),
      trigger: 'blur',
    },
  ],
  agreement: [
    {
      validator: (_rule, value, done) => (value ? done() : done(new Error('请先同意用户协议'))),
      trigger: 'change',
    },
  ],
}

watch(() => registerForm.verificationType, () => {
  registerForm.verificationCode = ''
  reset()
  registerFormRef.value?.clearValidate(['phone', 'verificationCode'])
})

function initialTheme(): Theme {
  const saved = window.localStorage.getItem('landing-theme')
  if (saved === 'light' || saved === 'dark') return saved
  return window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light'
}

function toggleTheme() {
  theme.value = theme.value === 'light' ? 'dark' : 'light'
  window.localStorage.setItem('landing-theme', theme.value)
}

function switchMode(mode: 'login' | 'register') {
  const name = mode === 'login' ? 'Login' : 'Register'
  if (route.name === name) return
  void router.push({ name, query: route.query })
}

function backHome() {
  void router.push('/')
}

async function submitLogin() {
  if (!(await loginFormRef.value?.validate().catch(() => false))) return
  loginLoading.value = true
  try {
    await auth.login(loginForm)
    await router.replace(String(route.query.redirect || '/dashboard'))
  } finally {
    loginLoading.value = false
  }
}

async function sendVerificationCode() {
  const field = registerForm.verificationType === 'PHONE' ? 'phone' : 'email'
  await registerFormRef.value?.validateField(field)
  sending.value = true
  try {
    if (registerForm.verificationType === 'PHONE') await authApi.sendPhoneCode(registerForm.phone)
    else await authApi.sendEmailCode(registerForm.email)
    start()
    ElMessage.success(registerForm.verificationType === 'PHONE'
      ? '验证码已发送，请查看手机短信或开发环境日志'
      : '验证码已发送，请查看邮箱或开发环境日志')
  } finally {
    sending.value = false
  }
}

async function submitRegister() {
  if (!(await registerFormRef.value?.validate().catch(() => false))) return
  registerLoading.value = true
  try {
    await authApi.register({
      username: registerForm.username,
      realName: registerForm.realName,
      email: registerForm.email,
      phone: registerForm.verificationType === 'PHONE' ? registerForm.phone : '',
      verificationType: registerForm.verificationType,
      password: registerForm.password,
      confirmPassword: registerForm.confirmPassword,
      verificationCode: registerForm.verificationCode,
    })
    loginForm.username = registerForm.username
    ElMessage.success('注册成功，请登录')
    await router.replace({ name: 'Login', query: route.query })
    await nextTick()
    loginFormRef.value?.clearValidate()
  } finally {
    registerLoading.value = false
  }
}
</script>

<template>
  <main
    class="auth-experience"
    :class="{ 'is-register': isRegister }"
    :data-theme="theme"
    :style="{ '--auth-image': `url(${backgroundImage})` }"
  >
    <nav class="auth-nav" aria-label="认证页面导航">
      <button class="auth-wordmark" type="button" aria-label="返回平台门户" @click="backHome">
        <span class="auth-logo"><img :src="logoMark" alt="" /></span>
        <strong>SAFE<span>GRID</span></strong>
      </button>
      <div class="auth-nav-actions">
        <span>建筑工地安全管控平台</span>
        <button class="auth-icon-button" type="button" :aria-label="theme === 'light' ? '切换深色模式' : '切换浅色模式'" @click="toggleTheme">
          <Moon v-if="theme === 'light'" :size="17" />
          <Sun v-else :size="17" />
        </button>
        <button class="home-button" type="button" @click="backHome"><ArrowLeft :size="15" /> 返回门户</button>
      </div>
    </nav>

    <section class="visual-panel" aria-label="平台能力介绍">
      <div class="visual-photo"></div>
      <div class="visual-shade"></div>
      <div class="visual-grid" aria-hidden="true">
        <span class="grid-line line-a"></span>
        <span class="grid-line line-b"></span>
        <span class="grid-line line-c"></span>
        <span class="signal signal-a"><i></i></span>
        <span class="signal signal-b"><i></i></span>
        <span class="signal signal-c"><i></i></span>
        <span class="scan-corner corner-a"></span>
        <span class="scan-corner corner-b"></span>
      </div>

      <div class="visual-copy login-visual-copy" :aria-hidden="isRegister">
        <span class="visual-index">01 / SITE INTELLIGENCE</span>
        <h1>每一次进入，<br />都是对现场安全的<span>接管。</span></h1>
        <p>连接人员、设备、环境与 AI 识别，让风险在一个连续的控制链路中被看见、被响应。</p>
      </div>

      <div class="visual-copy register-visual-copy" :aria-hidden="!isRegister">
        <span class="visual-index">02 / BUILD THE NETWORK</span>
        <h1>从一个账号开始，<br />连接每一个<span>施工现场。</span></h1>
        <p>完成身份验证，加入统一的项目安全网络，让每一项责任都有清晰的归属和结果。</p>
      </div>

      <div class="visual-metrics">
        <div><Activity :size="17" /><span>安全指数</span><strong>96.4</strong></div>
        <div><ScanLine :size="17" /><span>AI 持续感知</span><strong>24h</strong></div>
        <div><Building2 :size="17" /><span>设备在线率</span><strong>98.6%</strong></div>
      </div>

      <div class="visual-foot">
        <span><i></i> SYSTEM ONLINE</span>
        <span>SAFER SITE · BETTER CONTROL</span>
      </div>
    </section>

    <section class="form-panel" aria-live="polite">
      <div class="form-scroll">
        <div class="form-stage">
          <article class="auth-form-view login-form-view" :aria-hidden="isRegister">
            <div class="form-kicker"><span>ACCOUNT ACCESS</span><small>01 / 02</small></div>
            <h2>欢迎回来</h2>
            <p class="form-subtitle">登录并继续掌握施工现场的实时安全态势。</p>

            <el-form ref="loginFormRef" :model="loginForm" :rules="loginRules" label-position="top" size="large" @keyup.enter="submitLogin">
              <el-form-item label="用户名" prop="username">
                <el-input v-model="loginForm.username" placeholder="请输入用户名" autocomplete="username">
                  <template #prefix><UserRound :size="17" /></template>
                </el-input>
              </el-form-item>
              <el-form-item label="密码" prop="password">
                <el-input v-model="loginForm.password" :type="showLoginPassword ? 'text' : 'password'" placeholder="请输入密码" autocomplete="current-password">
                  <template #prefix><LockKeyhole :size="17" /></template>
                  <template #suffix>
                    <button class="password-toggle" type="button" :aria-label="showLoginPassword ? '隐藏密码' : '显示密码'" @click="showLoginPassword = !showLoginPassword">
                      <EyeOff v-if="showLoginPassword" :size="17" />
                      <Eye v-else :size="17" />
                    </button>
                  </template>
                </el-input>
              </el-form-item>

              <div class="form-options">
                <el-checkbox v-model="loginForm.rememberMe">保持登录状态</el-checkbox>
                <button type="button" class="text-button">忘记密码？</button>
              </div>

              <el-button class="auth-submit" :loading="loginLoading" @click="submitLogin">
                进入管控平台 <ArrowRight :size="18" />
              </el-button>
            </el-form>

            <div class="mode-switch">
              <span>还没有平台账号？</span>
              <button type="button" @click="switchMode('register')">创建账号 <ArrowRight :size="15" /></button>
            </div>
            <div class="security-note"><ShieldCheck :size="16" /> 登录会话已启用安全保护</div>
          </article>

          <article class="auth-form-view register-form-view" :aria-hidden="!isRegister">
            <div class="form-kicker"><span>CREATE ACCOUNT</span><small>02 / 02</small></div>
            <h2>创建平台账号</h2>
            <p class="form-subtitle">完成身份与邮箱或手机验证，加入施工现场安全网络。</p>

            <el-form ref="registerFormRef" :model="registerForm" :rules="registerRules" label-position="top" size="large">
              <div class="form-grid">
                <el-form-item label="用户名" prop="username">
                  <el-input v-model="registerForm.username" placeholder="字母开头，4至32位">
                    <template #prefix><UserRound :size="16" /></template>
                  </el-input>
                </el-form-item>
                <el-form-item label="姓名" prop="realName">
                  <el-input v-model="registerForm.realName" placeholder="请输入姓名" />
                </el-form-item>
              </div>

              <el-form-item label="邮箱" prop="email">
                <el-input v-model="registerForm.email" placeholder="请输入常用邮箱">
                  <template #prefix><Mail :size="16" /></template>
                </el-input>
              </el-form-item>

              <el-form-item label="验证方式" prop="verificationType">
                <el-radio-group v-model="registerForm.verificationType">
                  <el-radio-button value="EMAIL">邮箱验证</el-radio-button>
                  <el-radio-button value="PHONE">手机验证</el-radio-button>
                </el-radio-group>
              </el-form-item>

              <el-form-item v-if="registerForm.verificationType === 'PHONE'" label="手机号" prop="phone">
                <el-input v-model="registerForm.phone" maxlength="11" placeholder="请输入中国大陆手机号">
                  <template #prefix><Smartphone :size="16" /></template>
                </el-input>
              </el-form-item>

              <el-form-item :label="verificationCodeLabel" prop="verificationCode">
                <div class="code-field">
                  <el-input v-model="registerForm.verificationCode" maxlength="6" placeholder="请输入6位验证码" />
                  <button type="button" :disabled="remaining > 0 || sending" @click="sendVerificationCode">
                    {{ sending ? '发送中' : remaining > 0 ? `${remaining}s` : '获取验证码' }}
                  </button>
                </div>
              </el-form-item>

              <div class="form-grid password-grid">
                <el-form-item label="密码" prop="password">
                  <el-input v-model="registerForm.password" type="password" placeholder="至少8位" show-password />
                  <div class="strength-meter">
                    <span v-for="level in 3" :key="level" :class="{ active: level <= passwordStrength }"></span>
                    <small>{{ ['', '弱', '中', '强'][passwordStrength] || '密码强度' }}</small>
                  </div>
                </el-form-item>
                <el-form-item label="确认密码" prop="confirmPassword">
                  <el-input v-model="registerForm.confirmPassword" type="password" placeholder="再次输入密码" show-password />
                </el-form-item>
              </div>

              <el-form-item prop="agreement" class="agreement-item">
                <el-checkbox v-model="registerForm.agreement">我已阅读并同意用户协议与隐私政策</el-checkbox>
              </el-form-item>

              <el-button class="auth-submit" :loading="registerLoading" @click="submitRegister">
                完成注册 <Check :size="18" />
              </el-button>
            </el-form>

            <div class="mode-switch compact-switch">
              <span>已经拥有平台账号？</span>
              <button type="button" @click="switchMode('login')"><ArrowLeft :size="15" /> 返回登录</button>
            </div>
          </article>
        </div>
      </div>
    </section>
  </main>
</template>

<style scoped src="./auth-experience.css"></style>
