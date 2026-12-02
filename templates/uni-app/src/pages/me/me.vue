<script lang="ts" setup>
import { useTokenStore } from '@/store/token'
import { useUserStore } from '@/store/user'

definePage({
  style: {
    navigationBarTitleText: '我的',
  },
})

const userStore = useUserStore()
const tokenStore = useTokenStore()

const nickname = computed(() => userStore.userInfo.nickname || '易云印用户')

// 手机号打码展示，未绑定时给出提示
const mobileText = computed(() => {
  const mobile = userStore.userInfo.mobile || ''
  if (mobile.length !== 11) {
    return '未绑定手机号'
  }
  return `${mobile.slice(0, 3)}****${mobile.slice(7)}`
})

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
      <view class="overflow-hidden rounded-xl bg-white -mt-4">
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
