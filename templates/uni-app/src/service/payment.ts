import type { ICreateOrderResult } from '@/api/order'
import type { IPayResult } from '@/api/pay'
import { bindSocial } from '@/api/member'

/** 支付渠道编码，与后端 pay_channel_config.code 一致 */
export const PAY_CHANNEL = {
  /** 微信小程序 */
  WECHAT_MINI: 'wechat_mini',
  /** 微信 H5（手机浏览器） */
  WECHAT_H5: 'wechat_h5',
  /** 支付宝手机网站 */
  ALIPAY_WAP: 'alipay_wap',
  /** 余额支付 */
  BALANCE: 'balance',
} as const

export type PayChannel = typeof PAY_CHANNEL[keyof typeof PAY_CHANNEL]

/** 收银台里可选的在线渠道 */
export interface PayChannelOption {
  code: PayChannel
  label: string
  desc: string
}

/** 是否微信小程序：条件编译，H5 与 App 恒为 false */
export function isWechatMini(): boolean {
  let mini = false

  // #ifdef MP-WEIXIN
  mini = true
  // #endif

  return mini
}

/** 是否微信内置浏览器，用于优先推荐微信支付 */
export function isWechatBrowser(): boolean {
  let wechat = false

  // #ifdef H5
  wechat = /MicroMessenger/i.test(navigator.userAgent)
  // #endif

  return wechat
}

/**
 * 当前环境可用的在线支付渠道
 * 小程序只有微信支付；H5 同时给微信 H5 与支付宝手机网站
 */
export function availableOnlineChannels(): PayChannelOption[] {
  if (isWechatMini()) {
    return [{ code: PAY_CHANNEL.WECHAT_MINI, label: '微信支付', desc: '小程序内直接调起' }]
  }

  const channels: PayChannelOption[] = [
    { code: PAY_CHANNEL.WECHAT_H5, label: '微信支付', desc: '跳转微信完成支付' },
  ]

  // 微信内置浏览器打开支付宝会被拦截，其它浏览器才提供
  if (!isWechatBrowser()) {
    channels.push({ code: PAY_CHANNEL.ALIPAY_WAP, label: '支付宝', desc: '跳转支付宝完成支付' })
  }

  return channels
}

/** 默认渠道：小程序微信支付，H5 优先当前浏览器对应的渠道 */
export function defaultOnlineChannel(): PayChannel {
  if (isWechatMini()) {
    return PAY_CHANNEL.WECHAT_MINI
  }

  return isWechatBrowser() ? PAY_CHANNEL.WECHAT_H5 : PAY_CHANNEL.ALIPAY_WAP
}

/** 支付调起结果：paid 完成 / redirect 已跳转外部收银台 / pending 状态未知需查单 */
export type PayInvokeResult = 'paid' | 'redirect' | 'pending'

/**
 * 小程序支付前确保已绑定微信：后端据此取 openid 创建支付单。
 * 已绑定会返回业务错误（重复绑定），这里一律忽略，不阻断支付流程。
 */
export async function ensureWechatBinding(): Promise<void> {
  // #ifdef MP-WEIXIN
  try {
    const login = await uni.login({ provider: 'weixin' })
    if (login.code) {
      await bindSocial(login.code)
    }
  }
  catch {
    // 未配置微信 AppID 或已绑定过：忽略，后端会用历史绑定的 openid
  }
  // #endif
}

/**
 * 根据服务端返回的支付参数调起支付
 * @param result 下单或充值返回的支付信息
 * @returns 支付结果，redirect 表示已跳出当前页，回来后需查单
 */
export async function invokePayment(result: ICreateOrderResult | IPayResult): Promise<PayInvokeResult> {
  // 余额支付在服务端已扣款完成
  if (result.paid) {
    return 'paid'
  }

  // H5 支付：跳转外部收银台，回跳后由页面重新查询订单
  if (result.mwebUrl) {
    // #ifdef H5
    window.location.href = result.mwebUrl
    return 'redirect'
    // #endif

    // #ifndef H5
    return 'pending'
    // #endif
  }

  const params = result.params
  if (!params) {
    return 'pending'
  }

  // #ifdef MP-WEIXIN
  await new Promise<void>((resolve, reject) => {
    // uni 的类型定义要求 orderInfo（App 端用），小程序端不需要，这里放宽类型
    const options = {
      provider: 'wxpay',
      timeStamp: String(params.timeStamp ?? ''),
      nonceStr: String(params.nonceStr ?? ''),
      package: String(params.package ?? ''),
      signType: (params.signType ?? 'RSA') as 'MD5' | 'HMAC-SHA256' | 'RSA',
      paySign: String(params.paySign ?? ''),
      success: () => resolve(),
      fail: (err: any) => reject(new Error(err?.errMsg || '支付未完成')),
    } as unknown as UniApp.RequestPaymentOptions

    uni.requestPayment(options)
  })
  return 'paid'
  // #endif

  // #ifndef MP-WEIXIN
  return 'pending'
  // #endif
}
