// 小程序客户端登录接口。
// 两种模式：
// 1. 真实模式：配置了 WECHAT_SECRET，并且请求里带 wx.login 的 code 时，走微信授权
// 2. 演示模式：没有 code（例如 H5 预览）或明确传 demo=true 时，用 visitorId 生成演示用户
const express = require('express')
const crypto = require('crypto')
const config = require('../config')
const { queryOne, execute } = require('../db')
const { signToken } = require('../utils/jwt')
const { publicUser } = require('../utils/serializers')
const { clientAuth } = require('../middleware/auth')
const { HttpError } = require('../middleware/error')
const wechat = require('../utils/wechat')

const router = express.Router()

// 把 visitorId 转成稳定的虚拟 openid：同一台设备每次登录会得到同一个演示用户
function makeDemoOpenid(visitorId) {
  const hash = crypto.createHash('sha256').update(String(visitorId)).digest('hex')
  return {
    openid: `demo_${hash.slice(0, 24)}`,
    suffix: hash.slice(0, 4)
  }
}

// 根据 openid 找用户，没有就新建
async function findOrCreateUser({ openid, phone, nickname, avatar }) {
  let user = await queryOne('SELECT * FROM users WHERE openid = ? LIMIT 1', [openid])

  if (!user) {
    const result = await execute(
      `INSERT INTO users (openid, phone, nickname, avatar, last_login_at)
       VALUES (?, ?, ?, ?, NOW())`,
      [openid, phone || null, nickname, avatar || '']
    )
    user = await queryOne('SELECT * FROM users WHERE id = ? LIMIT 1', [result.insertId])
  } else {
    // 已有用户：补全手机号、更新最后登录时间，但不覆盖用户自己改过的昵称和头像
    const fields = []
    const params = []

    if (phone && phone !== user.phone) {
      fields.push('phone = ?')
      params.push(phone)
    }

    fields.push('last_login_at = NOW()')
    params.push(user.id)
    await execute(`UPDATE users SET ${fields.join(', ')} WHERE id = ?`, params)

    user = await queryOne('SELECT * FROM users WHERE id = ? LIMIT 1', [user.id])
  }

  return user
}

// POST /api/client/login
// 微信登录请求体：{ code, visitorId? }
// code 来自 uni.login；visitorId 用于后端未配置微信密钥时回退演示登录。
// phoneCode 为可选兼容参数，当前登录流程不采集手机号。
// 演示模式请求体：{ visitorId, demo: true }
router.post('/login', async (req, res, next) => {
  try {
    const { code, phoneCode, visitorId, demo } = req.body || {}

    const wechatConfigured = Boolean(config.wechat.appId && config.wechat.appSecret)
    const useRealLogin = wechatConfigured && Boolean(code) && !demo

    // 生产环境关闭演示登录后，只允许微信 code 登录
    if (!useRealLogin && !config.demoLoginEnabled) {
      throw new HttpError(403, '演示登录已关闭，请在微信小程序内使用微信登录')
    }

    let user

    if (useRealLogin) {
      // 1. wx.login 的 code 换 openid
      const session = await wechat.code2Session(String(code))
      if (!session.openid) {
        throw new HttpError(400, '微信登录失败：未获取到 openid')
      }

      // 2. 当前小程序登录不采集手机号；保留可选 phoneCode 兼容旧调用
      let phone = null
      if (phoneCode) {
        phone = await wechat.getPhoneNumber(String(phoneCode))
      }

      user = await findOrCreateUser({
        openid: session.openid,
        phone,
        nickname: `微信用户${String(session.openid).slice(-4)}`,
        avatar: ''
      })
    } else {
      // 演示登录：同一个 visitorId 会得到同一个演示账号，便于测试收藏、待办等数据
      if (!visitorId) {
        throw new HttpError(400, '缺少访客标识 visitorId')
      }

      const { openid, suffix } = makeDemoOpenid(visitorId)
      user = await findOrCreateUser({
        openid,
        phone: null,
        nickname: `演示用户${suffix}`,
        avatar: ''
      })
    }

    const token = signToken({ uid: user.id, type: 'client' })

    res.json({
      code: 0,
      message: '登录成功',
      data: {
        token,
        user: publicUser(user),
        mode: useRealLogin ? 'wechat' : 'demo'
      }
    })
  } catch (error) {
    next(error)
  }
})

// GET /api/client/config
// 公开配置，客户端用来判断是否展示“演示登录”入口
router.get('/config', (req, res) => {
  res.json({
    code: 0,
    message: 'ok',
    data: {
      demoLoginEnabled: Boolean(config.demoLoginEnabled),
      wechatLoginEnabled: Boolean(config.wechat.appId && config.wechat.appSecret)
    }
  })
})

// GET /api/client/me
router.get('/me', clientAuth, async (req, res, next) => {
  try {
    const user = await queryOne('SELECT * FROM users WHERE id = ? LIMIT 1', [req.user.uid])
    if (!user) {
      throw new HttpError(401, '用户不存在，请重新登录')
    }

    res.json({ code: 0, message: 'ok', data: publicUser(user) })
  } catch (error) {
    next(error)
  }
})

module.exports = router
