<script lang="ts" setup>
import type { IShopItem } from '@/api/shop'
import { getShopList } from '@/api/shop'
import { describeBusinessHours, distanceMeters, formatDistance, hasCoordinate } from '@/utils/geo'

definePage({
  type: 'home',
  style: {
    navigationStyle: 'custom',
    navigationBarTitleText: '易乾瑞云印',
    enablePullDownRefresh: true,
  },
})

/** 门店 + 与当前位置的距离（米），拿不到位置时为 null */
interface IShopWithDistance extends IShopItem {
  distance: number | null
}

/** 快捷入口：当前仅做入口占位，功能接入后补跳转 */
const quickEntries = [
  { key: 'guide', label: '打印教程', icon: 'i-carbon-book' },
  { key: 'exam', label: '试卷打印', icon: 'i-carbon-document' },
  { key: 'agent', label: '个人代理', icon: 'i-carbon-user-multiple' },
]

/** 上传方式：微信聊天与本地文件走系统选择器，其余入口待接入 */
const uploadSources = [
  { key: 'wechat', label: '微信聊天', icon: 'i-carbon-logo-wechat', color: 'text-[#07c160]', bg: 'bg-[#e8f9ef]' },
  { key: 'local', label: '本地文件', icon: 'i-carbon-folder', color: 'text-[#f5b921]', bg: 'bg-[#fff7e0]' },
  { key: 'baidu', label: '百度网盘', icon: 'i-carbon-cloud', color: 'text-[#2f7bff]', bg: 'bg-[#e8f1ff]' },
  { key: 'image', label: '图片', icon: 'i-carbon-image', color: 'text-[#ff7a9c]', bg: 'bg-[#ffeef3]' },
  { key: 'archive', label: '压缩包', icon: 'i-carbon-archive', color: 'text-[#ff9f43]', bg: 'bg-[#fff3e6]' },
  { key: 'quark', label: '夸克网盘', icon: 'i-carbon-data-base', color: 'text-[#3d7eff]', bg: 'bg-[#eaf1ff]' },
  { key: 'code', label: '打印口令', icon: 'i-carbon-key', color: 'text-[#ff9f43]', bg: 'bg-[#fff3e6]' },
  { key: 'office', label: 'QQ/WPS/企微/钉钉', icon: 'i-carbon-user-multiple', color: 'text-[#3d7eff]', bg: 'bg-[#eaf1ff]' },
]

const shops = ref<IShopWithDistance[]>([])
const loading = ref(false)
const locating = ref(false)
/** 当前定位，失败时为 null；排序与距离展示都依赖它 */
const location = ref<{ latitude: number, longitude: number } | null>(null)
/** 用户手动选中的门店 ID；为空时取距离最近的一家 */
const selectedShopId = ref('')
/** 门店选择弹层 */
const pickerVisible = ref(false)
/** 上传方式弹层 */
const uploadPickerVisible = ref(false)
/** 自定义导航栏需要自己让出状态栏高度 */
const statusBarHeight = ref(24)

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

/** 当前门店：用户选过就用选中的，否则用距离最近的一家 */
const currentShop = computed<IShopWithDistance | null>(() => {
  const list = sortedShops.value
  if (list.length === 0) {
    return null
  }

  return list.find(shop => shop.id === selectedShopId.value) ?? list[0]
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

/** 打开门店选择 */
function openShopPicker() {
  if (shops.value.length === 0) {
    uni.showToast({ title: '附近暂无营业门店', icon: 'none' })
    return
  }

  pickerVisible.value = true
}

/** 选中门店后关闭弹层 */
function selectShop(shop: IShopWithDistance) {
  selectedShopId.value = shop.id
  pickerVisible.value = false
}

/** 未接入的功能统一给提示，避免点了没反应 */
function todo(label: string) {
  uni.showToast({ title: `${label}功能开发中`, icon: 'none' })
}

/** 开始打印：先选门店，再选上传方式 */
function goPrint() {
  if (!currentShop.value) {
    uni.showToast({ title: '附近暂无营业门店', icon: 'none' })
    return
  }

  uploadPickerVisible.value = true
}

/** 选完文件后的统一处理：下单页接入后改为带文件跳转 */
function afterPicked(names: string[]) {
  uploadPickerVisible.value = false
  uni.showToast({
    title: names.length > 0 ? `已选择 ${names.length} 个文件，下单流程接入中` : '未选择文件',
    icon: 'none',
  })
}

/** 从本地 / 微信聊天选择文档 */
function chooseDocument() {
  // #ifdef MP-WEIXIN
  uni.chooseMessageFile({
    count: 9,
    type: 'file',
    success: res => afterPicked(res.tempFiles.map(file => file.name ?? '未命名文件')),
  })
  // #endif

  // #ifndef MP-WEIXIN
  uni.chooseFile({
    count: 9,
    extension: ['.pdf', '.doc', '.docx', '.jpg', '.jpeg', '.png'],
    success: res => afterPicked(
      (res.tempFiles as { name?: string }[]).map(file => file.name ?? '未命名文件'),
    ),
  })
  // #endif
}

/** 从相册选图片 */
function chooseImages() {
  uni.chooseImage({
    count: 9,
    success: (res) => {
      const paths = res.tempFilePaths
      afterPicked(Array.isArray(paths) ? paths.map((_, index) => `图片${index + 1}`) : [])
    },
  })
}

/** 上传方式点击：可用的两个入口调系统选择器，其余给占位提示 */
function pickSource(source: { key: string, label: string }) {
  if (source.key === 'local' || source.key === 'wechat') {
    chooseDocument()
    return
  }

  if (source.key === 'image') {
    chooseImages()
    return
  }

  todo(source.label)
}

onLoad(() => {
  try {
    statusBarHeight.value = uni.getWindowInfo().statusBarHeight || 24
  }
  catch {
    statusBarHeight.value = 24
  }

  loadShops()
})

onShow(() => {
  // 从其他页返回时定位可能失效，仅在无定位时补一次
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
  <view class="min-h-screen bg-[#f7f5fb]" style="padding-bottom: calc(96px + env(safe-area-inset-bottom))">
    <!-- 顶部品牌区：浅紫渐变 + 深色标题 + 优惠气泡 -->
    <view
      class="relative overflow-hidden from-[#efe7ff] via-[#e7dbff] to-[#d9c8ff] bg-gradient-to-b px-5 pb-24"
      :style="{ paddingTop: `${statusBarHeight + 16}px` }"
    >
      <view class="absolute right-[-36px] top-[-30px] h-40 w-40 rounded-full bg-white/40" />
      <view class="absolute right-10 top-24 h-20 w-20 rounded-full bg-white/30" />

      <view class="relative">
        <view class="text-2xl text-[#1a1033] font-black">
          易乾瑞<text class="text-[#6b3df5]">云印</text>
        </view>
        <view class="mt-1 text-xs text-[#6b5b95]">
          到店自助打印 · 扫码即取
        </view>

        <view class="mt-5 inline-block rounded-2xl rounded-bl-md bg-white px-4 py-3 shadow-[0_10px_24px_rgba(107,61,245,0.16)]">
          <view class="text-base text-[#1a1033] font-bold">
            新人首单立减
          </view>
          <view class="mt-0.5 text-xs text-[#6b5b95]">
            最高优惠
            <text class="mx-1 text-lg text-[#6b3df5] font-bold">5</text>
            元
          </view>
        </view>

        <view
          class="mt-4 inline-flex items-center rounded-full bg-[#6b3df5] px-4 py-1.5 shadow-[0_6px_16px_rgba(107,61,245,0.32)]"
          @click="todo('邀请有礼')"
        >
          <text class="text-xs text-white font-medium">邀请好友得奖励</text>
          <text class="i-carbon-chevron-right ml-1 text-xs text-white" />
        </view>
      </view>
    </view>

    <!-- 门店卡片：浮在渐变上，点击切换门店 -->
    <view class="relative px-4 -mt-16">
      <view
        class="flex items-center rounded-2xl bg-white px-4 py-4 shadow-[0_10px_26px_rgba(80,45,190,0.12)]"
        @click="openShopPicker"
      >
        <view class="h-10 w-10 flex shrink-0 items-center justify-center rounded-xl bg-[#efe9ff]">
          <text class="i-carbon-location-filled text-lg text-[#6b3df5]" />
        </view>

        <view class="ml-3 flex-1 overflow-hidden">
          <view class="flex items-center">
            <text class="truncate text-base text-[#1a1033] font-bold">
              {{ currentShop ? currentShop.name : '选择门店' }}
            </text>
            <text v-if="currentShop && distanceText(currentShop)" class="ml-2 shrink-0 text-xs text-[#6b3df5]">
              {{ distanceText(currentShop) }}
            </text>
          </view>
          <view class="mt-0.5 truncate text-xs text-[#98a2b3]">
            {{ currentShop ? (currentShop.address || '暂无地址') : (locating ? '定位中…' : '附近暂无营业门店') }}
          </view>
          <view v-if="currentShop" class="mt-0.5 truncate text-xs text-[#98a2b3]">
            营业时间 {{ describeBusinessHours(currentShop.businessHours) }}
          </view>
        </view>

        <view class="ml-2 shrink-0 text-xs text-[#7a6b99]">
          切换门店 ›
        </view>
      </view>
    </view>

    <view class="mt-4 px-4">
      <!-- 主操作：上传文件 -->
      <view
        class="h-14 flex items-center justify-center rounded-2xl from-[#8b5cf6] to-[#6b3df5] bg-gradient-to-r shadow-[0_12px_26px_rgba(107,61,245,0.32)]"
        @click="goPrint"
      >
        <text class="i-carbon-cloud-upload mr-2 text-lg text-white" />
        <text class="text-base text-white font-bold">继续上传文件</text>
      </view>

      <!-- 快捷入口 -->
      <view class="mt-4 flex items-center rounded-2xl bg-white py-4">
        <view
          v-for="(entry, index) in quickEntries"
          :key="entry.key"
          class="flex flex-1 flex-col items-center"
          :class="index > 0 ? 'border-l border-[#f2f0f7]' : ''"
          @click="todo(entry.label)"
        >
          <text class="text-xl text-[#6b3df5]" :class="entry.icon" />
          <text class="mt-1.5 text-xs text-[#475467]">{{ entry.label }}</text>
        </view>
      </view>

      <!-- 营销双卡 -->
      <view class="mt-4 flex gap-3">
        <view
          class="flex-1 overflow-hidden rounded-2xl bg-white p-4"
          @click="todo('好友拼团')"
        >
          <view class="flex items-center">
            <text class="text-sm text-[#1a1033] font-bold">好友拼团</text>
            <text class="ml-1 rounded bg-[#ff4d4f] px-1 text-2xs text-white">HOT</text>
          </view>
          <view class="mt-1 text-xs text-[#98a2b3]">
            最低 75 折
          </view>
          <view class="mt-3 flex items-end justify-between">
            <text class="i-carbon-chevron-right text-sm text-[#c0c6d1]" />
            <text class="i-carbon-group text-4xl text-[#8b5cf6]/50" />
          </view>
        </view>

        <view
          class="flex-1 overflow-hidden rounded-2xl bg-white p-4"
          @click="todo('领打印券')"
        >
          <view class="flex items-center">
            <text class="text-sm text-[#1a1033] font-bold">领打印券</text>
          </view>
          <view class="mt-1 text-xs text-[#98a2b3]">
            邀好友一起领券
          </view>
          <view class="mt-3 flex items-end justify-between">
            <text class="i-carbon-chevron-right text-sm text-[#c0c6d1]" />
            <text class="i-carbon-gift text-4xl text-[#8b5cf6]/50" />
          </view>
        </view>
      </view>

      <!-- 附近门店：完整列表，按距离排序 -->
      <view class="mt-4 rounded-2xl bg-white p-4">
        <view class="flex items-center justify-between">
          <view class="flex items-center">
            <text class="i-carbon-store mr-1.5 text-sm text-[#6b3df5]" />
            <text class="text-sm text-[#1a1033] font-bold">附近门店</text>
          </view>
          <text class="text-xs text-[#6b3df5]" @click="refresh">
            {{ loading ? '刷新中…' : '重新定位' }}
          </text>
        </view>

        <view v-if="loading && shops.length === 0" class="py-6 text-center text-xs text-[#98a2b3]">
          正在加载门店…
        </view>
        <view v-else-if="shops.length === 0" class="py-6 text-center text-xs text-[#98a2b3]">
          暂时没有营业中的门店
        </view>

        <view v-else class="mt-2">
          <view
            v-for="shop in sortedShops"
            :key="shop.id"
            class="mt-2 flex items-center rounded-xl bg-[#faf8ff] px-3 py-3"
            @click="selectShop(shop)"
          >
            <image
              v-if="shop.avatar"
              :src="shop.avatar"
              class="h-10 w-10 shrink-0 rounded-lg"
              mode="aspectFill"
            />
            <view
              v-else
              class="h-10 w-10 flex shrink-0 items-center justify-center rounded-lg bg-[#efe9ff]"
            >
              <text class="text-base text-[#6b3df5] font-bold">{{ firstChar(shop.name) }}</text>
            </view>

            <view class="ml-3 flex-1 overflow-hidden">
              <view class="flex items-center">
                <text class="truncate text-sm text-[#1a1033] font-medium">{{ shop.name }}</text>
                <text v-if="distanceText(shop)" class="ml-2 shrink-0 text-xs text-[#6b3df5]">
                  {{ distanceText(shop) }}
                </text>
                <text
                  v-if="currentShop && currentShop.id === shop.id"
                  class="ml-2 shrink-0 rounded bg-[#efe9ff] px-1 text-2xs text-[#6b3df5]"
                >
                  当前
                </text>
              </view>
              <view class="mt-0.5 truncate text-xs text-[#98a2b3]">
                {{ shop.address || '暂无地址' }}
              </view>
            </view>
          </view>
        </view>
      </view>
    </view>

    <!-- 底部邀请条 -->
    <view
      class="fixed bottom-0 left-0 right-0 z-20 flex items-center from-[#7c4dff] to-[#5a2ee6] bg-gradient-to-r px-4 pt-3"
      style="padding-bottom: calc(12px + env(safe-area-inset-bottom))"
    >
      <text class="i-carbon-gift mr-2 text-lg text-white/90" />
      <view class="flex-1">
        <text class="text-sm text-white font-bold">邀请好友打印</text>
        <text class="ml-1 text-sm text-white/90">得 10 元现金</text>
      </view>
      <view
        class="rounded-full bg-white px-4 py-1.5 text-xs text-[#6b3df5] font-bold"
        @click="todo('邀请好友')"
      >
        去邀请
      </view>
    </view>

    <!-- 客服悬浮球：小程序走原生客服，H5 不渲染 -->
    <!-- #ifdef MP-WEIXIN -->
    <button
      class="fixed right-3 z-20 h-12 w-12 flex items-center justify-center rounded-full bg-white shadow-[0_6px_18px_rgba(80,45,190,0.18)] after:border-none"
      style="bottom: calc(96px + env(safe-area-inset-bottom)); padding: 0; line-height: normal;"
      open-type="contact"
    >
      <text class="i-carbon-headset text-xl text-[#6b3df5]" />
    </button>
    <!-- #endif -->

    <!-- 上传方式弹层 -->
    <view v-if="uploadPickerVisible" class="fixed inset-0 z-40" @click="uploadPickerVisible = false">
      <view class="absolute inset-0 bg-black/40" />
      <view
        class="absolute bottom-0 left-0 right-0 rounded-t-2xl bg-white"
        style="padding-bottom: calc(12px + env(safe-area-inset-bottom))"
        @click.stop
      >
        <view class="relative flex items-center justify-center py-4">
          <text class="text-base text-[#1a1033] font-bold">请选择上传方式</text>
          <text
            class="i-carbon-close absolute right-4 top-4 text-lg text-[#98a2b3]"
            @click="uploadPickerVisible = false"
          />
        </view>

        <view class="grid grid-cols-3 gap-y-6 px-6 pb-6 pt-2">
          <view
            v-for="source in uploadSources"
            :key="source.key"
            class="flex flex-col items-center"
            @click="pickSource(source)"
          >
            <view class="h-14 w-14 flex items-center justify-center rounded-2xl" :class="source.bg">
              <text class="text-2xl" :class="[source.icon, source.color]" />
            </view>
            <text class="mt-2 px-1 text-center text-xs text-[#475467]">{{ source.label }}</text>
          </view>
        </view>

        <view class="px-6 pb-4 text-center text-2xs text-[#b3b3b3]">
          请勿上传色情/迷信/涉宗教/涉政/盗版/出版物/非法文件等
        </view>
      </view>
    </view>

    <!-- 门店选择弹层 -->
    <view v-if="pickerVisible" class="fixed inset-0 z-30" @click="pickerVisible = false">
      <view class="absolute inset-0 bg-black/40" />
      <view
        class="absolute bottom-0 left-0 right-0 max-h-[70vh] overflow-auto rounded-t-3xl bg-white pb-safe"
        @click.stop
      >
        <view class="flex items-center justify-between px-5 pb-2 pt-4">
          <text class="text-base text-[#1a1033] font-bold">选择门店</text>
          <text class="i-carbon-close text-lg text-[#98a2b3]" @click="pickerVisible = false" />
        </view>

        <view class="px-4 pb-4">
          <view
            v-for="shop in sortedShops"
            :key="shop.id"
            class="mt-2 flex items-center rounded-xl px-3 py-3"
            :class="currentShop && currentShop.id === shop.id ? 'bg-[#efe9ff]' : 'bg-[#faf8ff]'"
            @click="selectShop(shop)"
          >
            <text class="i-carbon-location-filled mr-2 text-base text-[#6b3df5]" />
            <view class="flex-1 overflow-hidden">
              <view class="flex items-center">
                <text class="truncate text-sm text-[#1a1033] font-medium">{{ shop.name }}</text>
                <text v-if="distanceText(shop)" class="ml-2 shrink-0 text-xs text-[#6b3df5]">
                  {{ distanceText(shop) }}
                </text>
              </view>
              <view class="mt-0.5 truncate text-xs text-[#98a2b3]">
                {{ shop.address || '暂无地址' }}
              </view>
            </view>
            <text
              v-if="currentShop && currentShop.id === shop.id"
              class="i-carbon-checkmark text-base text-[#6b3df5]"
            />
          </view>
        </view>
      </view>
    </view>
  </view>
</template>
