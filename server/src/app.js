// 服务入口：启动 Express、连接数据库、挂载接口。
// 新手阅读顺序建议：config.js -> db.js -> middleware/auth.js -> routes/*.js
const express = require('express')
const cors = require('cors')
const config = require('./config')
const { initPool, closePool, queryOne } = require('./db')
const { notFound, errorHandler } = require('./middleware/error')
const adminAuthRoutes = require('./routes/adminAuth')
const clientAuthRoutes = require('./routes/clientAuth')
const uploadRoutes = require('./routes/upload')
const adminCategoriesRoutes = require('./routes/adminCategories')
const adminRecipesRoutes = require('./routes/adminRecipes')
const adminUsersRoutes = require('./routes/adminUsers')
const adminStatsRoutes = require('./routes/adminStats')
const adminFeedbackRoutes = require('./routes/adminFeedback')
const adminMenusRoutes = require('./routes/adminMenus')
const adminVersionsRoutes = require('./routes/adminVersions')
const clientCatalogRoutes = require('./routes/clientCatalog')
const favoritesRoutes = require('./routes/favorites')
const clientProfileRoutes = require('./routes/clientProfile')
const trackRoutes = require('./routes/track')
const todoRoutes = require('./routes/todos')
const noteRoutes = require('./routes/notes')
const feedbackRoutes = require('./routes/feedback')
const menuRoutes = require('./routes/menus')
const versionRoutes = require('./routes/versions')

// 创建 Express 应用
async function createApp() {
  // 先把数据库准备好，再对外提供服务
  await initPool()

  const app = express()
  app.disable('x-powered-by')

  // 允许后台管理端、H5 等不同来源访问接口
  app.use(cors())

  // 解析 JSON 请求体；图文详情可能较长，所以把上限调大一些
  app.use(express.json({ limit: '10mb' }))
  app.use(express.urlencoded({ extended: true, limit: '10mb' }))

  // 上传的图片作为静态资源访问：http://localhost:3000/uploads/xxx.png
  app.use(
    '/uploads',
    express.static(config.uploadDir, {
      maxAge: '7d',
      fallthrough: true
    })
  )

  // 健康检查：浏览器打开 http://localhost:3000/api/health 能看到 ok 就说明服务和数据库正常
  app.get('/api/health', async (req, res, next) => {
    try {
      const row = await queryOne('SELECT 1 AS ok')
      res.json({
        code: 0,
        message: 'ok',
        data: {
          ok: row.ok === 1,
          time: new Date().toISOString()
        }
      })
    } catch (error) {
      next(error)
    }
  })

  // 根路径返回简单说明，方便确认服务已启动
  app.get('/', (req, res) => {
    res.json({
      code: 0,
      message: '小张便签后端服务已启动',
      data: {
        health: '/api/health',
        adminLogin: '/api/admin/login',
        clientLogin: '/api/client/login'
      }
    })
  })

  // 后台管理接口
  app.use('/api/admin', adminAuthRoutes)
  app.use('/api/admin', uploadRoutes)
  app.use('/api/admin', adminCategoriesRoutes)
  app.use('/api/admin', adminRecipesRoutes)
  app.use('/api/admin', adminUsersRoutes)
  app.use('/api/admin', adminStatsRoutes)
  app.use('/api/admin', adminFeedbackRoutes)
  app.use('/api/admin', adminMenusRoutes)
  app.use('/api/admin', adminVersionsRoutes)

  // 小程序客户端接口
  app.use('/api/client', clientAuthRoutes)
  app.use('/api/client', clientProfileRoutes)
  app.use('/api/client', clientCatalogRoutes)
  app.use('/api/client', favoritesRoutes)
  app.use('/api/client', trackRoutes)
  app.use('/api/client', todoRoutes)
  app.use('/api/client', noteRoutes)
  app.use('/api/client', feedbackRoutes)
  app.use('/api/client', menuRoutes)
  app.use('/api/client', versionRoutes)

  // 找不到接口
  app.use(notFound)
  // 统一错误处理必须放在最后
  app.use(errorHandler)

  return app
}

// 启动 HTTP 服务
async function start() {
  const app = await createApp()

  // 监听 0.0.0.0，方便同一局域网的真机访问电脑上的后端
  const server = app.listen(config.port, '0.0.0.0', () => {
    console.log('----------------------------------------')
    console.log(`[服务] 已启动：http://localhost:${config.port}`)
    console.log(`[服务] 健康检查：http://localhost:${config.port}/api/health`)
    console.log(`[服务] 图片访问：${config.publicBaseUrl}/uploads/`)
    console.log('----------------------------------------')
  })

  // 收到停止信号时，先关闭服务器和数据库连接，避免数据损坏
  const shutdown = async (signal) => {
    console.log(`\n[服务] 收到 ${signal}，正在关闭...`)
    server.close(async () => {
      await closePool()
      process.exit(0)
    })
  }

  process.on('SIGINT', () => shutdown('SIGINT'))
  process.on('SIGTERM', () => shutdown('SIGTERM'))

  return server
}

// 直接运行 app.js 时启动服务；被测试脚本 require 时不自动启动
if (require.main === module) {
  start().catch((error) => {
    console.error('[服务] 启动失败：', error)
    process.exit(1)
  })
}

module.exports = { createApp, start }
