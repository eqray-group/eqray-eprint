import type { IUserInfoRes } from '@/api/types/login'
import { defineStore } from 'pinia'
import { ref } from 'vue'
import { getUserInfo } from '@/api/login'

// 初始状态：未登录时展示默认头像与空昵称
const userInfoState: IUserInfoRes = {
  id: '',
  nickname: '',
  avatar: '/static/images/default-avatar.png',
  mobile: '',
}

export const useUserStore = defineStore(
  'user',
  () => {
    const userInfo = ref<IUserInfoRes>({ ...userInfoState })

    /**
     * 保存会员信息：ID 统一转字符串，头像为空时回落默认图
     * @param val 后端返回的会员信息
     */
    const setUserInfo = (val: IUserInfoRes) => {
      userInfo.value = {
        ...val,
        id: val.id ? String(val.id) : '',
        avatar: val.avatar || userInfoState.avatar,
      }
    }

    /**
     * 只更新头像
     * @param avatar 头像地址
     */
    const setUserAvatar = (avatar: string) => {
      userInfo.value.avatar = avatar
    }

    /** 清空会员信息（退出登录时调用） */
    const clearUserInfo = () => {
      userInfo.value = { ...userInfoState }
      uni.removeStorageSync('user')
    }

    /**
     * 拉取当前会员信息（/api/v1/member/auth/me）
     * @returns 会员信息
     */
    const fetchUserInfo = async () => {
      const res = await getUserInfo()
      setUserInfo(res)
      return res
    }

    return {
      userInfo,
      clearUserInfo,
      fetchUserInfo,
      setUserInfo,
      setUserAvatar,
    }
  },
  {
    persist: true,
  },
)
