// 登录令牌工具：负责生成和校验 JWT。
// JWT 可以理解为一张“电子通行证”，前端每次请求带上它，后端就知道是谁。
const jwt = require('jsonwebtoken')
const config = require('../config')

// 生成令牌
// payload 中至少包含 uid（用户/管理员 ID）和 type（admin 或 client）
function signToken(payload) {
  return jwt.sign(payload, config.jwt.secret, {
    expiresIn: config.jwt.expiresIn
  })
}

// 校验令牌，失败会抛出异常，由上层捕获并返回 401
function verifyToken(token) {
  return jwt.verify(token, config.jwt.secret)
}

module.exports = {
  signToken,
  verifyToken
}
