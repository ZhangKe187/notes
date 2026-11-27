// 微信小程序接口封装：用 code 换 openid，用手机号授权 code 换手机号。
// 官方文档：
// https://developers.weixin.qq.com/miniprogram/dev/OpenApiDoc/user-login/code2Session.html
// https://developers.weixin.qq.com/miniprogram/dev/OpenApiDoc/user-info/phone-number/getPhoneNumber.html
const config = require('../config')

// access_token 有效期约 2 小时，这里缓存起来，避免每次请求都重新获取
let tokenCache = {
  value: '',
  expiresAt: 0
}

function assertWechatConfigured() {
  if (!config.wechat.appId || !config.wechat.appSecret) {
    const error = new Error('未配置微信 AppID 或 AppSecret')
    error.status = 400
    throw error
  }
}

// 用 wx.login 得到的 code 换取 openid 和 session_key
async function code2Session(code) {
  assertWechatConfigured()

  const url =
    'https://api.weixin.qq.com/sns/jscode2session' +
    `?appid=${encodeURIComponent(config.wechat.appId)}` +
    `&secret=${encodeURIComponent(config.wechat.appSecret)}` +
    `&js_code=${encodeURIComponent(code)}` +
    '&grant_type=authorization_code'

  const response = await fetch(url)
  const data = await response.json()

  if (data.errcode) {
    const error = new Error(`微信登录失败：${data.errmsg || '未知错误'}（${data.errcode}）`)
    error.status = 400
    throw error
  }

  return data
}

// 获取接口调用凭证 access_token
async function getAccessToken() {
  assertWechatConfigured()

  // 提前 5 分钟过期，避免临界点失效
  if (tokenCache.value && Date.now() < tokenCache.expiresAt) {
    return tokenCache.value
  }

  const url =
    'https://api.weixin.qq.com/cgi-bin/token' +
    '?grant_type=client_credential' +
    `&appid=${encodeURIComponent(config.wechat.appId)}` +
    `&secret=${encodeURIComponent(config.wechat.appSecret)}`

  const response = await fetch(url)
  const data = await response.json()

  if (data.errcode) {
    const error = new Error(`获取微信 access_token 失败：${data.errmsg || '未知错误'}（${data.errcode}）`)
    error.status = 500
    throw error
  }

  tokenCache = {
    value: data.access_token,
    expiresAt: Date.now() + Math.max(60, data.expires_in - 300) * 1000
  }
  return tokenCache.value
}

// 用 getPhoneNumber 按钮返回的 code 获取手机号
async function getPhoneNumber(phoneCode) {
  const accessToken = await getAccessToken()

  const response = await fetch(
    `https://api.weixin.qq.com/wxa/business/getuserphonenumber?access_token=${encodeURIComponent(accessToken)}`,
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ code: phoneCode })
    }
  )
  const data = await response.json()

  if (data.errcode !== 0) {
    const error = new Error(`获取手机号失败：${data.errmsg || '未知错误'}（${data.errcode}）`)
    error.status = 400
    throw error
  }

  const phoneInfo = data.phone_info || {}
  return phoneInfo.purePhoneNumber || phoneInfo.phoneNumber || null
}

module.exports = {
  code2Session,
  getPhoneNumber
}
