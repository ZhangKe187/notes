// 登录鉴权中间件：检查请求头里的 Authorization: Bearer <token>
const { verifyToken } = require('../utils/jwt')

// 从请求头中取出令牌
function readToken(req) {
  const header = req.headers.authorization || ''
  if (header.startsWith('Bearer ')) {
    return header.slice(7).trim()
  }
  return ''
}

// 后台管理员鉴权
function adminAuth(req, res, next) {
  const token = readToken(req)
  if (!token) {
    return res.status(401).json({ code: 401, message: '请先登录后台' })
  }

  try {
    const payload = verifyToken(token)
    if (payload.type !== 'admin') {
      return res.status(401).json({ code: 401, message: '登录状态无效' })
    }
    req.admin = payload
    next()
  } catch (error) {
    return res.status(401).json({ code: 401, message: '登录已过期，请重新登录' })
  }
}

// 小程序用户鉴权
function clientAuth(req, res, next) {
  const token = readToken(req)
  if (!token) {
    return res.status(401).json({ code: 401, message: '请先登录' })
  }

  try {
    const payload = verifyToken(token)
    if (payload.type !== 'client') {
      return res.status(401).json({ code: 401, message: '登录状态无效' })
    }
    req.user = payload
    next()
  } catch (error) {
    return res.status(401).json({ code: 401, message: '登录已过期，请重新登录' })
  }
}

// 可选鉴权：有令牌就解析用户，没有令牌也允许继续访问。
// 用于菜谱列表、菜谱详情这类游客也能看的接口。
function optionalClientAuth(req, res, next) {
  const token = readToken(req)
  if (!token) return next()

  try {
    const payload = verifyToken(token)
    if (payload.type === 'client') {
      req.user = payload
    }
  } catch (error) {
    // 令牌过期时按游客处理，不打断浏览
  }
  next()
}

module.exports = {
  adminAuth,
  clientAuth,
  optionalClientAuth,
  readToken
}
