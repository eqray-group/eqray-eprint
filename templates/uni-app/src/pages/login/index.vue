<script lang="ts" setup>
import { tabbarList } from '@/tabbar/config'
import { sendSmsCode } from '@/api/login'
import { useTokenStore } from '@/store/token'

definePage({
  style: {
    navigationBarTitleText: '登录',
    navigationStyle: 'custom',
  },
})

const tokenStore = useTokenStore()

/** 登录成功后要回到的页面，由拦截器带过来 */
const redirect = ref('')

const form = reactive({ mobile: '', code: '' })
const agreed = ref(false)
const sending = ref(false)
const submitting = ref(false)
const countdown = ref(0)
let timer: ReturnType<typeof setInterval> | null = null

const mobileValid = computed(() => /^1[3-9]\d{9}$/.test(form.mobile))
const canSend = computed(() => mobileValid.value && countdown.value === 0 && !sending.value)
const canSubmit = computed(
  () => mobileValid.value && form.code.length === 6 && agreed.value && !submitting.value,
)

// 开始 60 秒倒计时：与后端同号 60 秒限流保持一致，避免用户白点
function startCountdown() {
  countdown.value = 60
  timer = setInterval(() => {
    countdown.value -= 1
    if (countdown.value <= 0 && timer) {
      clearInterval(timer)
      timer = null
    }
  }, 1000)
}

// 发送验证码：校验手机号与协议后调用接口，成功后进入倒计时
async function handleSend() {
  if (!mobileValid.value) {
    uni.showToast({ title: '请输入正确的手机号', icon: 'none' })
    return
  }
  if (!agreed.value) {
    uni.showToast({ title: '请先阅读并同意用户协议', icon: 'none' })
    return
  }
  if (!canSend.value) {
    return
  }

  sending.value = true
  try {
    await sendSmsCode({ mobile: form.mobile })
    uni.showToast({ title: '验证码已发送', icon: 'none' })
    startCountdown()
  }
  catch {
    // 错误提示已由 http 层统一弹出
  }
  finally {
    sending.value = false
  }
}

/**
 * 登录成功后的跳转：有来源页就回去，tabbar 页面必须用 switchTab（且不能带参数），
 * 没有来源页时回首页
 */
function goAfterLogin() {
  const target = redirect.value
  if (!target) {
    uni.reLaunch({ url: '/pages/index/index' })
    return
  }

  const basePath = target.split('?')[0]
  const isTabbar = tabbarList.some(item => `/${item.pagePath}` === basePath)
  if (isTabbar) {
    uni.switchTab({ url: basePath })
    return
  }

  uni.reLaunch({ url: target })
}

// 登录：手机号未注册时后端自动创建会员，成功后回到来源页
async function handleLogin() {
  if (!agreed.value) {
    uni.showToast({ title: '请先阅读并同意用户协议', icon: 'none' })
    return
  }
  if (!mobileValid.value) {
    uni.showToast({ title: '请输入正确的手机号', icon: 'none' })
    return
  }
  if (form.code.length !== 6) {
    uni.showToast({ title: '请输入 6 位验证码', icon: 'none' })
    return
  }
  if (submitting.value) {
    return
  }

  submitting.value = true
  try {
    await tokenStore.login({ mobile: form.mobile, code: form.code })
    goAfterLogin()
  }
  catch {
    // 错误提示已由 http 层统一弹出
  }
  finally {
    submitting.value = false
  }
}

onLoad((options) => {
  // 拦截器跳过来时会带 redirect，登录成功后回到原页面
  if (options?.redirect) {
    redirect.value = decodeURIComponent(options.redirect)
  }
})

onUnmounted(() => {
  if (timer) {
    clearInterval(timer)
    timer = null
  }
})
</script>

<template>
  <view class="min-h-screen flex flex-col bg-[#f5f7fa]">
    <view class="flex flex-col items-center px-6 pb-10 pt-20">
      <view class="h-16 w-16 flex items-center justify-center rounded-2xl bg-[#018d71]">
        <text class="text-3xl text-white font-bold">印</text>
      </view>
      <view class="mt-4 text-2xl text-[#101828] font-bold">
        易云印
      </view>
      <view class="mt-1 text-sm text-[#98a2b3]">
        到店自助打印，扫码即取
      </view>
    </view>

    <view class="px-6">
      <view class="h-12 flex items-center rounded-xl bg-white px-4">
        <text class="mr-3 text-sm text-[#475467]">手机号</text>
        <input
          v-model="form.mobile"
          class="flex-1 text-sm"
          type="number"
          :maxlength="11"
          placeholder="请输入手机号"
          placeholder-class="text-[#c0c6d1]"
        >
      </view>

      <view class="mt-3 h-12 flex items-center rounded-xl bg-white px-4">
        <text class="mr-3 text-sm text-[#475467]">验证码</text>
        <input
          v-model="form.code"
          class="flex-1 text-sm"
          type="number"
          :maxlength="6"
          placeholder="6 位短信验证码"
          placeholder-class="text-[#c0c6d1]"
        >
        <text
          class="pl-2 text-sm"
          :class="canSend ? 'text-[#018d71]' : 'text-[#c0c6d1]'"
          @click="handleSend"
        >
          {{ countdown > 0 ? `${countdown}s 后重发` : '获取验证码' }}
        </text>
      </view>

      <view
        class="mt-8 h-12 flex items-center justify-center rounded-full text-base text-white"
        :class="canSubmit ? 'bg-[#018d71]' : 'bg-[#018d71] opacity-50'"
        @click="handleLogin"
      >
        {{ submitting ? '登录中…' : '登录 / 注册' }}
      </view>

      <view class="mt-4 flex items-start" @click="agreed = !agreed">
        <view
          class="mr-2 mt-0.5 h-4 w-4 flex items-center justify-center border rounded-full"
          :class="agreed ? 'border-[#018d71] bg-[#018d71]' : 'border-[#d0d5dd] bg-white'"
        >
          <text v-if="agreed" class="text-[10px] text-white">✓</text>
        </view>
        <text class="text-xs text-[#98a2b3]">已阅读并同意《用户协议》与《隐私政策》</text>
      </view>

      <view class="mt-6 text-center text-xs text-[#c0c6d1]">
        未注册的手机号验证后将自动创建账号
      </view>
    </view>
  </view>
</template>
