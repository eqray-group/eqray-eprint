<script lang="ts" setup>
import type { IOrderItem } from '@/api/order'
import { getOrderList, ORDER_STATUS_TEXT } from '@/api/order'

definePage({
  style: {
    navigationBarTitleText: '我的订单',
    enablePullDownRefresh: true,
  },
})

const orders = ref<IOrderItem[]>([])
const loading = ref(false)

// 分转元展示，保留两位
const fenToYuan = (fen: number): string => (Number(fen || 0) / 100).toFixed(2)

// 状态文案，未知状态兜底为「未知」
const statusText = (status: number): string => ORDER_STATUS_TEXT[status] ?? '未知'

// 待取件用高亮色，其余用灰
const statusColor = (status: number): string => (status === 3 ? 'text-[#018d71]' : 'text-[#98a2b3]')

// 进入订单详情
function goDetail(orderNo: string) {
  uni.navigateTo({ url: `/pages/order/detail?orderNo=${orderNo}` })
}

// 加载订单列表（按创建时间倒序）
async function loadOrders() {
  loading.value = true
  try {
    const res = await getOrderList({ pageNo: 1, pageSize: 20 })
    orders.value = res.list ?? []
  }
  catch {
    // 错误提示已由 http 层统一弹出
  }
  finally {
    loading.value = false
  }
}

onLoad(() => {
  loadOrders()
})

onPullDownRefresh(async () => {
  await loadOrders()
  uni.stopPullDownRefresh()
})
</script>

<template>
  <view class="min-h-screen bg-[#f5f7fa] px-4 py-4">
    <view v-if="loading && orders.length === 0" class="mt-10 text-center text-sm text-[#98a2b3]">
      正在加载订单…
    </view>

    <view v-else-if="orders.length === 0" class="mt-10 text-center text-sm text-[#98a2b3]">
      还没有订单，去首页选个门店吧
    </view>

    <view v-else>
      <view
        v-for="order in orders"
        :key="order.id"
        class="mb-3 rounded-xl bg-white p-4"
        @click="goDetail(order.orderNo)"
      >
        <view class="flex items-center justify-between">
          <text class="text-sm text-[#101828]">单号 {{ order.orderNo }}</text>
          <text class="text-sm" :class="statusColor(order.orderStatus)">
            {{ statusText(order.orderStatus) }}
          </text>
        </view>

        <view class="mt-3 flex items-end justify-between">
          <view>
            <view class="text-xs text-[#98a2b3]">
              共 {{ order.itemCount }} 个文件
            </view>
            <view v-if="order.pickupCode" class="mt-1 text-xs text-[#475467]">
              取件码：<text class="text-base text-[#018d71] font-bold">{{ order.pickupCode }}</text>
            </view>
          </view>
          <text class="text-lg text-[#101828] font-bold">¥{{ fenToYuan(order.payAmount) }}</text>
        </view>
      </view>
    </view>
  </view>
</template>
