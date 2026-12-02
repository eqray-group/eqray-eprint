<script lang="ts" setup>
import type { IWallet, IWalletTransaction } from '@/api/pay'
import type { PayChannel } from '@/service/payment'
import { getWallet, getWalletTransactions, recharge } from '@/api/pay'
import {
  availableOnlineChannels,
  defaultOnlineChannel,
  invokePayment,
} from '@/service/payment'

definePage({
  style: {
    navigationBarTitleText: '我的钱包',
    enablePullDownRefresh: true,
  },
})

const wallet = ref<IWallet | null>(null)
const transactions = ref<IWalletTransaction[]>([])
const total = ref(0)
const pageNo = ref(1)
const pageSize = 20
const loading = ref(false)
const loadingMore = ref(false)

const rechargeVisible = ref(false)
const rechargeAmount = ref(20)
const customAmount = ref('')
const channel = ref<PayChannel>(defaultOnlineChannel())
const channels = availableOnlineChannels()
const submitting = ref(false)

const QUICK_AMOUNTS = [10, 20, 50, 100, 200]

/** 分转元 */
function fen(value: number): string {
  return (Number(value || 0) / 100).toFixed(2)
}

/** 流水方向与金额文案 */
function txAmount(tx: IWalletTransaction): string {
  const sign = tx.direction === 1 ? '+' : '-'
  return `${sign}¥${fen(tx.amount)}`
}

/** 流水类型文案 */
function txTitle(tx: IWalletTransaction): string {
  const map: Record<string, string> = {
    wallet_recharge: '充值',
    print_consume: '打印消费',
    print_refund: '打印退款',
    manual_adjust: '人工调整',
  }
  return map[tx.bizType] || tx.bizType || '账户变动'
}

/** 加载钱包与首页流水 */
async function load(reset = true) {
  if (reset) {
    pageNo.value = 1
    loading.value = true
  }
  else {
    loadingMore.value = true
  }

  try {
    if (reset) {
      wallet.value = await getWallet()
    }
    const res = await getWalletTransactions({ pageNo: pageNo.value, pageSize })
    const list = res.list ?? []
    transactions.value = reset ? list : [...transactions.value, ...list]
    total.value = res.total ?? 0
  }
  catch {
    // 错误提示已由 http 层统一弹出
  }
  finally {
    loading.value = false
    loadingMore.value = false
  }
}

/** 触底加载更多 */
function loadMore() {
  if (loadingMore.value || transactions.value.length >= total.value) {
    return
  }
  pageNo.value += 1
  load(false)
}

/** 打开充值弹层 */
function openRecharge() {
  rechargeAmount.value = 20
  customAmount.value = ''
  rechargeVisible.value = true
}

/** 选择快捷金额 */
function pickAmount(amount: number) {
  rechargeAmount.value = amount
  customAmount.value = ''
}

/** 自定义金额输入（元），换算成分 */
function onCustomInput(event: any) {
  const value = String(event.detail.value || '')
  customAmount.value = value
  const yuan = Number(value)
  if (!Number.isNaN(yuan) && yuan > 0) {
    rechargeAmount.value = Math.round(yuan * 100)
  }
}

/** 提交充值并调起支付 */
async function submitRecharge() {
  if (submitting.value) {
    return
  }
  if (!rechargeAmount.value || rechargeAmount.value < 1) {
    uni.showToast({ title: '请输入充值金额', icon: 'none' })
    return
  }

  submitting.value = true
  try {
    const result = await recharge({
      amount: rechargeAmount.value,
      channelCode: channel.value,
    })
    const status = await invokePayment(result)
    if (status === 'paid') {
      uni.showToast({ title: '充值成功', icon: 'success' })
      rechargeVisible.value = false
      await load()
    }
    else {
      // 跳出收银台：回来时刷新一次
      rechargeVisible.value = false
    }
  }
  catch (err) {
    const message = err instanceof Error ? err.message : '充值失败'
    uni.showToast({ title: message, icon: 'none' })
  }
  finally {
    submitting.value = false
  }
}

onLoad(() => {
  load()
})

onShow(() => {
  // 从外部收银台返回时刷新余额
  if (wallet.value) {
    load()
  }
})

onPullDownRefresh(async () => {
  await load()
  uni.stopPullDownRefresh()
})

onReachBottom(() => {
  loadMore()
})
</script>

<template>
  <view class="min-h-screen bg-[#f5f7fa] pb-6">
    <view class="bg-[#018d71] px-4 pb-10 pt-6">
      <view class="text-xs text-white/80">
        可用余额（元）
      </view>
      <view class="mt-2 text-4xl text-white font-bold">
        {{ fen(wallet?.balance ?? 0) }}
      </view>
      <view class="mt-3 flex items-center text-xs text-white/80">
        <text class="mr-6">累计收入 ¥{{ fen(wallet?.totalIncome ?? 0) }}</text>
        <text>累计支出 ¥{{ fen(wallet?.totalExpense ?? 0) }}</text>
      </view>
    </view>

    <view class="px-4">
      <view class="flex items-center justify-between rounded-xl bg-white p-4 -mt-5">
        <view>
          <view class="text-sm text-[#101828] font-medium">
            充值
          </view>
          <view class="mt-1 text-xs text-[#98a2b3]">
            余额可用于直接支付打印订单
          </view>
        </view>
        <view
          class="h-9 w-24 flex items-center justify-center rounded-full bg-[#018d71] text-sm text-white"
          @click="openRecharge"
        >
          立即充值
        </view>
      </view>

      <view class="mt-3 rounded-xl bg-white p-4">
        <view class="text-sm text-[#101828] font-medium">
          收支明细
        </view>

        <view v-if="loading" class="py-8 text-center text-sm text-[#98a2b3]">
          加载中…
        </view>
        <view
          v-else-if="transactions.length === 0"
          class="py-8 text-center text-sm text-[#98a2b3]"
        >
          还没有流水记录
        </view>

        <view v-for="tx in transactions" :key="tx.id" class="mt-3 border-t border-[#f2f4f7] pt-3">
          <view class="flex items-center justify-between">
            <view>
              <view class="text-sm text-[#101828]">
                {{ txTitle(tx) }}
              </view>
              <view class="mt-1 text-xs text-[#98a2b3]">
                {{ tx.createdAt || '' }}
              </view>
            </view>
            <view class="text-right">
              <view
                class="text-sm font-medium"
                :class="tx.direction === 1 ? 'text-[#018d71]' : 'text-[#101828]'"
              >
                {{ txAmount(tx) }}
              </view>
              <view class="mt-1 text-xs text-[#98a2b3]">
                余额 ¥{{ fen(tx.balance) }}
              </view>
            </view>
          </view>
        </view>

        <view v-if="loadingMore" class="py-3 text-center text-xs text-[#98a2b3]">
          加载更多…
        </view>
      </view>
    </view>

    <view v-if="rechargeVisible" class="fixed inset-0 z-50 bg-black/40" @click="rechargeVisible = false">
      <view class="absolute bottom-0 left-0 right-0 rounded-t-2xl bg-white p-4" @click.stop>
        <view class="flex items-center justify-between">
          <text class="text-base text-[#101828] font-medium">充值金额</text>
          <text class="text-sm text-[#98a2b3]" @click="rechargeVisible = false">关闭</text>
        </view>

        <view class="mt-4 flex flex-wrap gap-2">
          <text
            v-for="amount in QUICK_AMOUNTS"
            :key="amount"
            class="rounded-lg px-4 py-2 text-sm"
            :class="
              rechargeAmount === amount * 100 && !customAmount
                ? 'bg-[#018d71] text-white'
                : 'bg-[#f9fafb] text-[#475467]'
            "
            @click="pickAmount(amount)"
          >
            ¥{{ amount }}
          </text>
        </view>

        <view class="mt-3 flex items-center rounded-lg bg-[#f9fafb] px-3 py-2">
          <text class="mr-2 text-sm text-[#475467]">¥</text>
          <input
            class="flex-1 text-sm"
            type="digit"
            placeholder="自定义金额"
            placeholder-class="text-[#c0c6d1]"
            :value="customAmount"
            @input="onCustomInput"
          >
        </view>

        <view class="mt-4 text-xs text-[#98a2b3]">
          支付方式
        </view>
        <view class="mt-2 flex flex-wrap gap-2">
          <text
            v-for="item in channels"
            :key="item.code"
            class="rounded-lg px-4 py-2 text-sm"
            :class="
              channel === item.code ? 'bg-[#018d71] text-white' : 'bg-[#f9fafb] text-[#475467]'
            "
            @click="channel = item.code"
          >
            {{ item.label }}
          </text>
        </view>

        <view
          class="mt-6 h-11 flex items-center justify-center rounded-full bg-[#018d71] text-white"
          :class="submitting ? 'opacity-50' : ''"
          @click="submitRecharge"
        >
          {{ submitting ? '提交中…' : `确认充值 ¥${fen(rechargeAmount)}` }}
        </view>
      </view>
    </view>
  </view>
</template>
