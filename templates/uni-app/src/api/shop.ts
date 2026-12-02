import { http } from '@/http/http'

/** 会员端可下单门店（审核通过且营业中） */
export interface IShopItem {
  id: string
  name: string
  address: string
  longitude: number
  latitude: number
  avatar: string
  /** 营业时段 JSON，null 表示全天营业 */
  businessHours?: string | null
  status: number
}

/** 可下单参数组合：启用价格 ∩ 启用打印机能力 */
export interface ISellableCombo {
  paperType: string
  colorType: string
  printMode: string
  /** 单价（分/页） */
  price: number
  printerIds: string[]
  printerName: string
}

/** 门店详情：仅审核通过且营业中的门店可查 */
export interface IShopDetail extends IShopItem {
  auditStatus: number
  remark: string
}

/** 门店轮播图 */
export interface IBannerItem {
  id: string
  title: string
  imageUrl: string
  linkType: string
  linkUrl: string
  sort: number
}

/**
 * 门店列表：只返回审核通过且营业中的门店
 * @returns 门店数组
 */
export function getShopList() {
  return http.get<IShopItem[]>('/api/v1/client/print/shops')
}

/**
 * 门店详情：未审核通过或已停业的门店会返回「门店不存在」
 * @param shopId 门店 ID
 */
export function getShopDetail(shopId: string) {
  return http.get<IShopDetail>(`/api/v1/client/print/shops/${shopId}`)
}

/**
 * 门店可售组合：前端据此渲染纸张 / 色彩 / 单双面与单价
 * @param shopId 门店 ID
 */
export function getShopSellable(shopId: string) {
  return http.get<ISellableCombo[]>(`/api/v1/client/print/shops/${shopId}/sellable`)
}

/**
 * 门店轮播图：门店自有 + 全平台，仅启用
 * @param shopId 门店 ID
 */
export function getShopBanners(shopId: string) {
  return http.get<IBannerItem[]>(`/api/v1/client/print/shops/${shopId}/banners`)
}
