import { getTabbarRedirectPath, tabbarStore } from '@/tabbar/store'
import { useTokenStore } from '@/store/token'
import { isPublicPath, LOGIN_PAGE } from './config'

export const permission = {
  install(router) {
    router.beforeEach((to, from, next) => {
      const path = to.path

      // 未登录时只允许访问白名单页面（首页、门店详情、我的），其余打回登录页并记住来源
      if (!isPublicPath(path) && !useTokenStore().hasLogin) {
        next({ path: LOGIN_PAGE, query: { redirect: to.fullPath } })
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
