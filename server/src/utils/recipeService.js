// 菜谱相关的公共查询逻辑，后台和小程序客户端都会用到。
const { query, queryOne, rawQuery } = require('../db')
const { mapCategory, mapRecipeSummary, mapRecipeDetail } = require('./serializers')

// 给一批菜谱补上分类信息，避免每条菜谱都单独查一次数据库（N+1 查询）
async function attachCategories(recipes) {
  if (!recipes.length) return recipes

  const recipeIds = recipes.map((item) => item.id)
  const placeholders = recipeIds.map(() => '?').join(', ')
  const relations = await rawQuery(
    `SELECT rel.recipe_id, c.id, c.name, c.is_default
     FROM recipe_category_relations rel
     JOIN recipe_categories c ON c.id = rel.category_id
     WHERE rel.recipe_id IN (${placeholders})
     ORDER BY c.is_default DESC, c.id ASC`,
    recipeIds
  )

  const categoryMap = new Map()
  for (const relation of relations) {
    const list = categoryMap.get(relation.recipe_id) || []
    list.push({ id: relation.id, name: relation.name })
    categoryMap.set(relation.recipe_id, list)
  }

  return recipes.map((recipe) => ({
    ...recipe,
    categories: categoryMap.get(recipe.id) || []
  }))
}

// 获取默认分类 ID
async function getDefaultCategoryId() {
  const category = await queryOne(
    'SELECT id FROM recipe_categories WHERE is_default = 1 ORDER BY id ASC LIMIT 1'
  )
  return category ? category.id : null
}

// 查询食材清单
async function getIngredients(recipeId) {
  return query(
    `SELECT id, name, amount, sort
     FROM recipe_ingredients
     WHERE recipe_id = ?
     ORDER BY sort ASC, id ASC`,
    [recipeId]
  )
}

// 获取菜谱完整详情；userId 有值时同时计算是否已收藏
async function getRecipeDetail(recipeId, userId = null) {
  const recipe = await queryOne('SELECT * FROM recipes WHERE id = ? LIMIT 1', [recipeId])
  if (!recipe) return null

  const [withCategories] = await attachCategories([recipe])
  const ingredients = await getIngredients(recipeId)

  let isFavorite = false
  if (userId) {
    const favorite = await queryOne(
      'SELECT 1 AS ok FROM user_favorites WHERE user_id = ? AND recipe_id = ? LIMIT 1',
      [userId, recipeId]
    )
    isFavorite = Boolean(favorite)
  }

  return mapRecipeDetail(withCategories, ingredients, isFavorite)
}

// 分类列表统一映射
function mapCategoryRows(rows) {
  return rows.map(mapCategory)
}

// 菜谱列表统一映射
function mapRecipeRows(rows) {
  return rows.map(mapRecipeSummary)
}

module.exports = {
  attachCategories,
  getDefaultCategoryId,
  getIngredients,
  getRecipeDetail,
  mapCategoryRows,
  mapRecipeRows
}
