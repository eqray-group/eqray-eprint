<script lang="ts" setup>
import type { IOrderItem, IOrderLine } from '@/api/order'
import type { PayChannel } from '@/service/payment'
import { cancelOrder, getOrderDetail, orderStatusText, payOrder } from '@/api/order'
import {
  availableOnlineChannels,
  defaultOnlineChannel,
  ensureWechatBinding,
  invokePayment,
  PAY_CHANNEL,
} from '@/service/payment'

definePage({
  style: {
    navigationBarTitleText: '订单详情',
    enablePullDownRefresh: true,
  },
})

const orderNo = ref('')
const order = ref<IOrderItem | null>(null)
const lines = ref<IOrderLine[]>([])
const loading = ref(false)
const paying = ref(false)
const channel = ref<PayChannel>(defaultOnlineChannel())
const channels = availableOnlineChannels()

let pollTimer: ReturnType<typeof setInterval> | null = null
let pollCount = 0

/** 分转元 */
function fen(value: number): string {
  return (Number(value || 0) / 100).toFixed(2)
}

/** 明细参数文案 */
function lineParams(line: IOrderLine): string {
  const paper = line.paperType?.toUpperCase() || 'A4'
  const color = line.colorType === 'color' ? '彩色' : '黑白'
  const mode = line.printMode === 'double' ? '双面' : '单面'
  const orientation = line.orientation === 'landscape' ? '横向' : '纵向'
  return `${paper} · ${color} · ${mode} · ${orientation}`
}

/** 明细状态是否打印失败 */
function lineFailed(line: IOrderLine): boolean {
  return line.status === 3 || !!line.failReason
}

/** 加载订单详情 */
async function load() {
  if (!orderNo.value) {
    return
  }

  loading.value = true
  try {
    const res = await getOrderDetail(orderNo.value)
    order.value = res.order
    lines.value = res.items ?? []
  }
  catch {
    // 错误提示已由 http 层统一弹出
  }
  finally {
    loading.value = false
  }
}

/** 停止轮询支付状态 */
function stopPolling() {
  if (pollTimer) {
    clearInterval(pollTimer)
    pollTimer = null
  }
}

/**
 * 支付后轮询订单状态：H5 跳出收银台回来时回调可能延迟，
 * 最多查 20 次（约 60 秒），查到已支付或状态变化就停
 */
function startPolling() {
  stopPolling()
  pollCount = 0
  pollTimer = setInterval(async () => {
    pollCount += 1
    if (!order.value || pollCount > 20) {
      stopPolling()
      return
    }

    await load()
    const current = order.value
    if (!current) {
      stopPolling()
      return
    }

    // 已退款：退款回调走完，停轮询并提示
    if (current.orderStatus === 7) {
      stopPolling()
      uni.showToast({ title: '已退款', icon: 'success' })
      return
    }

    // 已支付：后续打印状态由页面刷新即可，不必继续轮询
    if (current.payStatus === 1) {
      stopPolling()
      return
    }

    // 只在「待支付」「退款中」两种状态继续等结果
    if (current.orderStatus !== 0 && current.orderStatus !== 6) {
      stopPolling()
    }
  }, 3000)
}

/** 待支付订单重新发起支付 */
async function handlePay() {
  if (!order.value || paying.value) {
    return
  }

  paying.value = true
  try {
    // 小程序先静默绑定微信，后端创建支付单时才拿得到 openid
    await ensureWechatBinding()

    const result = await payOrder(order.value.orderNo, { channelCode: channel.value })
    const status = await invokePayment(result)
    if (status === 'paid') {
      uni.showToast({ title: '支付成功', icon: 'success' })
      await load()
      return
    }
    // 跳出收银台：回来时 onShow 会刷新，同时轮询兜底
    startPolling()
  }
  catch (err) {
    const message = err instanceof Error ? err.message : '支付失败'
    uni.showToast({ title: message, icon: 'none' })
  }
  finally {
    paying.value = false
  }
}

/** 取消订单：待支付直接关单，已支付未打印走原路退款 */
async function handleCancel() {
  const current = order.value
  if (!current) {
    return
  }

  const paid = current.payStatus === 1
  uni.showModal({
    title: '取消订单',
    content: paid
      ? '订单已支付且尚未开始打印，取消后将原路退款，确定继续吗？'
      : '确定取消这笔订单吗？',
    success: async (res) => {
      if (!res.confirm) {
        return
      }

      try {
        await cancelOrder(current.orderNo)
        uni.showToast({ title: paid ? '已申请退款' : '订单已取消', icon: 'none' })
        await load()
        // 退款是异步回调，取消后继续轮询到「已退款」
        if (paid) {
          startPolling()
        }
      }
      catch (err) {
        const message = err instanceof Error ? err.message : '取消失败'
        uni.showToast({ title: message, icon: 'none' })
      }
    },
  })
}

/** 复制取件码，方便到店出示 */
function copyPickupCode() {
  if (!order.value?.pickupCode) {
    return
  }
  uni.setClipboardData({
    data: order.value.pickupCode,
    success: () => uni.showToast({ title: '取件码已复制', icon: 'none' }),
  })
}

onLoad((options) => {
  orderNo.value = options?.orderNo ?? ''
  load()
})

onShow(() => {
  // 从收银台或退款后返回：待支付、退款中继续轮询结果
  if (order.value && (order.value.orderStatus === 0 || order.value.orderStatus === 6)) {
    startPolling()
  }
})

onHide(() => {
  stopPolling()
})

onUnload(() => {
  stopPolling()
})

onPullDownRefresh(async () => {
  await load()
  uni.stopPullDownRefresh()
})
</script>

<template>
  <view class="min-h-screen bg-[#f5f7fa] pb-24">
    <view v-if="!order && loading" class="pt-16 text-center text-sm text-[#98a2b3]">
      正在加载订单…
    </view>

    <template v-else-if="order">
      <view class="bg-[#018d71] px-4 pb-8 pt-5">
        <view class="text-lg text-white font-bold">
          {{ orderStatusText(order.orderStatus) }}
        </view>
        <view class="mt-1 text-xs text-white/80">
          订单号 {{ order.orderNo }}
        </view>
      </view>

      <view
        v-if="order.pickupCode && order.orderStatus === 3"
        class="mx-4 rounded-xl bg-white p-5 text-center -mt-4"
      >
        <view class="text-xs text-[#98a2b3]">
          取件码
        </view>
        <view class="mt-2 text-3xl text-[#018d71] font-bold tracking-widest">
          {{ order.pickupCode }}
        </view>
        <view class="mt-2 text-xs text-[#98a2b3]">
          到店后向店员出示取件码领取
        </view>
        <view class="mt-3 text-xs text-[#018d71]" @click="copyPickupCode">
          复制取件码
        </view>
      </view>

      <view v-else class="mx-4 rounded-xl bg-white p-4 -mt-4">
        <view class="flex items-center justify-between text-xs text-[#98a2b3]">
          <text>共 {{ order.itemCount }} 个文件 · {{ order.totalPages }} 页</text>
          <text>实付 ¥{{ fen(order.payAmount) }}</text>
        </view>
      </view>

      <view class="mx-4 mt-3 rounded-xl bg-white p-4">
        <view class="text-sm text-[#101828] font-medium">
          打印明细
        </view>
        <view v-for="line in lines" :key="line.id" class="mt-3 border-t border-[#f2f4f7] pt-3">
          <view class="flex items-start justify-between">
            <view class="flex-1 overflow-hidden">
              <view class="truncate text-sm text-[#101828]">
                {{ line.fileName }}
              </view>
              <view class="mt-1 text-xs text-[#98a2b3]">
                {{ lineParams(line) }}
              </view>
              <view class="mt-1 text-xs text-[#98a2b3]">
                {{ line.pageCount }} 页 × {{ line.copies }} 份
                <text v-if="line.pageRange"> · 范围 {{ line.pageRange }}</text>
              </view>
              <view v-if="lineFailed(line)" class="mt-1 text-xs text-[#d92d20]">
                打印失败：{{ line.failReason || '请联系门店处理' }}
              </view>
            </view>
            <text class="ml-2 text-sm text-[#101828]">¥{{ fen(line.amount) }}</text>
          </view>
        </view>
      </view>

      <view class="mx-4 mt-3 rounded-xl bg-white p-4">
        <view class="flex items-center justify-between text-sm">
          <text class="text-[#98a2b3]">订单金额</text>
          <text class="text-[#101828]">¥{{ fen(order.totalAmount) }}</text>
        </view>
        <view v-if="order.discountAmount > 0" class="mt-2 flex items-center justify-between text-sm">
          <text class="text-[#98a2b3]">会员折扣</text>
          <text class="text-[#d92d20]">-¥{{ fen(order.discountAmount) }}</text>
        </view>
        <view class="mt-2 flex items-center justify-between text-sm">
          <text class="text-[#98a2b3]">实付金额</text>
          <text class="text-[#101828] font-bold">¥{{ fen(order.payAmount) }}</text>
        </view>
        <view v-if="order.remark" class="mt-2 text-xs text-[#98a2b3]">
          备注：{{ order.remark }}
        </view>
      </view>

      <view
        v-if="order.orderStatus === 0"
        class="mx-4 mt-3 rounded-xl bg-white p-4"
      >
        <view class="text-sm text-[#101828] font-medium">
          选择支付方式
        </view>
        <view
          v-for="item in channels"
          :key="item.code"
          class="mt-2 flex items-center justify-between rounded-lg bg-[#f9fafb] px-3 py-3"
          @click="channel = item.code"
        >
          <view>
            <view class="text-sm text-[#101828]">
              {{ item.label }}
            </view>
            <view class="mt-1 text-xs text-[#98a2b3]">
              {{ item.desc }}
            </view>
          </view>
          <view
            class="h-4 w-4 border rounded-full"
            :class="channel === item.code ? 'border-[#018d71] bg-[#018d71]' : 'border-[#d0d5dd]'"
          />
        </view>
        <view
          class="mt-2 flex items-center justify-between rounded-lg bg-[#f9fafb] px-3 py-3"
          @click="channel = PAY_CHANNEL.BALANCE"
        >
          <view>
            <view class="text-sm text-[#101828]">
              余额支付
            </view>
            <view class="mt-1 text-xs text-[#98a2b3]">
              余额不足时会提示改用在线支付
            </view>
          </view>
          <view
            class="h-4 w-4 border rounded-full"
            :class="
              channel === PAY_CHANNEL.BALANCE
                ? 'border-[#018d71] bg-[#018d71]'
                : 'border-[#d0d5dd]'
            "
          />
        </view>
      </view>
    </template>

    <view
      v-if="order && (order.orderStatus === 0 || order.orderStatus === 1)"
      class="fixed bottom-0 left-0 right-0 flex items-center bg-white px-4 py-3 shadow"
    >
      <view
        class="h-11 flex items-center justify-center border border-[#d0d5dd] rounded-full px-6 text-sm text-[#475467]"
        @click="handleCancel"
      >
        取消订单
      </view>
      <view
        v-if="order.orderStatus === 0"
        class="ml-3 h-11 flex flex-1 items-center justify-center rounded-full bg-[#018d71] text-white"
        :class="paying ? 'opacity-50' : ''"
        @click="handlePay"
      >
        {{ paying ? '支付中…' : `支付 ¥${fen(order.payAmount)}` }}
      </view>
    </view>
  </view>
</template>
