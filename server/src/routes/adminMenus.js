const express = require('express')
const { query } = require('../db')
const { adminAuth } = require('../middleware/auth')
const { HttpError } = require('../middleware/error')
const { getMenuDetail, mapMenuSummary } = require('../utils/menuService')
const { parseId } = require('../utils/validation')

const router = express.Router()

router.use(adminAuth)

router.get('/menus', async (req, res, next) => {
  try {
    const params = []
    const where = []

    if (req.query.userId !== undefined && req.query.userId !== '') {
      where.push('m.user_id = ?')
      params.push(parseId(req.query.userId, '用户ID'))
    }

    const keyword = String(req.query.keyword || '').trim().slice(0, 100)
    if (keyword) {
      where.push('(m.title LIKE ? OR u.nickname LIKE ?)')
      params.push(`%${keyword}%`, `%${keyword}%`)
    }

    const rows = await query(
      `SELECT
         m.*,
         u.nickname,
         u.avatar,
         (SELECT COUNT(*) FROM menu_items mi WHERE mi.menu_id = m.id) AS item_count,
         (SELECT GROUP_CONCAT(mi.recipe_name ORDER BY mi.sort ASC SEPARATOR '、')
          FROM menu_items mi WHERE mi.menu_id = m.id) AS preview
       FROM menus m
       JOIN users u ON u.id = m.user_id
       ${where.length ? `WHERE ${where.join(' AND ')}` : ''}
       ORDER BY m.id DESC`,
      params
    )

    res.json({
      code: 0,
      message: 'ok',
      data: rows.map(mapMenuSummary)
    })
  } catch (error) {
    next(error)
  }
})

router.get('/menus/:id', async (req, res, next) => {
  try {
    const id = parseId(req.params.id, '菜单ID')
    const detail = await getMenuDetail(id)
    if (!detail) {
      throw new HttpError(404, '菜单不存在')
    }

    res.json({ code: 0, message: 'ok', data: detail })
  } catch (error) {
    next(error)
  }
})

module.exports = router
