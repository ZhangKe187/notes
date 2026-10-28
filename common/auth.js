// 登录状态与游客标识管理
// 使用 uni.setStorageSync 存到本地，小程序、H5、App 都可以用。
const TOKEN_KEY = 'xz_token'
const USER_KEY = 'xz_user'
const VISITOR_KEY = 'xz_visitor_id'

// 获取登录令牌
export function getToken() {
  return uni.getStorageSync(TOKEN_KEY) || ''
}

// 获取当前用户
export function getUser() {
  return uni.getStorageSync(USER_KEY) || null
}

// 是否已登录
export function isLoggedIn() {
  return Boolean(getToken())
}

// 保存登录结果
export function setLoginData(token, user) {
  uni.setStorageSync(TOKEN_KEY, token || '')
  uni.setStorageSync(USER_KEY, user || null)
}

// 只更新用户资料
export function setUser(user) {
  uni.setStorageSync(USER_KEY, user || null)
}

// 清除登录状态（退出登录、令牌过期时使用）
export function clearAuth() {
  uni.removeStorageSync(TOKEN_KEY)
  uni.removeStorageSync(USER_KEY)
}

// 游客标识：未登录时也用它统计菜谱访问
// 第一次调用时生成，之后一直复用，保证同一台设备统计为同一个游客。
export function getVisitorId() {
  let visitorId = uni.getStorageSync(VISITOR_KEY)

  if (!visitorId) {
    const random = Math.random().toString(36).slice(2, 10)
    visitorId = `visitor_${Date.now()}_${random}`
    uni.setStorageSync(VISITOR_KEY, visitorId)
  }

  return visitorId
}
