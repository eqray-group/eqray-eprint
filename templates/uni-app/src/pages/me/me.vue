<script lang="ts" setup>
import type { IMemberCard } from '@/api/member'
import { getMyCard } from '@/api/member'
import { useTokenStore } from '@/store/token'
import { useUserStore } from '@/store/user'

definePage({
  style: {
    navigationBarTitleText: '我的',
  },
})

const userStore = useUserStore()
const tokenStore = useTokenStore()

const card = ref<IMemberCard | null>(null)

const nickname = computed(() => userStore.userInfo.nickname || '易云印用户')

// 手机号打码展示，未绑定时给出提示
const mobileText = computed(() => {
  const mobile = userStore.userInfo.mobile || ''
  if (mobile.length !== 11) {
    return '未绑定手机号'
  }
  return `${mobile.slice(0, 3)}****${mobile.slice(7)}`
})

// 折扣文案：95 → 9.5 折，100 → 原价
const discountText = computed(() => {
  const percent = card.value?.discountPercent ?? 100
  if (percent >= 100) {
    return '原价'
  }

  return `${(percent / 10).toFixed(1).replace(/\.0$/, '')} 折`
})

// 有效期文案：没设结束时间视为长期有效
const validText = computed(() => {
  const current = card.value
  if (!current) {
    return ''
  }
  if (!current.endTime) {
    return '长期有效'
  }
  return `${current.startTime ?? ''} 至 ${current.endTime}`
})

// 卡号只留后 4 位，避免整串展示
const cardNoText = computed(() => {
  const cardNo = card.value?.cardNo ?? ''
  return cardNo.length > 4 ? `**** ${cardNo.slice(-4)}` : cardNo
})

// 拉取会员卡：未发卡时后端返回业务错误，按无卡处理即可
async function loadCard() {
  try {
    card.value = await getMyCard()
  }
  catch {
    card.value = null
  }
}

// 进入订单列表
function goOrders() {
  uni.navigateTo({ url: '/pages/order/index' })
}

// 进入钱包
function goWallet() {
  uni.navigateTo({ url: '/pages/wallet/index' })
}

// 退出登录：确认后清本地令牌并回到登录页
function handleLogout() {
  uni.showModal({
    title: '退出登录',
    content: '确定要退出当前账号吗？',
    success: async (res) => {
      if (!res.confirm) {
        return
      }
      await tokenStore.logout()
      uni.reLaunch({ url: '/pages/login/index' })
    },
  })
}

onShow(() => {
  // 后台改卡后回来能立刻看到新的折扣
  loadCard()
})
</script>

<template>
  <view class="min-h-screen bg-[#f5f7fa] pb-6">
    <view class="bg-[#018d71] px-6 pb-8 pt-10">
      <view class="flex items-center">
        <image
          :src="userStore.userInfo.avatar || '/static/images/default-avatar.png'"
          class="h-14 w-14 rounded-full bg-white"
          mode="aspectFill"
        />
        <view class="ml-3">
          <view class="text-lg text-white font-bold">
            {{ nickname }}
          </view>
          <view class="mt-1 text-xs text-white/80">
            {{ mobileText }}
          </view>
        </view>
      </view>
    </view>

    <view class="px-4">
      <view class="rounded-xl bg-white p-4 shadow-sm -mt-4">
        <view class="flex items-center justify-between">
          <view>
            <view class="text-sm text-[#101828] font-medium">
              {{ card ? card.cardName : '暂无会员卡' }}
            </view>
            <view class="mt-1 text-xs text-[#98a2b3]">
              {{ card ? validText : '打印结算按原价计费' }}
            </view>
          </view>
          <view class="text-right">
            <view class="text-xl text-[#018d71] font-bold">
              {{ discountText }}
            </view>
            <view v-if="card" class="mt-1 text-xs text-[#98a2b3]">
              {{ cardNoText }}
            </view>
          </view>
        </view>
      </view>

      <view class="mt-4 overflow-hidden rounded-xl bg-white">
        <view class="flex items-center justify-between px-4 py-4" @click="goOrders">
          <text class="text-sm text-[#101828]">我的订单</text>
          <text class="text-sm text-[#c0c6d1]">›</text>
        </view>
        <view class="mx-4 h-px bg-[#f2f4f7]" />
        <view class="flex items-center justify-between px-4 py-4" @click="goWallet">
          <text class="text-sm text-[#101828]">我的钱包</text>
          <text class="text-sm text-[#c0c6d1]">›</text>
        </view>
      </view>

      <view class="mt-4 overflow-hidden rounded-xl bg-white">
        <view class="flex items-center justify-between px-4 py-4" @click="handleLogout">
          <text class="text-sm text-[#d92d20]">退出登录</text>
          <text class="text-sm text-[#c0c6d1]">›</text>
        </view>
      </view>

      <view class="mt-10 text-center text-xs text-[#c0c6d1]">
        易云印 · 到店自助打印
      </view>
    </view>
  </view>
</template>
