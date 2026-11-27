const express = require('express')
const { query } = require('../db')
const { adminAuth } = require('../middleware/auth')
const { parseAttachments } = require('../utils/menuService')
const { parseId } = require('../utils/validation')

const router = express.Router()

router.use(adminAuth)

router.get('/feedback', async (req, res, next) => {
  try {
    const params = []
    const where = []

    if (req.query.userId !== undefined && req.query.userId !== '') {
      where.push('f.user_id = ?')
      params.push(parseId(req.query.userId, '用户ID'))
    }

    const keyword = String(req.query.keyword || '').trim().slice(0, 100)
    if (keyword) {
      where.push('(f.content LIKE ? OR u.nickname LIKE ?)')
      params.push(`%${keyword}%`, `%${keyword}%`)
    }

    const rows = await query(
      `SELECT f.id, f.user_id, f.content, f.attachments, f.created_at,
              u.nickname, u.avatar
       FROM user_feedback f
       JOIN users u ON u.id = f.user_id
       ${where.length ? `WHERE ${where.join(' AND ')}` : ''}
       ORDER BY f.id DESC`,
      params
    )

    res.json({
      code: 0,
      message: 'ok',
      data: rows.map((row) => ({
        id: row.id,
        userId: row.user_id,
        nickname: row.nickname,
        avatar: row.avatar || '',
        content: row.content,
        attachments: parseAttachments(row.attachments),
        createdAt: row.created_at
      }))
    })
  } catch (error) {
    next(error)
  }
})

module.exports = router
