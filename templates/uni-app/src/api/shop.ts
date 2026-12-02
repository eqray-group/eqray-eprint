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

/**
 * 门店列表：只返回审核通过且营业中的门店
 * @returns 门店数组
 */
export function getShopList() {
  return http.get<IShopItem[]>('/api/v1/print/shops')
}
