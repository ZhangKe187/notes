// Axios 统一封装：自动携带 token、统一处理错误和登录过期
import axios from 'axios'
import { ElMessage } from 'element-plus'
import { getToken, clearAuth } from '../utils/auth'

const http = axios.create({
  baseURL: '/api',
  timeout: 15000
})

// 请求拦截：每次请求自动带上登录令牌
http.interceptors.request.use((config) => {
  const token = getToken()
  if (token) {
    config.headers.Authorization = `Bearer ${token}`
  }
  return config
})

// 响应拦截：后端统一返回 { code, message, data }，这里直接把 data 交给页面使用
http.interceptors.response.use(
  (response) => {
    const payload = response.data

    if (payload && payload.code !== 0) {
      ElMessage.error(payload.message || '请求失败')
      return Promise.reject(new Error(payload.message || '请求失败'))
    }

    return payload ? payload.data : payload
  },
  (error) => {
    const status = error.response && error.response.status
    const message =
      (error.response && error.response.data && error.response.data.message) ||
      (error.code === 'ECONNABORTED' ? '请求超时，请重试' : '网络异常，请确认后端服务已启动')

    if (status === 401) {
      clearAuth()

      if (window.location.pathname !== '/login') {
        ElMessage.error('登录已过期，请重新登录')
        window.location.href = '/login'
      } else {
        ElMessage.error(message)
      }

      return Promise.reject(new Error(message))
    }

    ElMessage.error(message)
    return Promise.reject(new Error(message))
  }
)

export default http
