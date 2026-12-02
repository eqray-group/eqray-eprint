<script lang="ts" setup>
import type { IShopItem } from '@/api/shop'
import { getShopList } from '@/api/shop'
import { describeBusinessHours, distanceMeters, formatDistance, hasCoordinate } from '@/utils/geo'

definePage({
  type: 'home',
  style: {
    navigationStyle: 'custom',
    navigationBarTitleText: '易云印',
    enablePullDownRefresh: true,
  },
})

/** 门店 + 与当前位置的距离（米），拿不到位置时为 null */
interface IShopWithDistance extends IShopItem {
  distance: number | null
}

const shops = ref<IShopWithDistance[]>([])
const loading = ref(false)
const locating = ref(false)
/** 当前定位，失败时为 null；排序与距离展示都依赖它 */
const location = ref<{ latitude: number, longitude: number } | null>(null)

/** 店铺首字，作为无封面图时的占位 */
function firstChar(name: string): string {
  return name ? name.slice(0, 1) : '店'
}

/** 距离文案 */
function distanceText(shop: IShopWithDistance): string {
  return shop.distance === null ? '' : formatDistance(shop.distance)
}

/** 按距离升序，没有坐标或没有定位的门店排在后面（按名称） */
const sortedShops = computed(() => {
  return [...shops.value].sort((a, b) => {
    if (a.distance !== null && b.distance !== null) {
      return a.distance - b.distance
    }
    if (a.distance !== null) {
      return -1
    }
    if (b.distance !== null) {
      return 1
    }
    return a.name.localeCompare(b.name)
  })
})

/** 获取当前位置：用户拒绝授权或浏览器不支持时静默降级为不排序 */
async function locate() {
  locating.value = true
  try {
    const res = await uni.getLocation({ type: 'gcj02' })
    location.value = { latitude: res.latitude, longitude: res.longitude }
  }
  catch {
    location.value = null
  }
  finally {
    locating.value = false
  }
}

/** 按当前定位给门店补距离 */
function applyDistance(list: IShopItem[]): IShopWithDistance[] {
  const origin = location.value
  return list.map((shop) => {
    if (!origin || !hasCoordinate(shop.latitude, shop.longitude)) {
      return { ...shop, distance: null }
    }

    return {
      ...shop,
      distance: distanceMeters(origin.latitude, origin.longitude, shop.latitude, shop.longitude),
    }
  })
}

/** 加载门店：先定位再请求，避免列表先渲染再跳动 */
async function loadShops() {
  loading.value = true
  try {
    if (!location.value) {
      await locate()
    }
    const list = await getShopList()
    shops.value = applyDistance(list)
  }
  catch {
    // 错误提示已由 http 层统一弹出
  }
  finally {
    loading.value = false
  }
}

/** 重新定位并刷新排序 */
async function refresh() {
  await locate()
  await loadShops()
}

/** 进入门店详情，下单从详情页发起 */
function handleShopClick(shop: IShopWithDistance) {
  uni.navigateTo({ url: `/pages/shop/detail?id=${shop.id}` })
}

onLoad(() => {
  loadShops()
})

onShow(() => {
  // 从详情页返回时距离可能已变（用户移动了位置），仅在无定位时补一次
  if (!location.value && shops.value.length > 0) {
    refresh()
  }
})

onPullDownRefresh(async () => {
  await refresh()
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
        <view>
          <text class="text-sm text-[#475467]">附近门店</text>
          <text v-if="!location" class="ml-2 text-xs text-[#98a2b3]">
            {{ locating ? '定位中…' : '未获取定位，按名称排序' }}
          </text>
          <text v-else class="ml-2 text-xs text-[#98a2b3]">已按距离排序</text>
        </view>
        <text class="text-sm text-[#018d71]" @click="refresh">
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
          v-for="shop in sortedShops"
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
            <view class="flex items-center">
              <text class="truncate text-base text-[#101828] font-medium">{{ shop.name }}</text>
              <text v-if="distanceText(shop)" class="ml-2 shrink-0 text-xs text-[#018d71]">
                {{ distanceText(shop) }}
              </text>
            </view>
            <view class="mt-1 truncate text-xs text-[#98a2b3]">
              {{ shop.address || '暂无地址' }}
            </view>
            <view class="mt-1 text-xs text-[#98a2b3]">
              营业时间：{{ describeBusinessHours(shop.businessHours) }}
            </view>
          </view>

          <text class="ml-2 text-sm text-[#c0c6d1]">›</text>
        </view>
      </view>
    </view>
  </view>
</template>
