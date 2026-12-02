import { getTabbarRedirectPath, tabbarStore } from '@/tabbar/store'
import { useTokenStore } from '@/store/token'
import { isPublicPath, LOGIN_PAGE } from './config'

export const permission = {
  install(router) {
    router.beforeEach((to, from, next) => {
      const path = to.path

      // 未登录时只允许访问白名单页面，其余一律打回登录页
      if (!isPublicPath(path) && !useTokenStore().hasLogin) {
        next(LOGIN_PAGE)
        return
      }

      // H5 直接输入地址栏、浏览器前进后退也要拦住角色不足的 tabbar 页面
      const redirectPath = getTabbarRedirectPath(path)
      if (redirectPath) {
        next(redirectPath)
        return
      }
      tabbarStore.setAutoCurIdx(path)
      next()
    })
  },
}
