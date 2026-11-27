// 后台登录相关接口：登录、获取当前管理员信息
const express = require('express')
const bcrypt = require('bcryptjs')
const { queryOne } = require('../db')
const { signToken } = require('../utils/jwt')
const { adminAuth } = require('../middleware/auth')
const { HttpError } = require('../middleware/error')

const router = express.Router()

// POST /api/admin/login
// 请求体：{ username, password }
router.post('/login', async (req, res, next) => {
  try {
    const { username, password } = req.body || {}

    if (!username || !password) {
      throw new HttpError(400, '请输入账号和密码')
    }

    const admin = await queryOne(
      'SELECT id, username, password_hash, created_at FROM admin_users WHERE username = ? LIMIT 1',
      [String(username).trim()]
    )

    // 统一提示“账号或密码错误”，不告诉对方账号是否存在，更安全
    if (!admin) {
      throw new HttpError(401, '账号或密码错误')
    }

    const passwordMatched = await bcrypt.compare(String(password), admin.password_hash)
    if (!passwordMatched) {
      throw new HttpError(401, '账号或密码错误')
    }

    const token = signToken({ uid: admin.id, type: 'admin', username: admin.username })

    res.json({
      code: 0,
      message: '登录成功',
      data: {
        token,
        admin: {
          id: admin.id,
          username: admin.username,
          createdAt: admin.created_at
        }
      }
    })
  } catch (error) {
    next(error)
  }
})

// GET /api/admin/me
// 需要请求头：Authorization: Bearer <token>
router.get('/me', adminAuth, async (req, res, next) => {
  try {
    const admin = await queryOne(
      'SELECT id, username, created_at FROM admin_users WHERE id = ? LIMIT 1',
      [req.admin.uid]
    )

    if (!admin) {
      throw new HttpError(401, '管理员不存在，请重新登录')
    }

    res.json({
      code: 0,
      message: 'ok',
      data: {
        id: admin.id,
        username: admin.username,
        createdAt: admin.created_at
      }
    })
  } catch (error) {
    next(error)
  }
})

module.exports = router
