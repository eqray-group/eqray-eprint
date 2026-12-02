/**
 * 不需要登录即可访问的页面（白名单，路径带前导斜杠）
 * 其余页面未登录时会统一跳到登录页；新增公开页时补到这里。
 *
 * 小程序审核不允许「一进来就强制登录」，因此门店浏览相关页面必须放行：
 * 首页（门店列表）、门店详情（含价格表）、我的（游客态展示登录入口）。
 */
export const EXCLUDE_LOGIN_PATH_LIST: string[] = [
  '/pages/login/index',
  '/pages/index/index',
  '/pages/shop/detail',
  '/pages/me/me',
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

/**
 * 拼接登录页地址，带上登录后要回到的页面
 * @param redirect 目标页完整路径（可带 query）
 */
export function loginPageUrl(redirect?: string): string {
  if (!redirect) {
    return LOGIN_PAGE
  }

  return `${LOGIN_PAGE}?redirect=${encodeURIComponent(redirect)}`
}
