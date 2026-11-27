// 冒烟测试：自动启动服务，覆盖登录、待办、分类、菜谱、收藏、资料、埋点、统计、上传。
// 运行方式：npm run smoke
const { spawn } = require('child_process')
const path = require('path')
const fs = require('fs')
const crypto = require('crypto')
const mysql = require('mysql2/promise')
const config = require('../src/config')

const SERVER_DIR = path.join(__dirname, '..')
const PORT = Number(process.env.SMOKE_PORT || 3100)
const BASE_URL = `http://127.0.0.1:${PORT}`
const TEMP_SUFFIX = `${Date.now()}`
const TEST_VISITOR_ID = 'smoke-test-device'

// 和 clientAuth.js 中生成演示 openid 的规则保持一致
const TEST_OPENID = `demo_${crypto
  .createHash('sha256')
  .update(TEST_VISITOR_ID)
  .digest('hex')
  .slice(0, 24)}`

let serverProcess = null
let serverLogs = ''
let adminToken = ''
let clientToken = ''
let tempRecipeId = null
let tempCategoryId = null
let tempFavoriteRecipeId = null
let tempTodoId = null
let tempMenuId = null
let tempVersionId = null
let uploadedFiles = []
let originalProfile = null

function log(message) {
  console.log(`[冒烟测试] ${message}`)
}

function assert(condition, message) {
  if (!condition) {
    throw new Error(message)
  }
}

async function waitForServer(timeoutMs = 30000) {
  const startTime = Date.now()

  while (Date.now() - startTime < timeoutMs) {
    if (serverProcess.exitCode !== null) {
      throw new Error(`服务提前退出。日志：\n${serverLogs}`)
    }

    try {
      const response = await fetch(`${BASE_URL}/api/health`)
      if (response.ok) return
    } catch (error) {
      // 服务还没起来，稍后重试
    }

    await new Promise((resolve) => setTimeout(resolve, 500))
  }

  throw new Error(`等待服务启动超时。日志：\n${serverLogs}`)
}

async function request(pathname, options = {}) {
  const { method = 'GET', token, body, form } = options
  const headers = {}

  if (token) {
    headers.Authorization = `Bearer ${token}`
  }

  let payload
  if (form) {
    payload = form
  } else if (body !== undefined) {
    headers['Content-Type'] = 'application/json'
    payload = JSON.stringify(body)
  }

  const response = await fetch(`${BASE_URL}${pathname}`, {
    method,
    headers,
    body: payload
  })
  const text = await response.text()

  let data
  try {
    data = JSON.parse(text)
  } catch (error) {
    throw new Error(`接口 ${pathname} 返回的不是 JSON：${text.slice(0, 200)}`)
  }

  return { status: response.status, data }
}

function expectOk(response, label) {
  assert(
    response.status >= 200 && response.status < 300 && response.data.code === 0,
    `${label}失败：${response.status} ${response.data.message || ''}`
  )
  return response.data.data
}

// 删除冒烟测试产生的演示用户和埋点，避免污染真实统计数据
async function cleanupTestUser() {
  const { host, port, user, password, database } = config.db
  const connection = await mysql.createConnection({
    host,
    port,
    user,
    password,
    database,
    charset: 'utf8mb4'
  })

  try {
    await connection.execute(
      `DELETE e FROM analytics_events e
       JOIN users u ON e.user_id = u.id
       WHERE u.openid = ?`,
      [TEST_OPENID]
    )
    await connection.execute('DELETE FROM users WHERE openid = ?', [TEST_OPENID])
  } finally {
    await connection.end()
  }
}

function makeForm(fileBuffer, filename, type = 'image/png') {
  const form = new FormData()
  form.append('file', new Blob([fileBuffer], { type }), filename)
  return form
}

async function uploadImage(token, fileBuffer, filename) {
  const response = await request('/api/admin/upload', {
    method: 'POST',
    token,
    form: makeForm(fileBuffer, filename)
  })
  const data = expectOk(response, '图片上传')
  uploadedFiles.push(data.filename)
  return data
}

async function cleanup() {
  try {
    if (clientToken) {
      if (tempTodoId) {
        await request(`/api/client/todos/${tempTodoId}`, { method: 'DELETE', token: clientToken })
      }
      if (tempFavoriteRecipeId) {
        await request(`/api/client/favorites/${tempFavoriteRecipeId}`, {
          method: 'DELETE',
          token: clientToken
        })
      }
      if (originalProfile) {
        await request('/api/client/profile', {
          method: 'PUT',
          token: clientToken,
          body: {
            nickname: originalProfile.nickname,
            avatar: originalProfile.avatar
          }
        })
      }
    }

    if (adminToken) {
      if (tempRecipeId) {
        await request(`/api/admin/recipes/${tempRecipeId}`, { method: 'DELETE', token: adminToken })
      }
      if (tempCategoryId) {
        await request(`/api/admin/categories/${tempCategoryId}`, {
          method: 'DELETE',
          token: adminToken
        })
      }
      if (tempVersionId) {
        await request(`/api/admin/versions/${tempVersionId}`, {
          method: 'DELETE',
          token: adminToken
        })
      }
    }

    // 删除测试演示用户及其埋点
    await cleanupTestUser()
  } catch (error) {
    console.error('[冒烟测试] 清理测试数据失败：', error.message)
  }

  for (const filename of uploadedFiles) {
    const filePath = path.join(config.uploadDir, filename)
    if (fs.existsSync(filePath)) fs.unlinkSync(filePath)
  }
  uploadedFiles = []

  if (serverProcess && serverProcess.exitCode === null) {
    serverProcess.kill()
    await new Promise((resolve) => {
      serverProcess.once('exit', resolve)
      setTimeout(resolve, 3000)
    })
  }
}

async function main() {
  log(`启动测试服务，端口 ${PORT}`)

  serverProcess = spawn(process.execPath, ['src/app.js'], {
    cwd: SERVER_DIR,
    env: {
      ...process.env,
      PORT: String(PORT),
      PUBLIC_BASE_URL: BASE_URL
    },
    stdio: ['ignore', 'pipe', 'pipe']
  })

  serverProcess.stdout.on('data', (chunk) => {
    serverLogs += chunk.toString()
  })
  serverProcess.stderr.on('data', (chunk) => {
    serverLogs += chunk.toString()
  })

  await waitForServer()

  // ---------- 基础与登录 ----------
  const health = await request('/api/health')
  expectOk(health, '健康检查')
  log('健康检查通过')

  const adminLogin = await request('/api/admin/login', {
    method: 'POST',
    body: {
      username: config.admin.username,
      password: config.admin.password
    }
  })
  adminToken = expectOk(adminLogin, '后台登录').token
  log('后台登录通过')

  const adminMe = await request('/api/admin/me', { token: adminToken })
  expectOk(adminMe, '后台鉴权')
  log('后台 JWT 鉴权通过')

  const clientLogin = await request('/api/client/login', {
    method: 'POST',
    body: {
      visitorId: TEST_VISITOR_ID,
      demo: true
    }
  })
  const clientLoginData = expectOk(clientLogin, '客户端登录')
  clientToken = clientLoginData.token
  assert(clientLoginData.mode === 'demo', '客户端演示登录模式不正确')
  log('客户端演示登录通过')

  const clientMe = await request('/api/client/me', { token: clientToken })
  const me = expectOk(clientMe, '客户端鉴权')
  originalProfile = { nickname: me.nickname, avatar: me.avatar }
  log('客户端 JWT 鉴权通过')

  const unauthorized = await request('/api/client/me')
  assert(unauthorized.status === 401, '未登录访问受保护接口没有被拦截')
  log('未登录拦截通过')

  // ---------- 图片上传 ----------
  const pngBase64 =
    'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII='
  const pngBuffer = Buffer.from(pngBase64, 'base64')
  const upload = await uploadImage(adminToken, pngBuffer, 'smoke-test.png')
  log(`图片上传通过：${upload.path}`)

  // ---------- 分类与菜谱浏览 ----------
  const adminCategories = expectOk(
    await request('/api/admin/categories', { token: adminToken }),
    '后台分类列表'
  )
  const defaultCategory = adminCategories.find((item) => item.isDefault)
  assert(defaultCategory, '后台分类中缺少默认分类')
  assert(adminCategories.length >= 4, '后台分类数量不正确')
  log(`后台分类列表通过，共 ${adminCategories.length} 个`)

  const clientCategories = expectOk(await request('/api/client/categories'), '客户端分类列表')
  assert(clientCategories.length > 0, '客户端分类列表为空')
  assert(
    clientCategories.every((item) => item.recipeCount > 0),
    '客户端返回了空分类'
  )
  log(`客户端分类列表通过，共 ${clientCategories.length} 个非空分类`)

  const clientRecipes = expectOk(await request('/api/client/recipes'), '客户端菜谱列表')
  assert(clientRecipes.length >= 4, '客户端菜谱数量不足')
  const sampleRecipeId = clientRecipes[0].id
  log(`客户端菜谱列表通过，共 ${clientRecipes.length} 道`)

  const searchedRecipes = expectOk(
    await request(`/api/client/recipes?keyword=${encodeURIComponent('番茄')}`),
    '客户端搜索菜谱'
  )
  assert(searchedRecipes.length >= 1, '客户端搜索菜谱没有结果')
  log(`客户端搜索菜谱通过，共 ${searchedRecipes.length} 道`)

  const clientRecipeDetail = expectOk(
    await request(`/api/client/recipes/${sampleRecipeId}`, {
      token: clientToken
    }),
    '客户端菜谱详情'
  )
  assert(clientRecipeDetail.name && Array.isArray(clientRecipeDetail.ingredients), '菜谱详情字段不完整')
  assert(clientRecipeDetail.ingredients.length > 0, '菜谱详情没有食材清单')
  log('客户端菜谱详情通过')

  // ---------- 收藏 ----------
  tempFavoriteRecipeId = sampleRecipeId
  expectOk(
    await request(`/api/client/favorites/${sampleRecipeId}`, {
      method: 'POST',
      token: clientToken
    }),
    '收藏菜谱'
  )
  const favorites = expectOk(
    await request('/api/client/favorites', { token: clientToken }),
    '收藏列表'
  )
  assert(favorites.some((item) => item.id === sampleRecipeId), '收藏列表中没有刚收藏的菜谱')
  expectOk(
    await request(`/api/client/favorites/${sampleRecipeId}`, {
      method: 'DELETE',
      token: clientToken
    }),
    '取消收藏'
  )
  tempFavoriteRecipeId = null
  log('收藏/取消收藏通过')

  // ---------- 待办 ----------
  const createdTodo = expectOk(
    await request('/api/client/todos', {
      method: 'POST',
      token: clientToken,
      body: { content: '冒烟测试待办' }
    }),
    '新增待办'
  )
  tempTodoId = createdTodo.id
  assert(createdTodo.status === 'active', '新增待办状态不正确')

  const activeTodos = expectOk(
    await request('/api/client/todos?status=active', { token: clientToken }),
    '进行中待办'
  )
  assert(activeTodos.some((item) => item.id === tempTodoId), '进行中列表没有新增待办')

  const updatedTodo = expectOk(
    await request(`/api/client/todos/${tempTodoId}`, {
      method: 'PUT',
      token: clientToken,
      body: { content: '冒烟测试待办-已修改', status: 'done' }
    }),
    '修改待办'
  )
  assert(updatedTodo.status === 'done' && updatedTodo.content.includes('已修改'), '待办修改结果不正确')

  const doneTodos = expectOk(
    await request('/api/client/todos?status=done', { token: clientToken }),
    '已完成待办'
  )
  assert(doneTodos.some((item) => item.id === tempTodoId), '已完成列表没有修改后的待办')

  expectOk(
    await request(`/api/client/todos/${tempTodoId}`, {
      method: 'DELETE',
      token: clientToken
    }),
    '删除待办'
  )
  tempTodoId = null
  log('待办增删改查通过')

  // ---------- 后台分类与菜谱管理 ----------
  const defaultDelete = await request(`/api/admin/categories/${defaultCategory.id}`, {
    method: 'DELETE',
    token: adminToken
  })
  assert(defaultDelete.status === 400, '默认分类没有被禁止删除')
  log('默认分类删除保护通过')

  const categoryName = `冒烟测试分类-${TEMP_SUFFIX}`
  const tempCategory = expectOk(
    await request('/api/admin/categories', {
      method: 'POST',
      token: adminToken,
      body: { name: categoryName }
    }),
    '新增分类'
  )
  tempCategoryId = tempCategory.id

  const updatedCategory = expectOk(
    await request(`/api/admin/categories/${tempCategoryId}`, {
      method: 'PUT',
      token: adminToken,
      body: { name: `${categoryName}-已修改` }
    }),
    '修改分类'
  )
  assert(updatedCategory.name.endsWith('已修改'), '分类修改结果不正确')
  log('后台分类增改通过')

  const tempRecipe = expectOk(
    await request('/api/admin/recipes', {
      method: 'POST',
      token: adminToken,
      body: {
        name: `冒烟测试菜谱-${TEMP_SUFFIX}`,
        image: upload.path,
        cookTime: 10,
        calories: 100,
        categoryIds: [tempCategoryId],
        ingredients: [
          { name: '测试食材A', amount: '1 份' },
          { name: '测试食材B', amount: '2 份' }
        ],
        content: '<h3>测试做法</h3><p>这是一道冒烟测试菜谱。</p>'
      }
    }),
    '新增菜谱'
  )
  tempRecipeId = tempRecipe.id
  assert(tempRecipe.categories.some((item) => item.id === tempCategoryId), '新增菜谱分类不正确')
  assert(tempRecipe.ingredients.length === 2, '新增菜谱食材数量不正确')
  log(`后台新增菜谱通过，ID=${tempRecipeId}`)

  const filteredRecipes = expectOk(
    await request(
      `/api/admin/recipes?categoryId=${tempCategoryId}&keyword=${encodeURIComponent('冒烟测试')}`,
      { token: adminToken }
    ),
    '按分类筛选菜谱'
  )
  assert(filteredRecipes.some((item) => item.id === tempRecipeId), '分类筛选没有找到新菜谱')

  const updatedRecipe = expectOk(
    await request(`/api/admin/recipes/${tempRecipeId}`, {
      method: 'PUT',
      token: adminToken,
      body: {
        name: `冒烟测试菜谱-${TEMP_SUFFIX}-已修改`,
        cookTime: 22,
        calories: 222,
        ingredients: [{ name: '测试食材C', amount: '3 份' }],
        content: '<h3>修改后的做法</h3><p>内容已更新。</p>'
      }
    }),
    '修改菜谱'
  )
  assert(updatedRecipe.cookTime === 22 && updatedRecipe.calories === 222, '菜谱数值修改不正确')
  assert(updatedRecipe.ingredients.length === 1, '菜谱食材修改不正确')
  log('后台修改菜谱通过')

  // ---------- 买菜清单 ----------
  const shoppingTodos = expectOk(
    await request(`/api/client/recipes/${tempRecipeId}/shopping-todos`, {
      method: 'POST',
      token: clientToken
    }),
    '生成买菜清单'
  )
  assert(shoppingTodos.createdCount === 1, '买菜清单待办数量不正确')
  assert(shoppingTodos.todos[0].content.includes('买菜：'), '买菜待办内容不正确')

  for (const todo of shoppingTodos.todos) {
    await request(`/api/client/todos/${todo.id}`, { method: 'DELETE', token: clientToken })
  }
  log('一键生成买菜清单通过')

  // ---------- 点菜菜单与分享 ----------
  const createdMenu = expectOk(
    await request('/api/client/menus', {
      method: 'POST',
      token: clientToken,
      body: {
        title: `冒烟测试菜单-${TEMP_SUFFIX}`,
        items: [tempRecipeId, sampleRecipeId]
      }
    }),
    '创建菜单'
  )
  tempMenuId = createdMenu.id
  assert(createdMenu.itemCount === 2, '菜单菜品数量不正确')
  assert(createdMenu.shareToken, '菜单缺少分享令牌')

  const myMenus = expectOk(
    await request('/api/client/menus', { token: clientToken }),
    '我的菜单列表'
  )
  assert(myMenus.some((item) => item.id === tempMenuId), '我的菜单列表没有刚创建的菜单')

  const shareStatus = expectOk(
    await request(`/api/client/menus/${tempMenuId}/share-status`, { token: clientToken }),
    '菜单分享状态'
  )
  assert(shareStatus.freeAvailable === true, '首次分享状态不正确')

  expectOk(
    await request(`/api/client/menus/${tempMenuId}/share/record`, {
      method: 'POST',
      token: clientToken,
      body: { type: 'free' }
    }),
    '记录免费分享'
  )

  const shareStatusAfter = expectOk(
    await request(`/api/client/menus/${tempMenuId}/share-status`, { token: clientToken }),
    '免费分享后状态'
  )
  assert(shareStatusAfter.freeAvailable === false, '免费分享次数没有消耗')

  const freeShareAgain = await request(`/api/client/menus/${tempMenuId}/share/record`, {
    method: 'POST',
    token: clientToken,
    body: { type: 'free' }
  })
  assert(freeShareAgain.status === 403, '免费分享次数用完后仍可免费分享')

  expectOk(
    await request(`/api/client/menus/${tempMenuId}/share/record`, {
      method: 'POST',
      token: clientToken,
      body: { type: 'ad' }
    }),
    '记录广告分享'
  )

  const sharedMenu = expectOk(
    await request(`/api/client/menus/shared/${createdMenu.shareToken}`, {
      token: clientToken
    }),
    '查看分享菜单'
  )
  assert(sharedMenu.items.length === 2, '分享菜单菜品数量不正确')

  const sharedMenuUnauthorized = await request(
    `/api/client/menus/shared/${createdMenu.shareToken}`
  )
  assert(sharedMenuUnauthorized.status === 401, '未登录可以查看分享菜单')

  const adminMenus = expectOk(
    await request(`/api/admin/menus?userId=${me.id}`, { token: adminToken }),
    '后台菜单列表'
  )
  assert(adminMenus.some((item) => item.id === tempMenuId), '后台菜单列表没有测试菜单')

  const adminMenuDetail = expectOk(
    await request(`/api/admin/menus/${tempMenuId}`, { token: adminToken }),
    '后台菜单详情'
  )
  assert(adminMenuDetail.items.length === 2, '后台菜单详情菜品数量不正确')
  log('点菜菜单创建、分享与后台查看通过')

  expectOk(
    await request(`/api/client/menus/${tempMenuId}`, {
      method: 'DELETE',
      token: clientToken
    }),
    '删除菜单'
  )
  tempMenuId = null
  log('菜单删除通过')

  // 删除分类后，该分类下的菜谱应自动归入默认分类
  const deleteCategory = expectOk(
    await request(`/api/admin/categories/${tempCategoryId}`, {
      method: 'DELETE',
      token: adminToken
    }),
    '删除分类'
  )
  tempCategoryId = null
  assert(deleteCategory.movedCount >= 1, '删除分类时没有统计到迁移菜谱')

  const movedRecipe = expectOk(
    await request(`/api/admin/recipes/${tempRecipeId}`, { token: adminToken }),
    '查看迁移后的菜谱'
  )
  assert(
    movedRecipe.categories.some((item) => item.id === defaultCategory.id),
    '删除分类后菜谱没有归入默认分类'
  )
  log('删除分类自动归入默认分类通过')

  expectOk(
    await request(`/api/admin/recipes/${tempRecipeId}`, { method: 'DELETE', token: adminToken }),
    '删除菜谱'
  )
  tempRecipeId = null
  log('后台删除菜谱通过')

  // ---------- 用户资料 ----------
  const updatedProfile = expectOk(
    await request('/api/client/profile', {
      method: 'PUT',
      token: clientToken,
      body: { nickname: '冒烟测试用户' }
    }),
    '修改昵称'
  )
  assert(updatedProfile.nickname === '冒烟测试用户', '昵称修改结果不正确')

  const avatarUpload = expectOk(
    await request('/api/client/profile/avatar', {
      method: 'POST',
      token: clientToken,
      form: makeForm(pngBuffer, 'smoke-avatar.png')
    }),
    '上传头像'
  )
  uploadedFiles.push(avatarUpload.filename)
  assert(avatarUpload.user.avatar === avatarUpload.path, '头像上传后用户头像地址不正确')
  log('用户资料修改通过')

  // ---------- 意见反馈 ----------
  const feedbackUpload = expectOk(
    await request('/api/client/feedback/upload', {
      method: 'POST',
      token: clientToken,
      form: makeForm(pngBuffer, 'smoke-feedback.png')
    }),
    '上传反馈图片'
  )
  uploadedFiles.push(feedbackUpload.filename)

  const feedback = expectOk(
    await request('/api/client/feedback', {
      method: 'POST',
      token: clientToken,
      body: {
        content: `冒烟测试反馈-${TEMP_SUFFIX}`,
        attachments: [feedbackUpload.path]
      }
    }),
    '提交意见反馈'
  )
  assert(feedback.attachments.length === 1, '反馈图片数量不正确')

  const adminFeedback = expectOk(
    await request(`/api/admin/feedback?userId=${me.id}`, { token: adminToken }),
    '后台意见反馈列表'
  )
  assert(
    adminFeedback.some((item) => item.content.includes(`冒烟测试反馈-${TEMP_SUFFIX}`)),
    '后台意见反馈列表没有测试反馈'
  )
  log('意见反馈提交与后台查看通过')

  const adminUsers = expectOk(await request('/api/admin/users', { token: adminToken }), '后台用户列表')
  assert(adminUsers.some((item) => item.id === me.id), '后台用户列表没有当前用户')
  const testUser = adminUsers.find((item) => item.id === me.id)
  assert(testUser.feedbackCount >= 1, '后台用户反馈数量统计不正确')
  log(`后台用户列表通过，共 ${adminUsers.length} 个用户`)

  // ---------- 版本更新 ----------
  const versionNumber = `1.0.2-smoke-${TEMP_SUFFIX}`
  const createdVersion = expectOk(
    await request('/api/admin/versions', {
      method: 'POST',
      token: adminToken,
      body: {
        version: versionNumber,
        content: '冒烟测试版本更新内容'
      }
    }),
    '新增版本'
  )
  tempVersionId = createdVersion.id

  const clientVersions = expectOk(
    await request('/api/client/versions'),
    '客户端版本列表'
  )
  assert(
    clientVersions.some((item) => item.version === versionNumber),
    '客户端版本列表没有新版本'
  )

  const latestVersion = expectOk(
    await request('/api/client/versions/latest'),
    '客户端最新版本'
  )
  assert(latestVersion.version === versionNumber, '客户端最新版本不正确')

  const adminVersionDetail = expectOk(
    await request(`/api/admin/versions/${tempVersionId}`, { token: adminToken }),
    '后台版本详情'
  )
  assert(adminVersionDetail.content.includes('冒烟测试'), '后台版本详情内容不正确')

  expectOk(
    await request(`/api/admin/versions/${tempVersionId}`, {
      method: 'DELETE',
      token: adminToken
    }),
    '删除版本'
  )
  tempVersionId = null
  log('版本更新新增、展示、删除通过')

  // ---------- 埋点与统计 ----------
  expectOk(
    await request('/api/client/track', {
      method: 'POST',
      token: clientToken,
      body: { event: 'todo_use' }
    }),
    '待办埋点'
  )
  expectOk(
    await request('/api/client/track', {
      method: 'POST',
      token: clientToken,
      body: { event: 'recipe_view', recipeId: sampleRecipeId }
    }),
    '菜谱埋点'
  )

  const dashboard = expectOk(
    await request('/api/admin/stats/dashboard', { token: adminToken }),
    '后台统计'
  )
  assert(dashboard.todoActive.length === 7, '待办近7天数据数量不正确')
  assert(dashboard.recipeActive.length === 7, '菜谱近7天数据数量不正确')
  assert(Array.isArray(dashboard.recipeTop), '菜谱排行格式不正确')
  assert(dashboard.totals.recipes >= 4, '统计总数不正确')
  log('埋点与统计通过')

  log('冒烟测试全部通过')
}

main()
  .then(async () => {
    await cleanup()
    process.exit(0)
  })
  .catch(async (error) => {
    console.error('[冒烟测试] 失败：', error.message)
    if (serverLogs) {
      console.error('--- 服务日志 ---')
      console.error(serverLogs)
    }
    await cleanup()
    process.exit(1)
  })
