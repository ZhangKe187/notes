// 小程序埋点接口：前端可以在进入页面或产生关键行为时主动上报。
// 菜谱详情接口已经会自动记录 recipe_view，这里主要给待办页面等场景使用。
const express = require('express')
const { queryOne } = require('../db')
const { optionalClientAuth } = require('../middleware/auth')
const { HttpError } = require('../middleware/error')
const { trackEventSafe } = require('../utils/analytics')
const { parseId } = require('../utils/validation')

const router = express.Router()

const ALLOWED_EVENTS = new Set(['todo_use', 'recipe_view', 'note_use', 'menu_use'])

// POST /api/client/track
// 请求体：{ event, recipeId?, visitorId? }
router.post('/track', optionalClientAuth, async (req, res, next) => {
  try {
    const body = req.body || {}
    const eventType = String(body.event || '').trim()

    if (!ALLOWED_EVENTS.has(eventType)) {
      throw new HttpError(400, '不支持的埋点事件')
    }

    let recipeId = null
    if (body.recipeId !== undefined && body.recipeId !== null && body.recipeId !== '') {
      recipeId = parseId(body.recipeId, '菜谱ID')
      const recipe = await queryOne('SELECT id FROM recipes WHERE id = ? LIMIT 1', [recipeId])
      if (!recipe) {
        throw new HttpError(404, '菜谱不存在')
      }
    }

    if (eventType === 'recipe_view' && !recipeId) {
      throw new HttpError(400, '查看菜谱埋点必须提供 recipeId')
    }

    const visitorId = String(
      body.visitorId || req.headers['x-visitor-id'] || ''
    ).trim()

    await trackEventSafe({
      userId: req.user ? req.user.uid : null,
      visitorId,
      eventType,
      recipeId
    })

    res.json({
      code: 0,
      message: 'ok',
      data: { tracked: true }
    })
  } catch (error) {
    next(error)
  }
})

module.exports = router
