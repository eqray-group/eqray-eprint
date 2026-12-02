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

/** 支付状态：0 未支付 / 1 支付中 / 2 已支付 / 3 支付失败 / 4 已关闭 / 5 已退款 */
export const PAY_STATUS_TEXT: Record<number, string> = {
  0: '未支付',
  1: '支付中',
  2: '已支付',
  3: '支付失败',
  4: '已关闭',
  5: '已退款',
}

/** 会员订单列表项（对应后端 print_order） */
export interface IOrderItem {
  id: string
  orderNo: string
  printShopId: string
  /** 取件码，待取件时展示 */
  pickupCode: string
  pickupExpireTime?: string | null
  itemCount: number
  totalPages: number
  /** 订单原价（分） */
  totalAmount: number
  discountPercent: number
  discountAmount: number
  /** 实付金额（分） */
  payAmount: number
  payStatus: number
  orderStatus: number
  payType: string
  payExpireTime?: string | null
  /** 下单备注 */
  remark?: string
  createdAt?: string
}

/** 订单明细（一条 = 一个文件 + 一套参数） */
export interface IOrderLine {
  id: string
  fileName: string
  filePageCount: number
  paperType: string
  colorType: string
  printMode: string
  orientation: string
  pageRange: string
  pageCount: number
  copies: number
  sheetCount: number
  /** 该明细金额（分） */
  amount: number
  /** 明细状态：与订单状态取值不同，仅用于展示进度 */
  status: number
  failReason?: string
}

/** 下单明细入参 */
export interface IOrderItemPayload {
  fileId: string
  paperType: string
  colorType: string
  printMode: string
  orientation: string
  pageRange: string
  copies: number
}

/** 下单入参：金额由服务端计算，前端不传 */
export interface ICreateOrderForm {
  printShopId: string
  /** 支付渠道编码：wechat_mini / wechat_h5 / alipay_wap / balance */
  channelCode: string
  /** 微信支付需要的 openid，小程序登录后由后端返回 */
  openid?: string
  remark?: string
  items: IOrderItemPayload[]
}

/** 下单 / 重新支付的返回：服务端已创建支付单并带上调起参数 */
export interface ICreateOrderResult {
  orderNo: string
  paymentNo: string
  /** 应付金额（分） */
  payAmount: number
  /** 余额支付时直接为 true */
  paid: boolean
  /** JSAPI / 小程序调起参数 */
  params?: Record<string, any>
  /** H5 支付跳转地址 */
  mwebUrl?: string
  /** 余额支付后的余额（分） */
  balance?: number
}

/** 订单列表查询参数 */
export interface IOrderListQuery {
  pageNo?: number
  pageSize?: number
  /** 订单状态筛选，不传表示全部 */
  orderStatus?: number
  orderNo?: string
}

/**
 * 我的订单（按创建时间倒序）
 * @param query 分页与筛选参数
 */
export function getOrderList(query: IOrderListQuery = {}) {
  const params: Record<string, any> = {
    pageNo: query.pageNo ?? 1,
    pageSize: query.pageSize ?? 20,
  }
  if (query.orderStatus !== undefined && query.orderStatus >= 0) {
    params.orderStatus = query.orderStatus
  }
  if (query.orderNo) {
    params.orderNo = query.orderNo
  }

  return http.get<{ list: IOrderItem[], total: number }>('/api/v1/client/print/orders', params)
}

/**
 * 订单详情（含明细）
 * @param orderNo 订单号
 */
export function getOrderDetail(orderNo: string) {
  return http.get<{ order: IOrderItem, items: IOrderLine[] }>(
    `/api/v1/client/print/orders/${orderNo}`,
  )
}

/**
 * 提交订单：服务端计价并创建支付单，返回调起参数
 * @param form 门店、渠道与明细
 */
export function createOrder(form: ICreateOrderForm) {
  return http.post<ICreateOrderResult>('/api/v1/client/print/orders', form)
}

/**
 * 未支付订单重新发起支付
 * @param orderNo 订单号
 * @param form 渠道编码与 openid
 */
export function payOrder(orderNo: string, form: { channelCode: string, openid?: string }) {
  return http.post<ICreateOrderResult>(`/api/v1/client/print/orders/${orderNo}/pay`, form)
}

/**
 * 取消订单：未支付直接关单，已支付且未开始打印的发起全额退款
 * @param orderNo 订单号
 * @param reason 取消原因，选填
 */
export function cancelOrder(orderNo: string, reason?: string) {
  return http.post<IOrderItem>(`/api/v1/client/print/orders/${orderNo}/cancel`, {
    reason: reason ?? '',
  })
}

/**
 * 订单状态文案
 * @param status 订单状态值
 */
export function orderStatusText(status: number): string {
  return ORDER_STATUS_TEXT[status] ?? '未知'
}
