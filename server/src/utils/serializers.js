// 数据序列化：把数据库的“下划线字段”转换成前端更常用的“驼峰字段”。
// 这样前端拿到的格式统一，数据库字段名也不会直接暴露出去。
function toBooleanFlag(value) {
  return value === 1 || value === '1' || value === true
}

// 小程序用户公开信息
function publicUser(user) {
  return {
    id: user.id,
    phone: user.phone || '',
    nickname: user.nickname,
    avatar: user.avatar || '',
    createdAt: user.created_at || null,
    lastLoginAt: user.last_login_at || null
  }
}

// 待办
function mapTodo(row) {
  return {
    id: row.id,
    content: row.content,
    status: row.status,
    createdAt: row.created_at,
    updatedAt: row.updated_at
  }
}

// 便签
function mapNote(row) {
  return {
    id: row.id,
    title: row.title || '',
    content: row.content || '',
    contentHtml: row.content_html || '',
    color: row.color || 'black',
    bold: Boolean(row.bold),
    createdAt: row.created_at,
    updatedAt: row.updated_at
  }
}

// 分类
function mapCategory(row) {
  return {
    id: row.id,
    name: row.name,
    isDefault: toBooleanFlag(row.is_default),
    recipeCount: Number(row.recipe_count || 0),
    createdAt: row.created_at || null
  }
}

// 菜谱列表项：不返回大段图文内容，减少传输量
function mapRecipeSummary(recipe) {
  return {
    id: recipe.id,
    name: recipe.name,
    image: recipe.image || '',
    cookTime: Number(recipe.cook_time || 0),
    calories: Number(recipe.calories || 0),
    categories: recipe.categories || [],
    createdAt: recipe.created_at || null,
    updatedAt: recipe.updated_at || null
  }
}

// 菜谱详情：在列表项基础上增加食材、图文详情、是否已收藏
function mapRecipeDetail(recipe, ingredients, isFavorite) {
  return {
    ...mapRecipeSummary(recipe),
    content: recipe.content || '',
    ingredients: (ingredients || []).map((item) => ({
      id: item.id,
      name: item.name,
      amount: item.amount || '',
      sort: Number(item.sort || 0)
    })),
    isFavorite: Boolean(isFavorite)
  }
}

module.exports = {
  publicUser,
  mapTodo,
  mapNote,
  mapCategory,
  mapRecipeSummary,
  mapRecipeDetail
}
