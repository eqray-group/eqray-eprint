/**
 * 不需要登录即可访问的页面（白名单，路径带前导斜杠）
 * 其余页面未登录时会统一跳到登录页；新增公开页时补到这里。
 *
 * 当前工程只有首页，登录页与业务页尚未接入，白名单先只放行首页。
 */
export const EXCLUDE_LOGIN_PATH_LIST: string[] = [
  '/pages/index/index',
]

/** 登录页路径：后续接入登录页后改这里即可，拦截逻辑不用动 */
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
