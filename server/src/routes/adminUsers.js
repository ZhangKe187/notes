// 后台用户列表：展示登录过小程序用户的信息和基本统计。
const express = require('express')
const { query } = require('../db')
const { adminAuth } = require('../middleware/auth')

const router = express.Router()

router.use(adminAuth)

// GET /api/admin/users?keyword=
router.get('/users', async (req, res, next) => {
  try {
    const keyword = String(req.query.keyword || '').trim().slice(0, 50)
    const params = []
    let where = ''

    if (keyword) {
      where = 'WHERE u.nickname LIKE ? OR u.phone LIKE ?'
      params.push(`%${keyword}%`, `%${keyword}%`)
    }

    const rows = await query(
      `SELECT
         u.id,
         u.phone,
         u.nickname,
         u.avatar,
         u.created_at,
         u.last_login_at,
         (SELECT COUNT(*) FROM todos t WHERE t.user_id = u.id) AS todo_count,
         (SELECT COUNT(*) FROM user_favorites f WHERE f.user_id = u.id) AS favorite_count,
         (SELECT COUNT(*) FROM user_feedback fb WHERE fb.user_id = u.id) AS feedback_count,
         (SELECT COUNT(*) FROM menus m WHERE m.user_id = u.id) AS menu_count
       FROM users u
       ${where}
       ORDER BY u.id DESC`,
      params
    )

    res.json({
      code: 0,
      message: 'ok',
      data: rows.map((user) => ({
        id: user.id,
        phone: user.phone || '',
        nickname: user.nickname,
        avatar: user.avatar || '',
        createdAt: user.created_at,
        lastLoginAt: user.last_login_at,
        todoCount: Number(user.todo_count || 0),
        favoriteCount: Number(user.favorite_count || 0),
        feedbackCount: Number(user.feedback_count || 0),
        menuCount: Number(user.menu_count || 0)
      }))
    })
  } catch (error) {
    next(error)
  }
})

module.exports = router
