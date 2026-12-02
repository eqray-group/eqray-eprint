import type { ISmsLoginForm } from '@/api/login'
import type { IAuthLoginRes, IDoubleTokenRes } from '@/api/types/login'
import { defineStore } from 'pinia'
import { computed, ref } from 'vue'
import { logout as _logout, refreshToken as _refreshToken, smsLogin as _smsLogin } from '@/api/login'
import { isDoubleTokenRes, isSingleTokenRes } from '@/api/types/login'
import { isDoubleTokenMode } from '@/utils'
import { useUserStore } from './user'

// 初始化状态：双 token 模式字段与后端 TokenPair 一致（expiresIn 为访问令牌有效期）
const tokenInfoState = isDoubleTokenMode
  ? {
      accessToken: '',
      refreshToken: '',
      expiresIn: 0,
      refreshExpiresIn: 0,
    }
  : {
      token: '',
      expiresIn: 0,
    }

export const useTokenStore = defineStore(
  'token',
  () => {
    const tokenInfo = ref<IAuthLoginRes>({ ...tokenInfoState })

    // 响应式时间戳：让过期判断能跟着刷新，而不是缓存在 computed 里
    const nowTime = ref(Date.now())

    /**
     * 刷新内部时间戳，确保 isTokenExpired / isRefreshTokenExpired 重新计算
     * @returns 最新的 tokenStore 实例
     */
    const updateNowTime = () => {
      nowTime.value = Date.now()
      return useTokenStore()
    }

    /**
     * 保存令牌并记录本地过期时间
     * @param val 登录或续期返回的令牌对
     */
    const setTokenInfo = (val: IAuthLoginRes) => {
      updateNowTime()
      tokenInfo.value = val

      const now = Date.now()
      if (isSingleTokenRes(val)) {
        uni.setStorageSync('accessTokenExpireTime', now + val.expiresIn * 1000)
      }
      else if (isDoubleTokenRes(val)) {
        uni.setStorageSync('accessTokenExpireTime', now + val.expiresIn * 1000)
        uni.setStorageSync('refreshTokenExpireTime', now + val.refreshExpiresIn * 1000)
      }
    }

    /** 访问令牌是否已过期 */
    const isTokenExpired = computed(() => {
      if (!tokenInfo.value) {
        return true
      }

      const expireTime = uni.getStorageSync('accessTokenExpireTime')
      if (!expireTime) {
        return true
      }

      return nowTime.value >= expireTime
    })

    /** 刷新令牌是否已过期（单 token 模式恒为 true） */
    const isRefreshTokenExpired = computed(() => {
      if (!isDoubleTokenMode) {
        return true
      }

      const refreshExpireTime = uni.getStorageSync('refreshTokenExpireTime')
      if (!refreshExpireTime) {
        return true
      }

      return nowTime.value >= refreshExpireTime
    })

    /**
     * 登录成功后的统一处理：先存令牌，再拉一次会员信息
     * @param info 登录返回的令牌对
     */
    async function _postLogin(info: IAuthLoginRes) {
      setTokenInfo(info)

      // 会员资料拉取失败不影响登录流程，页面可稍后重试
      try {
        const userStore = useUserStore()
        await userStore.fetchUserInfo()
      }
      catch (error) {
        console.warn('拉取会员信息失败:', error)
      }
    }

    /**
     * 手机号验证码登录
     * @param loginForm 手机号与验证码
     * @returns 登录返回的令牌对
     */
    const login = async (loginForm: ISmsLoginForm) => {
      try {
        const res = await _smsLogin(loginForm)
        await _postLogin(res)
        uni.showToast({
          title: '登录成功',
          icon: 'success',
        })
        return res
      }
      catch (error) {
        console.error('登录失败:', error)
        throw error
      }
      finally {
        updateNowTime()
      }
    }

    /**
     * 退出登录：注销服务端令牌并清空本地登录态
     */
    const logout = async () => {
      try {
        await _logout()
      }
      catch (error) {
        console.error('退出登录失败:', error)
      }
      finally {
        updateNowTime()
        uni.removeStorageSync('accessTokenExpireTime')
        uni.removeStorageSync('refreshTokenExpireTime')
        uni.removeStorageSync('token')
        tokenInfo.value = { ...tokenInfoState }

        const userStore = useUserStore()
        userStore.clearUserInfo()
      }
    }

    /**
     * 用刷新令牌续期，成功后覆盖本地令牌
     * @returns 新的令牌对
     */
    const refreshToken = async () => {
      if (!isDoubleTokenMode) {
        throw new Error('单 token 模式不支持刷新')
      }
      if (!isDoubleTokenRes(tokenInfo.value) || !tokenInfo.value.refreshToken) {
        throw new Error('无效的 refreshToken')
      }

      try {
        const res = await _refreshToken(tokenInfo.value.refreshToken)
        setTokenInfo(res)
        return res
      }
      finally {
        updateNowTime()
      }
    }

    /** 当前可用的访问令牌，过期返回空串 */
    const getValidToken = computed(() => {
      if (isTokenExpired.value) {
        return ''
      }

      if (!isDoubleTokenMode) {
        return isSingleTokenRes(tokenInfo.value) ? tokenInfo.value.token : ''
      }

      return isDoubleTokenRes(tokenInfo.value) ? tokenInfo.value.accessToken : ''
    })

    /** 是否有登录信息（不判断是否过期） */
    const hasLoginInfo = computed(() => {
      if (!tokenInfo.value) {
        return false
      }

      if (isDoubleTokenMode) {
        return isDoubleTokenRes(tokenInfo.value) && !!tokenInfo.value.accessToken
      }

      return isSingleTokenRes(tokenInfo.value) && !!tokenInfo.value.token
    })

    /** 已登录且令牌未过期 */
    const hasValidLogin = computed(() => hasLoginInfo.value && !isTokenExpired.value)

    /**
     * 取一个可用令牌，过期时先尝试续期
     * @returns 可用的访问令牌或空串
     */
    const tryGetValidToken = async (): Promise<string> => {
      updateNowTime()
      if (!getValidToken.value && isDoubleTokenMode && !isRefreshTokenExpired.value) {
        try {
          await refreshToken()
          return getValidToken.value
        }
        catch (error) {
          console.error('尝试刷新 token 失败:', error)
          return ''
        }
      }
      return getValidToken.value
    }

    return {
      // 核心方法
      login,
      logout,

      // 登录态判断
      hasLogin: hasValidLogin,

      // 内部使用
      refreshToken,
      tryGetValidToken,
      validToken: getValidToken,

      // 调试或特殊场景
      tokenInfo,
      setTokenInfo,
      updateNowTime,
    }
  },
  {
    persist: true,
  },
)

// 供 http 层判断双 token 模式时复用
export type { IDoubleTokenRes }
