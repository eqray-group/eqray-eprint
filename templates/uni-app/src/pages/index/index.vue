<script lang="ts" setup>
import type { IShopItem } from '@/api/shop'
import { getShopList } from '@/api/shop'

definePage({
  type: 'home',
  style: {
    navigationStyle: 'custom',
    navigationBarTitleText: '易云印',
    enablePullDownRefresh: true,
  },
})

const shops = ref<IShopItem[]>([])
const loading = ref(false)

// 营业时间文案：JSON 时段转「09:00-21:00」，为空或异常时按全天营业展示
function describeHours(raw?: string | null): string {
  if (!raw) {
    return '全天营业'
  }

  try {
    const slots = JSON.parse(raw) as { start: string, end: string }[]
    if (!Array.isArray(slots) || slots.length === 0) {
      return '全天营业'
    }
    return slots.map(slot => `${slot.start}-${slot.end}`).join(' / ')
  }
  catch {
    return '全天营业'
  }
}

// 门店首字，作为无封面图时的占位
const firstChar = (name: string): string => (name ? name.slice(0, 1) : '店')

// 加载门店列表：只返回审核通过且营业中的门店
async function loadShops() {
  loading.value = true
  try {
    shops.value = await getShopList()
  }
  catch {
    // 错误提示已由 http 层统一弹出
  }
  finally {
    loading.value = false
  }
}

// 进入下单页：带上门店 ID 与名称，下单页据此查询可售组合
function handleShopClick(shop: IShopItem) {
  uni.navigateTo({
    url: `/pages/print/create?shopId=${shop.id}&shopName=${encodeURIComponent(shop.name)}`,
  })
}

onLoad(() => {
  loadShops()
})

onPullDownRefresh(async () => {
  await loadShops()
  uni.stopPullDownRefresh()
})
</script>

<template>
  <view class="min-h-screen bg-[#f5f7fa] pb-6">
    <view class="bg-[#018d71] px-6 pb-6 pt-safe">
      <view class="pt-10 text-xl text-white font-bold">
        易云印
      </view>
      <view class="mt-1 text-sm text-white/80">
        选择门店，到店自助打印
      </view>
    </view>

    <view class="px-4">
      <view class="flex items-center justify-between rounded-xl bg-white px-4 py-3 shadow-sm -mt-4">
        <text class="text-sm text-[#475467]">附近门店</text>
        <text class="text-sm text-[#018d71]" @click="loadShops">
          {{ loading ? '刷新中…' : '刷新' }}
        </text>
      </view>

      <view v-if="loading && shops.length === 0" class="mt-6 text-center text-sm text-[#98a2b3]">
        正在加载门店…
      </view>

      <view v-else-if="shops.length === 0" class="mt-6 text-center text-sm text-[#98a2b3]">
        暂时没有营业中的门店
      </view>

      <view v-else class="mt-4">
        <view
          v-for="shop in shops"
          :key="shop.id"
          class="mb-3 flex items-center rounded-xl bg-white p-4"
          @click="handleShopClick(shop)"
        >
          <image
            v-if="shop.avatar"
            :src="shop.avatar"
            class="h-12 w-12 shrink-0 rounded-lg"
            mode="aspectFill"
          />
          <view
            v-else
            class="h-12 w-12 flex shrink-0 items-center justify-center rounded-lg bg-[#e6f5f1]"
          >
            <text class="text-lg text-[#018d71] font-bold">{{ firstChar(shop.name) }}</text>
          </view>

          <view class="ml-3 flex-1 overflow-hidden">
            <view class="truncate text-base text-[#101828] font-medium">
              {{ shop.name }}
            </view>
            <view class="mt-1 truncate text-xs text-[#98a2b3]">
              {{ shop.address || '暂无地址' }}
            </view>
            <view class="mt-1 text-xs text-[#98a2b3]">
              营业时间：{{ describeHours(shop.businessHours) }}
            </view>
          </view>

          <text class="ml-2 text-sm text-[#c0c6d1]">›</text>
        </view>
      </view>
    </view>
  </view>
</template>
