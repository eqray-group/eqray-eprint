import type { IAuthLoginRes, IUserInfoRes } from './types/login'
import { http } from '@/http/http'

/** 短信场景：登录（后端白名单目前只有 login） */
const SMS_SCENE_LOGIN = 'login'

/** 发送验证码入参 */
export interface ISmsCodeForm {
  mobile: string
  scene?: string
}

/** 手机号 + 验证码登录入参 */
export interface ISmsLoginForm {
  mobile: string
  code: string
}

/**
 * 发送登录短信验证码：后端限制同号 60 秒一次、每天 10 次
 * @param form 手机号与场景
 */
export function sendSmsCode(form: ISmsCodeForm) {
  return http.post<void>('/api/v1/client/member/auth/sms-code', {
    mobile: form.mobile,
    scene: form.scene || SMS_SCENE_LOGIN,
  })
}

/**
 * 手机号验证码登录：手机号未注册时后端自动创建会员
 * @param form 手机号与验证码
 */
export function smsLogin(form: ISmsLoginForm) {
  return http.post<IAuthLoginRes>('/api/v1/client/member/auth/sms-login', {
    mobile: form.mobile,
    code: form.code,
  })
}

/**
 * 用刷新令牌换一对新令牌
 * @param refreshToken 刷新令牌
 */
export function refreshToken(refreshToken: string) {
  return http.post<IAuthLoginRes>('/api/v1/client/member/auth/refresh', { refreshToken })
}

/** 当前会员信息（含余额、会员卡等扩展字段） */
export function getUserInfo() {
  return http.get<IUserInfoRes>('/api/v1/client/member/auth/me')
}

/** 退出登录：注销服务端令牌 */
export function logout() {
  return http.post<void>('/api/v1/client/member/auth/logout')
}
