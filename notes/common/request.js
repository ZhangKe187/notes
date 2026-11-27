// 网络请求统一封装：
// 1. 自动拼接后端地址
// 2. 自动携带登录令牌和游客标识
// 3. 统一处理 { code, message, data } 返回格式
// 4. 401 时自动清除过期登录状态
import { baseURL } from './config'
import { getToken, getVisitorId, clearAuth } from './auth'

// 统一的错误提示
function showError(message, silent) {
  if (silent) return
  uni.showToast({
    title: message || '请求失败',
    icon: 'none',
    duration: 2200
  })
}

export default function request(url, method = 'GET', data = {}, options = {}) {
  return new Promise((resolve, reject) => {
    const token = getToken()

    const header = {
      'Content-Type': 'application/json',
      'X-Visitor-Id': getVisitorId()
    }

    if (token) {
      header.Authorization = `Bearer ${token}`
    }

    uni.request({
      url: baseURL + url,
      method: method.toUpperCase(),
      data,
      header,
      success(response) {
        const payload = response.data || {}
        const statusCode = response.statusCode

        // 后端成功时统一返回 code: 0
        if (statusCode >= 200 && statusCode < 300 && payload.code === 0) {
          resolve(payload.data)
          return
        }

        if (statusCode === 401) {
          clearAuth()
        }

        const message = payload.message || `请求失败（${statusCode}）`
        showError(message, options.silent)

        const error = new Error(message)
        error.statusCode = statusCode
        reject(error)
      },
      fail(error) {
        const message = '网络异常，请检查后端服务是否已启动'
        showError(message, options.silent)

        const err = new Error(message)
        err.raw = error
        reject(err)
      }
    })
  })
}

// 文件上传（头像等），返回后端 data
export function uploadFile(url, filePath, name = 'file') {
  return new Promise((resolve, reject) => {
    const token = getToken()

    uni.uploadFile({
      url: baseURL + url,
      filePath,
      name,
      header: {
        Authorization: token ? `Bearer ${token}` : '',
        'X-Visitor-Id': getVisitorId()
      },
      success(response) {
        let payload

        try {
          payload = JSON.parse(response.data || '{}')
        } catch (error) {
          payload = {}
        }

        if (response.statusCode === 401) {
          clearAuth()
        }

        if (response.statusCode >= 200 && response.statusCode < 300 && payload.code === 0) {
          resolve(payload.data)
          return
        }

        const message = payload.message || '上传失败'
        uni.showToast({ title: message, icon: 'none' })
        reject(new Error(message))
      },
      fail() {
        const message = '上传失败，请检查网络'
        uni.showToast({ title: message, icon: 'none' })
        reject(new Error(message))
      }
    })
  })
}
