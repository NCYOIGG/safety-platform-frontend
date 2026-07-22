<script setup lang="ts">
import { computed, reactive, ref, watch } from 'vue'
import { useRouter } from 'vue-router'
import { authApi } from '@/api/auth'
import { useCountdown } from '@/composables/useCountdown'
import { HardHat } from 'lucide-vue-next'
import { ElMessage, type FormInstance, type FormRules } from 'element-plus'

type VerificationType = 'EMAIL' | 'PHONE'

const router = useRouter()
const formRef = ref<FormInstance>()
const loading = ref(false)
const sending = ref(false)
const form = reactive({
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
const { remaining, start, reset } = useCountdown()
const codeLabel = computed(() => form.verificationType === 'PHONE' ? '手机验证码' : '邮箱验证码')
const strength = computed(() => {
  let value = 0
  if (form.password.length >= 8) value++
  if (/[A-Z]/.test(form.password) && /[a-z]/.test(form.password)) value++
  if (/\d/.test(form.password) && /[^A-Za-z0-9]/.test(form.password)) value++
  return value
})
const rules: FormRules = {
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
      if (form.verificationType !== 'PHONE') return done()
      if (!value) return done(new Error('请输入手机号'))
      return /^1[3-9]\d{9}$/.test(value) ? done() : done(new Error('手机号格式不正确'))
    },
    trigger: 'blur',
  }],
  verificationCode: [{ required: true, message: '请输入验证码' }],
  password: [
    { required: true, message: '请输入密码' },
    { pattern: /^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[^A-Za-z0-9]).{8,64}$/, message: '至少8位，且包含大小写字母、数字和特殊字符' },
  ],
  confirmPassword: [{
    validator: (_rule, value, done) => value === form.password ? done() : done(new Error('两次输入的密码不一致')),
    trigger: 'blur',
  }],
  agreement: [{
    validator: (_rule, value, done) => value ? done() : done(new Error('请先同意用户协议')),
    trigger: 'change',
  }],
}

watch(() => form.verificationType, () => {
  form.verificationCode = ''
  reset()
  formRef.value?.clearValidate(['phone', 'verificationCode'])
})

async function send() {
  const field = form.verificationType === 'PHONE' ? 'phone' : 'email'
  await formRef.value?.validateField(field)
  sending.value = true
  try {
    if (form.verificationType === 'PHONE') await authApi.sendPhoneCode(form.phone)
    else await authApi.sendEmailCode(form.email)
    start()
    ElMessage.success(form.verificationType === 'PHONE'
      ? '验证码已发送，请查看手机短信或开发环境日志'
      : '验证码已发送，请查看邮箱或开发环境日志')
  } finally {
    sending.value = false
  }
}

async function submit() {
  if (!await formRef.value?.validate().catch(() => false)) return
  loading.value = true
  try {
    await authApi.register({
      username: form.username,
      realName: form.realName,
      email: form.email,
      phone: form.verificationType === 'PHONE' ? form.phone : '',
      verificationType: form.verificationType,
      password: form.password,
      confirmPassword: form.confirmPassword,
      verificationCode: form.verificationCode,
    })
    ElMessage.success('注册成功，请登录')
    router.replace('/login')
  } finally {
    loading.value = false
  }
}
</script>

<template>
  <div class="register-page">
    <div class="register-brand"><HardHat /><b>建筑安全智能监控平台</b></div>
    <div class="register-card card">
      <h1>创建平台账号</h1>
      <p>完成邮箱或手机验证后，系统将自动分配“普通用户”角色</p>
      <el-form ref="formRef" :model="form" :rules="rules" label-position="top" size="large">
        <div class="grid">
          <el-form-item label="用户名" prop="username">
            <el-input v-model="form.username" placeholder="以字母开头，4至32位" />
          </el-form-item>
          <el-form-item label="姓名" prop="realName">
            <el-input v-model="form.realName" placeholder="请输入姓名" />
          </el-form-item>
        </div>
        <el-form-item label="邮箱" prop="email">
          <el-input v-model="form.email" placeholder="请输入常用邮箱" />
        </el-form-item>
        <el-form-item label="验证方式" prop="verificationType">
          <el-radio-group v-model="form.verificationType">
            <el-radio-button value="EMAIL">邮箱验证</el-radio-button>
            <el-radio-button value="PHONE">手机验证</el-radio-button>
          </el-radio-group>
        </el-form-item>
        <el-form-item v-if="form.verificationType === 'PHONE'" label="手机号" prop="phone">
          <el-input v-model="form.phone" maxlength="11" placeholder="请输入中国大陆手机号" />
        </el-form-item>
        <el-form-item :label="codeLabel" prop="verificationCode">
          <el-input v-model="form.verificationCode" maxlength="6" placeholder="请输入6位验证码">
            <template #append>
              <el-button :disabled="remaining > 0" :loading="sending" @click="send">
                {{ remaining > 0 ? `${remaining}秒后重试` : '获取验证码' }}
              </el-button>
            </template>
          </el-input>
        </el-form-item>
        <div class="grid">
          <el-form-item label="密码" prop="password">
            <el-input v-model="form.password" type="password" show-password />
            <div class="strength">
              <i v-for="value in 3" :key="value" :class="{ active: value <= strength }"></i>
              <span>{{ ['', '弱', '中', '强'][strength] }}</span>
            </div>
          </el-form-item>
          <el-form-item label="确认密码" prop="confirmPassword">
            <el-input v-model="form.confirmPassword" type="password" show-password />
          </el-form-item>
        </div>
        <el-form-item prop="agreement">
          <el-checkbox v-model="form.agreement">我已阅读并同意用户协议与隐私政策</el-checkbox>
        </el-form-item>
        <el-button type="primary" class="full-width" :loading="loading" @click="submit">注册</el-button>
      </el-form>
      <div class="back">已有账号？<router-link to="/login">返回登录</router-link></div>
    </div>
  </div>
</template>

<style scoped>
.register-page{min-height:100%;padding:28px;background:var(--color-background)}
.register-brand{display:flex;align-items:center;gap:10px;color:var(--color-header);font-size:18px}
.register-card{width:680px;margin:28px auto;padding:32px 40px}
.register-card h1{font-size:27px;margin:0 0 8px}
.register-card>p{margin:0 0 26px;color:var(--color-text-secondary)}
.grid{display:grid;grid-template-columns:1fr 1fr;gap:18px}
.strength{display:flex;align-items:center;gap:5px;width:100%;margin-top:7px}
.strength i{height:3px;flex:1;background:#e5e7eb}
.strength i.active{background:var(--color-primary)}
.strength span{font-size:12px;color:var(--color-text-secondary)}
.back{text-align:center;margin-top:20px;color:var(--color-text-secondary)}
.back a{color:var(--color-primary);text-decoration:none}
</style>
