import { http } from '@/http/http'

/** 会员钱包：金额单位均为分 */
export interface IWallet {
  id: string
  /** 可用余额（分） */
  balance: number
  totalIncome: number
  totalExpense: number
  /** 0 冻结 / 1 正常 */
  status: number
}

/** 钱包流水 */
export interface IWalletTransaction {
  id: string
  /** 1 收入 / 2 支出 */
  direction: number
  amount: number
  balance: number
  bizType: string
  bizNo: string
  remark: string
  createdAt?: string
}

/** 充值 / 支付调起结果，字段与下单返回一致 */
export interface IPayResult {
  paymentNo: string
  paid: boolean
  channelCode: string
  scene: string
  params?: Record<string, any>
  mwebUrl?: string
  balance?: number
}

/** 充值入参：金额单位分 */
export interface IRechargeForm {
  amount: number
  channelCode: string
  openid?: string
  clientIp?: string
}

/**
 * 我的钱包
 */
export function getWallet() {
  return http.get<IWallet>('/api/v1/client/pay/wallet')
}

/**
 * 钱包流水（分页）
 * @param query 分页参数
 */
export function getWalletTransactions(query: { pageNo?: number, pageSize?: number } = {}) {
  return http.get<{ list: IWalletTransaction[], total: number }>(
    '/api/v1/client/pay/wallet/transactions',
    {
      pageNo: query.pageNo ?? 1,
      pageSize: query.pageSize ?? 20,
    },
  )
}

/**
 * 创建充值单
 * @param form 金额、渠道与 openid
 */
export function recharge(form: IRechargeForm) {
  return http.post<IPayResult>('/api/v1/client/pay/recharge', form)
}

/**
 * 主动查单：支付回调丢失时前端轮询兜底
 * @param paymentNo 支付单号
 */
export function syncPayment(paymentNo: string) {
  return http.post<IPayResult>(`/api/v1/client/pay/payments/${paymentNo}/sync`)
}
