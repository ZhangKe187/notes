const crypto = require('crypto')
const express = require('express')
const { query, queryOne, execute, rawQuery } = require('../db')
const { clientAuth } = require('../middleware/auth')
const { HttpError } = require('../middleware/error')
const { withTransaction } = require('../utils/transaction')
const {
  getMenuDetail,
  getSharedMenuDetail,
  mapMenuSummary
} = require('../utils/menuService')
const { optionalText, parseId } = require('../utils/validation')
const { trackEventSafe } = require('../utils/analytics')

const router = express.Router()

function normalizeRecipeIds(input) {
  if (!Array.isArray(input)) return []
  return [
    ...new Set(
      input
        .map((item) => Number(item))
        .filter((item) => Number.isInteger(item) && item > 0)
    )
  ].slice(0, 30)
}

function makeShareToken() {
  return crypto.randomBytes(16).toString('hex')
}

function formatDate(date) {
  const pad = (value) => String(value).padStart(2, '0')
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`
}

async function getOwnedMenu(id, userId) {
  const menu = await queryOne(
    'SELECT * FROM menus WHERE id = ? AND user_id = ? LIMIT 1',
    [id, userId]
  )
  if (!menu) {
    throw new HttpError(404, '菜单不存在')
  }
  return menu
}

async function getFreeShareUsed(userId) {
  const rows = await query(
    `SELECT COUNT(*) AS total
     FROM menu_share_records
     WHERE user_id = ? AND share_date = CURDATE() AND type = 'free'`,
    [userId]
  )
  return Number((rows[0] && rows[0].total) || 0) > 0
}

router.post('/menus', clientAuth, async (req, res, next) => {
  try {
    const body = req.body || {}
    const recipeIds = normalizeRecipeIds(body.items)

    if (recipeIds.length === 0) {
      throw new HttpError(400, '请至少选择一道菜')
    }

    const placeholders = recipeIds.map(() => '?').join(', ')
    const recipes = await rawQuery(
      `SELECT id, name, image FROM recipes WHERE id IN (${placeholders})`,
      recipeIds
    )
    if (recipes.length !== recipeIds.length) {
      throw new HttpError(400, '包含不存在的菜谱')
    }

    const recipeMap = new Map(recipes.map((item) => [Number(item.id), item]))
    const title =
      optionalText(body.title, 100) || `今日点菜 ${formatDate(new Date())}`

    const menuId = await withTransaction(async (connection) => {
      const [result] = await connection.execute(
        'INSERT INTO menus (user_id, title, share_token) VALUES (?, ?, ?)',
        [req.user.uid, title, makeShareToken()]
      )

      const id = result.insertId
      for (let index = 0; index < recipeIds.length; index++) {
        const recipe = recipeMap.get(recipeIds[index])
        await connection.execute(
          `INSERT INTO menu_items (menu_id, recipe_id, recipe_name, recipe_image, sort)
           VALUES (?, ?, ?, ?, ?)`,
          [id, recipe.id, recipe.name, recipe.image || '', index]
        )
      }
      return id
    })

    const detail = await getMenuDetail(menuId, req.user.uid)
    res.status(201).json({
      code: 0,
      message: '菜单已生成',
      data: detail
    })

    // 点菜也算一次菜单使用
    await trackEventSafe({ userId: req.user.uid, eventType: 'menu_use' })
  } catch (error) {
    next(error)
  }
})

router.get('/menus', clientAuth, async (req, res, next) => {
  try {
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
       WHERE m.user_id = ?
       ORDER BY m.id DESC`,
      [req.user.uid]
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

router.get('/menus/shared/:token', clientAuth, async (req, res, next) => {
  try {
    const token = String(req.params.token || '').trim()
    if (!/^[a-f0-9]{32}$/i.test(token)) {
      throw new HttpError(400, '分享链接无效')
    }

    const detail = await getSharedMenuDetail(token)
    if (!detail) {
      throw new HttpError(404, '菜单不存在或已删除')
    }

    res.json({ code: 0, message: 'ok', data: detail })
  } catch (error) {
    next(error)
  }
})

router.get('/menus/:id/share-status', clientAuth, async (req, res, next) => {
  try {
    const id = parseId(req.params.id, '菜单ID')
    await getOwnedMenu(id, req.user.uid)
    const freeUsed = await getFreeShareUsed(req.user.uid)

    res.json({
      code: 0,
      message: 'ok',
      data: {
        freeAvailable: !freeUsed,
        needAd: freeUsed
      }
    })
  } catch (error) {
    next(error)
  }
})

router.post('/menus/:id/share/record', clientAuth, async (req, res, next) => {
  try {
    const id = parseId(req.params.id, '菜单ID')
    await getOwnedMenu(id, req.user.uid)

    const type = req.body && req.body.type === 'ad' ? 'ad' : 'free'
    if (type === 'free' && (await getFreeShareUsed(req.user.uid))) {
      throw new HttpError(403, '今日免费分享次数已用完，请观看激励视频后分享')
    }

    await execute(
      `INSERT INTO menu_share_records (user_id, menu_id, share_date, type)
       VALUES (?, ?, CURDATE(), ?)`,
      [req.user.uid, id, type]
    )

    res.json({
      code: 0,
      message: '分享已记录',
      data: {
        type
      }
    })
  } catch (error) {
    next(error)
  }
})

router.get('/menus/:id', clientAuth, async (req, res, next) => {
  try {
    const id = parseId(req.params.id, '菜单ID')
    const detail = await getMenuDetail(id, req.user.uid)
    if (!detail) {
      throw new HttpError(404, '菜单不存在')
    }

    res.json({ code: 0, message: 'ok', data: detail })
  } catch (error) {
    next(error)
  }
})

router.delete('/menus/:id', clientAuth, async (req, res, next) => {
  try {
    const id = parseId(req.params.id, '菜单ID')
    await getOwnedMenu(id, req.user.uid)
    await execute('DELETE FROM menus WHERE id = ? AND user_id = ?', [id, req.user.uid])

    // 删除菜单也算一次菜单使用
    await trackEventSafe({ userId: req.user.uid, eventType: 'menu_use' })

    res.json({
      code: 0,
      message: '菜单已删除',
      data: { id }
    })
  } catch (error) {
    next(error)
  }
})

module.exports = router
