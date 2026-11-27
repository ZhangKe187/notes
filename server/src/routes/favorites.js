// 小程序收藏接口：收藏、取消收藏、我的收藏列表。
const express = require('express')
const { query, queryOne, execute } = require('../db')
const { clientAuth } = require('../middleware/auth')
const { HttpError } = require('../middleware/error')
const { mapRecipeSummary } = require('../utils/serializers')
const { attachCategories } = require('../utils/recipeService')
const { parseId } = require('../utils/validation')

const router = express.Router()

// GET /api/client/favorites
router.get('/favorites', clientAuth, async (req, res, next) => {
  try {
    const rows = await query(
      `SELECT r.*, f.created_at AS favorited_at
       FROM user_favorites f
       JOIN recipes r ON r.id = f.recipe_id
       WHERE f.user_id = ?
       ORDER BY f.created_at DESC, r.id DESC`,
      [req.user.uid]
    )

    const withCategories = await attachCategories(rows)

    res.json({
      code: 0,
      message: 'ok',
      data: withCategories.map((recipe) => ({
        ...mapRecipeSummary(recipe),
        favoritedAt: recipe.favorited_at
      }))
    })
  } catch (error) {
    next(error)
  }
})

// POST /api/client/favorites/:recipeId
router.post('/favorites/:recipeId', clientAuth, async (req, res, next) => {
  try {
    const recipeId = parseId(req.params.recipeId, '菜谱ID')

    const recipe = await queryOne('SELECT id FROM recipes WHERE id = ? LIMIT 1', [recipeId])
    if (!recipe) {
      throw new HttpError(404, '菜谱不存在')
    }

    const result = await execute(
      'INSERT IGNORE INTO user_favorites (user_id, recipe_id) VALUES (?, ?)',
      [req.user.uid, recipeId]
    )

    res.json({
      code: 0,
      message: result.affectedRows > 0 ? '收藏成功' : '已经收藏过了',
      data: {
        recipeId,
        favorited: true,
        alreadyFavorited: result.affectedRows === 0
      }
    })
  } catch (error) {
    next(error)
  }
})

// DELETE /api/client/favorites/:recipeId
router.delete('/favorites/:recipeId', clientAuth, async (req, res, next) => {
  try {
    const recipeId = parseId(req.params.recipeId, '菜谱ID')

    await execute(
      'DELETE FROM user_favorites WHERE user_id = ? AND recipe_id = ?',
      [req.user.uid, recipeId]
    )

    res.json({
      code: 0,
      message: '已取消收藏',
      data: {
        recipeId,
        favorited: false
      }
    })
  } catch (error) {
    next(error)
  }
})

module.exports = router
