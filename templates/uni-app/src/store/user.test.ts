import { getUserInfo } from '@/api/login'
import { describe, expect, it, vi } from 'vitest'
import { useUserStore } from './user'

vi.mock('@/api/login', () => ({
  getUserInfo: vi.fn(),
}))

describe('useUserStore', () => {
  it('初始状态：id 为空，nickname 为空，avatar 为默认头像', () => {
    const store = useUserStore()
    expect(store.userInfo.id).toBe('')
    expect(store.userInfo.nickname).toBe('')
    expect(store.userInfo.avatar).toBe('/static/images/default-avatar.png')
  })

  it('setUserInfo：正确更新会员信息', () => {
    const store = useUserStore()
    store.setUserInfo({
      id: '1',
      nickname: 'Test',
      mobile: '13800000000',
      avatar: 'https://example.com/avatar.png',
    })
    expect(store.userInfo.id).toBe('1')
    expect(store.userInfo.nickname).toBe('Test')
    expect(store.userInfo.mobile).toBe('13800000000')
    expect(store.userInfo.avatar).toBe('https://example.com/avatar.png')
  })

  it('setUserInfo：avatar 为空字符串时使用默认头像', () => {
    const store = useUserStore()
    store.setUserInfo({
      id: '2',
      nickname: 'User2',
      avatar: '',
    })
    expect(store.userInfo.avatar).toBe('/static/images/default-avatar.png')
  })

  it('setUserAvatar：正确更新头像', () => {
    const store = useUserStore()
    store.setUserAvatar('https://example.com/new-avatar.png')
    expect(store.userInfo.avatar).toBe('https://example.com/new-avatar.png')
  })

  it('clearUserInfo：重置为初始状态并调用 uni.removeStorageSync', () => {
    const store = useUserStore()
    store.setUserInfo({ id: '1', nickname: 'U', avatar: 'a' })

    store.clearUserInfo()

    expect(store.userInfo.id).toBe('')
    expect(store.userInfo.nickname).toBe('')
    expect(uni.removeStorageSync).toHaveBeenCalledWith('user')
  })

  it('fetchUserInfo：调用 API 并将结果写入 store', async () => {
    const store = useUserStore()
    const mockUser = { id: '42', nickname: 'API User', mobile: '13900000000', avatar: 'https://x.com/a.png' }
    vi.mocked(getUserInfo).mockResolvedValue(mockUser)

    await store.fetchUserInfo()

    expect(store.userInfo.id).toBe('42')
    expect(store.userInfo.nickname).toBe('API User')
    expect(store.userInfo.mobile).toBe('13900000000')
    expect(store.userInfo.avatar).toBe('https://x.com/a.png')
  })
})
