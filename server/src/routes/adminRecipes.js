// 后台菜谱管理：列表、详情、新增、编辑、删除。
// 菜谱和分类是多对多关系，保存时会同步维护关联表和食材表。
const express = require('express')
const { query, queryOne, rawQuery } = require('../db')
const { adminAuth } = require('../middleware/auth')
const { HttpError } = require('../middleware/error')
const { withTransaction } = require('../utils/transaction')
const {
  attachCategories,
  getDefaultCategoryId,
  getIngredients,
  getRecipeDetail,
  mapRecipeRows
} = require('../utils/recipeService')
const {
  parseId,
  parseNonNegativeInt,
  requiredText,
  optionalText
} = require('../utils/validation')

const router = express.Router()

router.use(adminAuth)

// 把前端传来的分类 ID 数组去重、转成数字
function normalizeCategoryIds(input) {
  if (!Array.isArray(input)) return []
  return [
    ...new Set(
      input
        .map((item) => Number(item))
        .filter((item) => Number.isInteger(item) && item > 0)
    )
  ]
}

// 把前端传来的食材数组做统一整理
// 支持两种写法：['盐', '油'] 或 [{ name: '盐', amount: '适量' }]
function normalizeIngredients(input) {
  if (!Array.isArray(input)) return []

  return input
    .map((item, index) => {
      if (typeof item === 'string') {
        return { name: item.trim().slice(0, 100), amount: '', sort: index }
      }
      return {
        name: String((item && item.name) || '').trim().slice(0, 100),
        amount: String((item && item.amount) || '').trim().slice(0, 100),
        sort: index
      }
    })
    .filter((item) => item.name)
    .map((item, index) => ({ ...item, sort: index }))
}

// 检查分类 ID 是否都真实存在
async function assertCategoriesExist(categoryIds) {
  if (categoryIds.length === 0) return
  const placeholders = categoryIds.map(() => '?').join(', ')
  const rows = await rawQuery(
    `SELECT id FROM recipe_categories WHERE id IN (${placeholders})`,
    categoryIds
  )
  if (rows.length !== categoryIds.length) {
    throw new HttpError(400, '包含不存在的菜谱分类')
  }
}

// 如果前端没选分类，就自动归到“默认”分类
async function resolveCategoryIds(input, fallbackIds = []) {
  let categoryIds = Array.isArray(input) ? normalizeCategoryIds(input) : fallbackIds

  if (categoryIds.length === 0) {
    const defaultCategoryId = await getDefaultCategoryId()
    if (defaultCategoryId) categoryIds = [defaultCategoryId]
  }

  await assertCategoriesExist(categoryIds)
  return categoryIds
}

// 获取菜谱当前已关联的分类
async function getRecipeCategoryIds(recipeId) {
  const rows = await query(
    'SELECT category_id FROM recipe_category_relations WHERE recipe_id = ?',
    [recipeId]
  )
  return rows.map((row) => row.category_id)
}

// 在一个事务里保存分类关联和食材清单
async function saveRelationsAndIngredients(connection, recipeId, categoryIds, ingredients) {
  await connection.execute('DELETE FROM recipe_category_relations WHERE recipe_id = ?', [recipeId])
  for (const categoryId of categoryIds) {
    await connection.execute(
      'INSERT IGNORE INTO recipe_category_relations (recipe_id, category_id) VALUES (?, ?)',
      [recipeId, categoryId]
    )
  }

  await connection.execute('DELETE FROM recipe_ingredients WHERE recipe_id = ?', [recipeId])
  for (let index = 0; index < ingredients.length; index++) {
    const ingredient = ingredients[index]
    await connection.execute(
      `INSERT INTO recipe_ingredients (recipe_id, name, amount, sort)
       VALUES (?, ?, ?, ?)`,
      [recipeId, ingredient.name, ingredient.amount, index]
    )
  }
}

// GET /api/admin/recipes?categoryId=&keyword=
router.get('/recipes', async (req, res, next) => {
  try {
    const { categoryId, keyword } = req.query
    const params = []
    let sql = 'SELECT DISTINCT r.* FROM recipes r'

    if (categoryId !== undefined && categoryId !== '') {
      const id = parseId(categoryId, '分类ID')
      sql += ' JOIN recipe_category_relations rel ON rel.recipe_id = r.id'
      params.push(id)
    }

    sql += ' WHERE 1 = 1'
    if (categoryId !== undefined && categoryId !== '') {
      sql += ' AND rel.category_id = ?'
    }

    if (keyword !== undefined && String(keyword).trim()) {
      sql += ' AND r.name LIKE ?'
      params.push(`%${String(keyword).trim().slice(0, 100)}%`)
    }

    sql += ' ORDER BY r.id DESC'

    const rows = await query(sql, params)
    const withCategories = await attachCategories(rows)

    res.json({
      code: 0,
      message: 'ok',
      data: mapRecipeRows(withCategories)
    })
  } catch (error) {
    next(error)
  }
})

// GET /api/admin/recipes/:id
router.get('/recipes/:id', async (req, res, next) => {
  try {
    const id = parseId(req.params.id, '菜谱ID')
    const detail = await getRecipeDetail(id)
    if (!detail) {
      throw new HttpError(404, '菜谱不存在')
    }
    res.json({ code: 0, message: 'ok', data: detail })
  } catch (error) {
    next(error)
  }
})

// POST /api/admin/recipes
router.post('/recipes', async (req, res, next) => {
  try {
    const body = req.body || {}
    const name = requiredText(body.name, '菜谱名称', 150)
    const image = optionalText(body.image, 500)
    const cookTime = parseNonNegativeInt(body.cookTime, '制作耗时', 0)
    const calories = parseNonNegativeInt(body.calories, '卡路里', 0)
    const content = typeof body.content === 'string' ? body.content.slice(0, 2000000) : ''

    const categoryIds = await resolveCategoryIds(body.categoryIds, [])
    const ingredients = normalizeIngredients(body.ingredients)

    const recipeId = await withTransaction(async (connection) => {
      const [result] = await connection.execute(
        `INSERT INTO recipes (name, image, cook_time, calories, content)
         VALUES (?, ?, ?, ?, ?)`,
        [name, image, cookTime, calories, content]
      )
      const id = result.insertId
      await saveRelationsAndIngredients(connection, id, categoryIds, ingredients)
      return id
    })

    const detail = await getRecipeDetail(recipeId)
    res.status(201).json({
      code: 0,
      message: '新增成功',
      data: detail
    })
  } catch (error) {
    next(error)
  }
})

// PUT /api/admin/recipes/:id
router.put('/recipes/:id', async (req, res, next) => {
  try {
    const id = parseId(req.params.id, '菜谱ID')
    const body = req.body || {}

    const existing = await queryOne('SELECT * FROM recipes WHERE id = ? LIMIT 1', [id])
    if (!existing) {
      throw new HttpError(404, '菜谱不存在')
    }

    // 没传的字段沿用原来的值，支持只修改部分内容
    const name =
      body.name === undefined ? existing.name : requiredText(body.name, '菜谱名称', 150)
    const image = body.image === undefined ? existing.image : optionalText(body.image, 500)
    const cookTime =
      body.cookTime === undefined
        ? existing.cook_time
        : parseNonNegativeInt(body.cookTime, '制作耗时', 0)
    const calories =
      body.calories === undefined
        ? existing.calories
        : parseNonNegativeInt(body.calories, '卡路里', 0)
    const content =
      body.content === undefined
        ? existing.content
        : String(body.content || '').slice(0, 2000000)

    // 分类和食材没传时保留原数据
    const currentCategoryIds = await getRecipeCategoryIds(id)
    const categoryIds =
      body.categoryIds === undefined
        ? await resolveCategoryIds(undefined, currentCategoryIds)
        : await resolveCategoryIds(body.categoryIds, currentCategoryIds)

    const ingredients =
      body.ingredients === undefined
        ? (await getIngredients(id)).map((item, index) => ({
            name: item.name,
            amount: item.amount,
            sort: index
          }))
        : normalizeIngredients(body.ingredients)

    await withTransaction(async (connection) => {
      await connection.execute(
        `UPDATE recipes
         SET name = ?, image = ?, cook_time = ?, calories = ?, content = ?
         WHERE id = ?`,
        [name, image, cookTime, calories, content, id]
      )
      await saveRelationsAndIngredients(connection, id, categoryIds, ingredients)
    })

    const detail = await getRecipeDetail(id)
    res.json({
      code: 0,
      message: '修改成功',
      data: detail
    })
  } catch (error) {
    next(error)
  }
})

// DELETE /api/admin/recipes/:id
router.delete('/recipes/:id', async (req, res, next) => {
  try {
    const id = parseId(req.params.id, '菜谱ID')
    const result = await queryOne('SELECT id FROM recipes WHERE id = ? LIMIT 1', [id])
    if (!result) {
      throw new HttpError(404, '菜谱不存在')
    }

    // 关联表、食材表、收藏表都设置了级联删除，删除菜谱后会自动清理
    await rawQuery('DELETE FROM recipes WHERE id = ?', [id])

    res.json({
      code: 0,
      message: '删除成功',
      data: { id }
    })
  } catch (error) {
    next(error)
  }
})

module.exports = router
