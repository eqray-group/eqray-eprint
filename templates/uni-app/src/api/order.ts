import { http } from '@/http/http'

/** 订单状态：0 待支付 / 1 待打印 / 2 打印中 / 3 待取件 / 4 已完成 / 5 已取消 / 6 退款中 / 7 已退款 / 8 超期关闭 */
export const ORDER_STATUS_TEXT: Record<number, string> = {
  0: '待支付',
  1: '待打印',
  2: '打印中',
  3: '待取件',
  4: '已完成',
  5: '已取消',
  6: '退款中',
  7: '已退款',
  8: '已超期',
}

/** 会员订单列表项 */
export interface IOrderItem {
  id: string
  orderNo: string
  printShopId: string
  /** 取件码，待取件时展示 */
  pickupCode: string
  itemCount: number
  /** 实付金额（分） */
  payAmount: number
  orderStatus: number
  payStatus: number
  createdAt?: string
}

/** 订单列表查询参数 */
export interface IOrderListQuery {
  pageNo?: number
  pageSize?: number
}

/**
 * 我的订单（按创建时间倒序）
 * @param query 分页参数
 */
export function getOrderList(query: IOrderListQuery = {}) {
  return http.get<{ list: IOrderItem[], total: number }>('/api/v1/print/orders', {
    pageNo: query.pageNo ?? 1,
    pageSize: query.pageSize ?? 20,
  })
}
