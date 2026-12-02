<script lang="ts" setup>
import type { IMemberCard } from '@/api/member'
import type { IOrderItemPayload } from '@/api/order'
import type { IBannerItem, ISellableCombo } from '@/api/shop'
import type { PayChannel } from '@/service/payment'
import type { IWallet } from '@/api/pay'
import { createOrder } from '@/api/order'
import { getWallet } from '@/api/pay'
import { getMyCard } from '@/api/member'
import { getShopBanners, getShopSellable } from '@/api/shop'
import { uploadPrintFile } from '@/api/file'
import {
  availableOnlineChannels,
  defaultOnlineChannel,
  ensureWechatBinding,
  invokePayment,
  PAY_CHANNEL,
} from '@/service/payment'
import { useUserStore } from '@/store/user'

definePage({
  style: {
    navigationBarTitleText: '发起打印',
  },
})

/** 一个待打印文件 + 它的打印参数 */
interface UploadRow {
  key: string
  name: string
  path: string
  fileId: string
  pageCount: number
  convertStatus: number
  convertError: string
  uploading: boolean
  paperType: string
  colorType: string
  printMode: string
  orientation: string
  pageRange: string
  copies: number
}

const userStore = useUserStore()

const shopId = ref('')
const shopName = ref('')
const banners = ref<IBannerItem[]>([])
const combos = ref<ISellableCombo[]>([])
const rows = ref<UploadRow[]>([])
const loading = ref(false)
const submitting = ref(false)
const wallet = ref<IWallet | null>(null)
const card = ref<IMemberCard | null>(null)
const channel = ref<PayChannel>(defaultOnlineChannel())
const channels = availableOnlineChannels()
const remark = ref('')

const ORIENTATIONS = [
  { value: 'portrait', label: '纵向' },
  { value: 'landscape', label: '横向' },
]

const paperOptions = computed(() => uniqueBy(combos.value.map(item => item.paperType)))

// 当前纸张下可选的色彩，避免出现「有价格但打印机不支持」的组合
function colorOptions(paperType: string) {
  return uniqueBy(combos.value.filter(item => item.paperType === paperType).map(item => item.colorType))
}

function modeOptions(paperType: string, colorType: string) {
  return uniqueBy(
    combos.value
      .filter(item => item.paperType === paperType && item.colorType === colorType)
      .map(item => item.printMode),
  )
}

/**
 * 按组合取单价，取不到说明该组合不可售
 * @param row 文件行
 */
function comboOf(row: UploadRow): ISellableCombo | undefined {
  return combos.value.find(
    item =>
      item.paperType === row.paperType
      && item.colorType === row.colorType
      && item.printMode === row.printMode,
  )
}

/**
 * 去重并保持顺序
 * @param list 原始值
 */
function uniqueBy(list: string[]): string[] {
  return Array.from(new Set(list))
}

/** 组合文案 */
function labelOf(type: 'paper' | 'color' | 'mode', value: string): string {
  if (type === 'paper') {
    return value.toUpperCase()
  }
  if (type === 'color') {
    return value === 'color' ? '彩色' : '黑白'
  }
  return value === 'double' ? '双面' : '单面'
}

/** 单个文件的预估金额（分） */
function rowAmount(row: UploadRow): number {
  const combo = comboOf(row)
  if (!combo || !row.pageCount || row.convertStatus !== 0) {
    return 0
  }
  return combo.price * row.pageCount * row.copies
}

/** 全部文件预估合计（分） */
const totalAmount = computed(() => rows.value.reduce((sum, row) => sum + rowAmount(row), 0))

/** 会员折扣百分比：无卡或卡不可用时按 100（原价） */
const discountPercent = computed(() => {
  const current = card.value
  if (!current || !current.enabled || current.discountPercent <= 0) {
    return 100
  }

  return current.discountPercent
})

/** 折扣文案：95 → 9.5 折，原价时为空 */
const discountText = computed(() => {
  const percent = discountPercent.value
  return percent >= 100 ? '' : `${(percent / 10).toFixed(1).replace(/\.0$/, '')} 折`
})

/** 折后预估金额（分）：仅做展示，实际以后端结算为准 */
const discountedAmount = computed(() =>
  Math.round((totalAmount.value * discountPercent.value) / 100),
)

/** 分转元 */
function fen(value: number): string {
  return (value / 100).toFixed(2)
}

/** 切换纸张后，把色彩 / 单双面调整到仍可售的组合 */
function onPaperChange(row: UploadRow) {
  const colors = colorOptions(row.paperType)
  if (!colors.includes(row.colorType)) {
    row.colorType = colors[0] ?? ''
  }
  const modes = modeOptions(row.paperType, row.colorType)
  if (!modes.includes(row.printMode)) {
    row.printMode = modes[0] ?? ''
  }
}

/** 切换色彩后，把单双面调整到仍可售的组合 */
function onColorChange(row: UploadRow) {
  const modes = modeOptions(row.paperType, row.colorType)
  if (!modes.includes(row.printMode)) {
    row.printMode = modes[0] ?? ''
  }
}

/** 选文件：小程序从聊天记录选，H5 走系统文件选择框 */
function chooseFiles() {
  // #ifdef MP-WEIXIN
  uni.chooseMessageFile({
    count: 9,
    type: 'file',
    extension: ['pdf', 'docx', 'jpg', 'jpeg', 'png'],
    success: (res) => {
      res.tempFiles.forEach(file => addFile(file.path, file.name))
    },
  })
  // #endif

  // #ifdef H5
  uni.chooseFile({
    count: 9,
    type: 'all',
    extension: ['.pdf', '.docx', '.jpg', '.jpeg', '.png'],
    success: (res) => {
      // H5 下 tempFiles 可能是单个对象，统一成数组处理；path/name 在两端字段一致
      const files = Array.isArray(res.tempFiles) ? res.tempFiles : [res.tempFiles]
      files.forEach((file) => {
        const item = file as any
        addFile(item.path, item.name ?? '未命名文件')
      })
    },
  })
  // #endif
}

/** 新建一行并上传；上传成功后按返回的页数与转换状态回填 */
function addFile(path: string, name: string) {
  const row: UploadRow = {
    key: `${Date.now()}-${Math.random()}`,
    name,
    path,
    fileId: '',
    pageCount: 0,
    convertStatus: 0,
    convertError: '',
    uploading: true,
    paperType: paperOptions.value[0] ?? '',
    colorType: '',
    printMode: '',
    orientation: 'portrait',
    pageRange: '',
    copies: 1,
  }
  row.colorType = colorOptions(row.paperType)[0] ?? ''
  row.printMode = modeOptions(row.paperType, row.colorType)[0] ?? ''
  rows.value.push(row)

  uploadPrintFile(path)
    .then((file) => {
      row.fileId = file.id
      row.pageCount = file.pageCount
      row.convertStatus = file.convertStatus
      row.convertError = file.convertError
    })
    .catch((error: Error) => {
      row.convertError = error.message || '上传失败'
      row.convertStatus = 2
    })
    .finally(() => {
      row.uploading = false
    })
}

/** 删除文件行 */
function removeRow(index: number) {
  rows.value.splice(index, 1)
}

/** 页面加载：拿门店可售组合与钱包余额 */
async function init() {
  if (!shopId.value) {
    return
  }

  loading.value = true
  try {
    combos.value = await getShopSellable(shopId.value)
  }
  catch {
    combos.value = []
  }
  finally {
    loading.value = false
  }

  // 轮播只做展示，失败不影响下单
  try {
    banners.value = await getShopBanners(shopId.value)
  }
  catch {
    banners.value = []
  }

  try {
    wallet.value = await getWallet()
  }
  catch {
    wallet.value = null
  }

  try {
    card.value = await getMyCard()
  }
  catch {
    card.value = null
  }
}

/** 校验：至少一个文件，每个文件都要上传成功且转换完成 */
function validate(): string {
  if (rows.value.length === 0) {
    return '请先选择要打印的文件'
  }
  for (const row of rows.value) {
    if (row.uploading) {
      return `${row.name} 还在上传`
    }
    if (!row.fileId) {
      return `${row.name} 上传失败`
    }
    if (row.convertStatus !== 0) {
      return `${row.name} 转换中或转换失败`
    }
    if (!comboOf(row)) {
      return `${row.name} 选中的参数组合不可售`
    }
  }
  return ''
}

/** 提交订单并调起支付 */
async function submit() {
  if (submitting.value) {
    return
  }

  const error = validate()
  if (error) {
    uni.showToast({ title: error, icon: 'none' })
    return
  }

  const items: IOrderItemPayload[] = rows.value.map(row => ({
    fileId: row.fileId,
    paperType: row.paperType,
    colorType: row.colorType,
    printMode: row.printMode,
    orientation: row.orientation,
    pageRange: row.pageRange,
    copies: row.copies,
  }))

  submitting.value = true
  try {
    // 小程序先静默绑定微信，后端创建支付单时才拿得到 openid
    await ensureWechatBinding()

    const result = await createOrder({
      printShopId: shopId.value,
      channelCode: channel.value,
      openid: (userStore.userInfo as any).openid || undefined,
      remark: remark.value,
      items,
    })

    const status = await invokePayment(result)
    if (status === 'paid') {
      uni.showToast({ title: '支付成功', icon: 'success' })
    }
    // redirect 已跳出，回来后由订单详情页查询结果
    uni.redirectTo({ url: `/pages/order/detail?orderNo=${result.orderNo}` })
  }
  catch (err) {
    const message = err instanceof Error ? err.message : '下单失败'
    uni.showToast({ title: message, icon: 'none' })
  }
  finally {
    submitting.value = false
  }
}

onLoad((options) => {
  shopId.value = options?.shopId ?? ''
  shopName.value = options?.shopName ? decodeURIComponent(options.shopName) : ''
  if (shopName.value) {
    uni.setNavigationBarTitle({ title: shopName.value })
  }
  init()
})
</script>

<template>
  <view class="min-h-screen bg-[#f5f7fa] pb-32">
    <view class="bg-[#018d71] px-4 pb-6 pt-4">
      <view class="text-lg text-white font-bold">
        {{ shopName || '选择文件打印' }}
      </view>
      <view class="mt-1 text-xs text-white/80">
        支持 PDF / DOCX / JPG / PNG，单文件不超过 20MB
      </view>
    </view>

    <view class="px-4">
      <swiper
        v-if="banners.length"
        class="h-32 overflow-hidden rounded-xl -mt-3"
        indicator-dots
        autoplay
        circular
      >
        <swiper-item v-for="banner in banners" :key="banner.id">
          <image :src="banner.imageUrl" class="h-32 w-full" mode="aspectFill" />
        </swiper-item>
      </swiper>

      <view class="rounded-xl bg-white p-4" :class="banners.length ? 'mt-3' : '-mt-3'">
        <view class="flex items-center justify-between">
          <text class="text-sm text-[#101828] font-medium">待打印文件</text>
          <text class="text-sm text-[#018d71]" @click="chooseFiles">+ 选择文件</text>
        </view>

        <view v-if="rows.length === 0" class="py-8 text-center text-sm text-[#98a2b3]">
          还没有文件，先点右上角选择
        </view>

        <view v-for="(row, index) in rows" :key="row.key" class="mt-4 rounded-lg bg-[#f9fafb] p-3">
          <view class="flex items-start justify-between">
            <view class="flex-1 overflow-hidden">
              <view class="truncate text-sm text-[#101828]">
                {{ row.name }}
              </view>
              <view class="mt-1 text-xs text-[#98a2b3]">
                <text v-if="row.uploading">上传中…</text>
                <text v-else-if="row.convertStatus !== 0" class="text-[#d92d20]">
                  {{ row.convertError || '文件转换失败，请重新上传' }}
                </text>
                <text v-else>{{ row.pageCount }} 页</text>
              </view>
            </view>
            <text class="ml-2 text-xs text-[#d92d20]" @click="removeRow(index)">删除</text>
          </view>

          <view v-if="row.fileId && row.convertStatus === 0" class="mt-3">
            <view class="flex items-center">
              <text class="w-16 text-xs text-[#475467]">纸张</text>
              <view class="flex flex-wrap gap-2">
                <text
                  v-for="paper in paperOptions"
                  :key="paper"
                  class="rounded-full px-3 py-1 text-xs"
                  :class="
                    row.paperType === paper
                      ? 'bg-[#018d71] text-white'
                      : 'bg-white text-[#475467] border border-[#e4e7ec]'
                  "
                  @click="
                    row.paperType = paper;
                    onPaperChange(row)
                  "
                >
                  {{ labelOf('paper', paper) }}
                </text>
              </view>
            </view>

            <view class="mt-2 flex items-center">
              <text class="w-16 text-xs text-[#475467]">色彩</text>
              <view class="flex flex-wrap gap-2">
                <text
                  v-for="color in colorOptions(row.paperType)"
                  :key="color"
                  class="rounded-full px-3 py-1 text-xs"
                  :class="
                    row.colorType === color
                      ? 'bg-[#018d71] text-white'
                      : 'bg-white text-[#475467] border border-[#e4e7ec]'
                  "
                  @click="
                    row.colorType = color;
                    onColorChange(row)
                  "
                >
                  {{ labelOf('color', color) }}
                </text>
              </view>
            </view>

            <view class="mt-2 flex items-center">
              <text class="w-16 text-xs text-[#475467]">单双面</text>
              <view class="flex flex-wrap gap-2">
                <text
                  v-for="mode in modeOptions(row.paperType, row.colorType)"
                  :key="mode"
                  class="rounded-full px-3 py-1 text-xs"
                  :class="
                    row.printMode === mode
                      ? 'bg-[#018d71] text-white'
                      : 'bg-white text-[#475467] border border-[#e4e7ec]'
                  "
                  @click="row.printMode = mode"
                >
                  {{ labelOf('mode', mode) }}
                </text>
              </view>
            </view>

            <view class="mt-2 flex items-center">
              <text class="w-16 text-xs text-[#475467]">方向</text>
              <view class="flex flex-wrap gap-2">
                <text
                  v-for="item in ORIENTATIONS"
                  :key="item.value"
                  class="rounded-full px-3 py-1 text-xs"
                  :class="
                    row.orientation === item.value
                      ? 'bg-[#018d71] text-white'
                      : 'bg-white text-[#475467] border border-[#e4e7ec]'
                  "
                  @click="row.orientation = item.value"
                >
                  {{ item.label }}
                </text>
              </view>
            </view>

            <view class="mt-2 flex items-center">
              <text class="w-16 text-xs text-[#475467]">页码范围</text>
              <input
                v-model="row.pageRange"
                class="h-8 flex-1 rounded-lg bg-white px-2 text-xs"
                placeholder="留空打印全部，如 1-3,5"
                placeholder-class="text-[#c0c6d1]"
              >
            </view>

            <view class="mt-2 flex items-center justify-between">
              <text class="w-16 text-xs text-[#475467]">份数</text>
              <view class="flex flex-1 items-center">
                <text
                  class="h-7 w-7 flex items-center justify-center rounded-full bg-white text-sm text-[#475467]"
                  @click="row.copies = Math.max(1, row.copies - 1)"
                >
                  -
                </text>
                <text class="mx-3 text-sm text-[#101828]">{{ row.copies }}</text>
                <text
                  class="h-7 w-7 flex items-center justify-center rounded-full bg-white text-sm text-[#475467]"
                  @click="row.copies = Math.min(99, row.copies + 1)"
                >
                  +
                </text>
                <text class="ml-auto text-sm text-[#101828]">¥{{ fen(rowAmount(row)) }}</text>
              </view>
            </view>
          </view>
        </view>
      </view>

      <view class="mt-3 rounded-xl bg-white p-4">
        <view class="text-sm text-[#101828] font-medium">
          备注
        </view>
        <input
          v-model="remark"
          class="mt-2 h-9 w-full rounded-lg bg-[#f9fafb] px-3 text-sm"
          placeholder="选填，例如到店后联系手机号"
          placeholder-class="text-[#c0c6d1]"
        >
      </view>

      <view class="mt-3 rounded-xl bg-white p-4">
        <view class="text-sm text-[#101828] font-medium">
          支付方式
        </view>

        <view
          v-if="wallet"
          class="mt-3 flex items-center justify-between rounded-lg bg-[#f9fafb] px-3 py-3"
          @click="channel = PAY_CHANNEL.BALANCE"
        >
          <view>
            <view class="text-sm text-[#101828]">
              余额支付
            </view>
            <view class="mt-1 text-xs text-[#98a2b3]">
              可用 ¥{{ fen(wallet.balance) }}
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
      </view>
    </view>

    <view class="fixed bottom-0 left-0 right-0 flex items-center bg-white px-4 py-3 shadow">
      <view class="flex-1">
        <view class="text-xs text-[#98a2b3]">
          预估合计
        </view>
        <view class="flex items-baseline">
          <view class="text-lg text-[#101828] font-bold">
            ¥{{ fen(discountedAmount) }}
          </view>
          <view v-if="discountText" class="ml-2 text-xs text-[#98a2b3] line-through">
            ¥{{ fen(totalAmount) }}
          </view>
        </view>
        <view v-if="discountText" class="text-xs text-[#018d71]">
          会员 {{ discountText }}，实际以后端结算为准
        </view>
      </view>
      <view
        class="h-11 w-36 flex items-center justify-center rounded-full bg-[#018d71] text-white"
        :class="rows.length === 0 || submitting ? 'opacity-50' : ''"
        @click="submit"
      >
        {{ submitting ? '提交中…' : '提交并支付' }}
      </view>
    </view>
  </view>
</template>
