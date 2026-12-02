/**
 * 不需要登录即可访问的页面（白名单，路径带前导斜杠）
 * 其余页面未登录时会统一跳到登录页；新增公开页时补到这里。
 */
export const EXCLUDE_LOGIN_PATH_LIST: string[] = [
  '/pages/login/index',
]

/** 登录页路径：未登录与令牌失效时都跳这里 */
export const LOGIN_PAGE = '/pages/login/index'

/**
 * 判断路径是否允许未登录访问
 * @param path 页面路径，带前导斜杠
 */
export function isPublicPath(path: string): boolean {
  return EXCLUDE_LOGIN_PATH_LIST.includes(path)
}
