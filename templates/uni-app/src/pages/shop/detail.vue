<script lang="ts" setup>
import type { IBannerItem, ISellableCombo, IShopDetail } from '@/api/shop'
import { getShopBanners, getShopDetail, getShopSellable } from '@/api/shop'
import { loginPageUrl } from '@/router/config'
import { useTokenStore } from '@/store/token'
import { describeBusinessHours, distanceMeters, formatDistance, hasCoordinate } from '@/utils/geo'

definePage({
  style: {
    navigationBarTitleText: '门店详情',
  },
})

/** 价格表行：固定 4 个组合，按纸张分组展示 */
const PRICE_MODES = [
  { colorType: 'bw', printMode: 'single', label: '黑白单面' },
  { colorType: 'bw', printMode: 'double', label: '黑白双面' },
  { colorType: 'color', printMode: 'single', label: '彩色单面' },
  { colorType: 'color', printMode: 'double', label: '彩色双面' },
]

const tokenStore = useTokenStore()

const shopId = ref('')
const shop = ref<IShopDetail | null>(null)
const combos = ref<ISellableCombo[]>([])
const banners = ref<IBannerItem[]>([])
const loading = ref(false)
const distance = ref<number | null>(null)

/** 有价格的纸张种类，A4 在前 */
const papers = computed(() => {
  const set = new Set(combos.value.map(item => item.paperType))
  return ['a4', 'a3'].filter(paper => set.has(paper))
})

/** 分转元 */
function fen(value: number): string {
  return (Number(value || 0) / 100).toFixed(2)
}

/** 查某个组合的单价（分），不可售返回 null */
function priceOf(paperType: string, colorType: string, printMode: string): number | null {
  const combo = combos.value.find(
    item =>
      item.paperType === paperType
      && item.colorType === colorType
      && item.printMode === printMode,
  )
  return combo ? combo.price : null
}

/** 价格文案：不可售显示「暂不支持」，避免模板里做非空断言 */
function priceText(paperType: string, colorType: string, printMode: string): string {
  const price = priceOf(paperType, colorType, printMode)

  return price === null ? '暂不支持' : `¥${fen(price)}`
}

/** 门店首字，作为无封面图时的占位 */
function firstChar(name: string): string {
  return name ? name.slice(0, 1) : '店'
}

/** 距离文案 */
const distanceText = computed(() => {
  if (distance.value === null) {
    return ''
  }
  return formatDistance(distance.value)
})

/** 定位后算与门店的距离，失败就只显示地址 */
async function locate() {
  const current = shop.value
  if (!current || !hasCoordinate(current.latitude, current.longitude)) {
    return
  }

  try {
    const res = await uni.getLocation({ type: 'gcj02' })
    distance.value = distanceMeters(
      res.latitude,
      res.longitude,
      current.latitude,
      current.longitude,
    )
  }
  catch {
    distance.value = null
  }
}

/** 加载详情、可售组合与轮播 */
async function load() {
  if (!shopId.value) {
    return
  }

  loading.value = true
  try {
    shop.value = await getShopDetail(shopId.value)
    uni.setNavigationBarTitle({ title: shop.value.name })
  }
  catch {
    shop.value = null
  }
  finally {
    loading.value = false
  }

  try {
    combos.value = await getShopSellable(shopId.value)
  }
  catch {
    combos.value = []
  }

  try {
    banners.value = await getShopBanners(shopId.value)
  }
  catch {
    banners.value = []
  }

  await locate()
}

/** 打开地图导航 */
function openMap() {
  const current = shop.value
  if (!current || !hasCoordinate(current.latitude, current.longitude)) {
    uni.showToast({ title: '该门店还没有设置坐标', icon: 'none' })
    return
  }

  uni.openLocation({
    latitude: current.latitude,
    longitude: current.longitude,
    name: current.name,
    address: current.address,
  })
}

/** 进入下单页：未登录先去登录，登录后直接回到下单页 */
function goCreate() {
  const current = shop.value
  if (!current) {
    return
  }

  const url = `/pages/print/create?shopId=${current.id}&shopName=${encodeURIComponent(current.name)}`
  if (!tokenStore.hasLogin) {
    uni.navigateTo({ url: loginPageUrl(url) })
    return
  }

  uni.navigateTo({ url })
}

onLoad((options) => {
  shopId.value = options?.id ?? ''
  load()
})
</script>

<template>
  <view class="min-h-screen bg-[#f5f7fa] pb-24">
    <view v-if="loading && !shop" class="pt-16 text-center text-sm text-[#98a2b3]">
      正在加载门店…
    </view>

    <view v-else-if="!shop" class="pt-16 text-center text-sm text-[#98a2b3]">
      门店不存在或已停业
    </view>

    <template v-else>
      <swiper v-if="banners.length" class="h-40" indicator-dots autoplay circular>
        <swiper-item v-for="banner in banners" :key="banner.id">
          <image :src="banner.imageUrl" class="h-40 w-full" mode="aspectFill" />
        </swiper-item>
      </swiper>

      <view class="mx-4 rounded-xl bg-white p-4" :class="banners.length ? 'mt-3' : 'mt-4'">
        <view class="flex items-start">
          <image
            v-if="shop.avatar"
            :src="shop.avatar"
            class="h-14 w-14 shrink-0 rounded-lg"
            mode="aspectFill"
          />
          <view
            v-else
            class="h-14 w-14 flex shrink-0 items-center justify-center rounded-lg bg-[#e6f5f1]"
          >
            <text class="text-xl text-[#018d71] font-bold">{{ firstChar(shop.name) }}</text>
          </view>

          <view class="ml-3 flex-1 overflow-hidden">
            <view class="truncate text-base text-[#101828] font-bold">
              {{ shop.name }}
            </view>
            <view class="mt-1 text-xs text-[#98a2b3]">
              营业时间：{{ describeBusinessHours(shop.businessHours) }}
            </view>
            <view class="mt-1 flex items-center text-xs text-[#98a2b3]">
              <text class="truncate">{{ shop.address || '暂无地址' }}</text>
              <text v-if="distanceText" class="ml-2 shrink-0 text-[#018d71]">{{ distanceText }}</text>
            </view>
          </view>
        </view>

        <view class="mt-3 flex items-center gap-2">
          <view
            class="h-9 flex flex-1 items-center justify-center border border-[#d0d5dd] rounded-full text-sm text-[#475467]"
            @click="openMap"
          >
            导航到店
          </view>
          <view
            class="h-9 flex flex-1 items-center justify-center rounded-full bg-[#018d71] text-sm text-white"
            @click="goCreate"
          >
            开始打印
          </view>
        </view>
      </view>

      <view class="mx-4 mt-3 rounded-xl bg-white p-4">
        <view class="text-sm text-[#101828] font-medium">
          打印价格
        </view>
        <view class="mt-1 text-xs text-[#98a2b3]">
          单位：元 / 页，会员折扣在结算时自动抵扣
        </view>

        <view v-if="papers.length === 0" class="py-6 text-center text-sm text-[#98a2b3]">
          该门店暂未配置可打印的价格
        </view>

        <view v-for="paper in papers" :key="paper" class="mt-4">
          <view class="text-sm text-[#101828] font-medium">
            {{ paper.toUpperCase() }}
          </view>
          <view class="grid grid-cols-2 mt-2 gap-2">
            <view
              v-for="mode in PRICE_MODES"
              :key="`${paper}-${mode.colorType}-${mode.printMode}`"
              class="rounded-lg bg-[#f9fafb] px-3 py-2"
            >
              <view class="text-xs text-[#98a2b3]">
                {{ mode.label }}
              </view>
              <view
                class="mt-1 text-sm font-medium"
                :class="
                  priceOf(paper, mode.colorType, mode.printMode) === null
                    ? 'text-[#c0c6d1]'
                    : 'text-[#101828]'
                "
              >
                {{ priceText(paper, mode.colorType, mode.printMode) }}
              </view>
            </view>
          </view>
        </view>
      </view>
    </template>
  </view>
</template>
