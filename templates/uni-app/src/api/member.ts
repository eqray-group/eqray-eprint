import { http } from '@/http/http'

/** 社交账号类型，与后端 member_social_user.type 一致 */
export const SOCIAL_TYPE = {
  WECHAT_MINI: 'wechat_mini',
  WECHAT_MP: 'wechat_mp',
} as const

/**
 * 绑定当前会员的第三方账号：小程序传 uni.login 拿到的 code
 * 已绑定同一类型时后端返回业务错误，调用方按需忽略
 * @param code 微信登录 code
 * @param type 社交类型
 */
export function bindSocial(code: string, type: string = SOCIAL_TYPE.WECHAT_MINI) {
  return http.post<void>('/api/v1/client/member/auth/social/bind', { code, type })
}

/** 我的会员卡：折扣随卡走，与会员等级无关 */
export interface IMemberCard {
  id: string
  cardNo: string
  cardName: string
  cardLevel: string
  /** 折扣百分比：95 表示按 95% 收费（即 9.5 折） */
  discountPercent: number
  status: number
  /** 后端按有效期算出的可用标记 */
  enabled: boolean
  startTime?: string | null
  endTime?: string | null
}

/**
 * 我的会员卡：未发卡时后端返回业务错误，前端按无卡处理
 */
export function getMyCard() {
  return http.get<IMemberCard>('/api/v1/client/member/card')
}

/** 已绑定的第三方账号 */
export interface ISocialBinding {
  id: string
  socialType: string
  nickname: string
  avatar: string
  createdAt?: string
}

/**
 * 当前会员已绑定的第三方账号列表
 */
export function getSocialBindings() {
  return http.get<ISocialBinding[]>('/api/v1/client/member/auth/social/bindings')
}

/**
 * 解绑第三方账号
 * @param id 绑定记录 ID
 */
export function unbindSocial(id: string) {
  return http.delete<void>(`/api/v1/client/member/auth/social/bindings/${id}`)
}
