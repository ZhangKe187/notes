// 读取 .env 文件中的配置，并统一导出给其他文件使用。
// 这样以后改数据库密码、微信密钥时，只需要改 .env，不用动代码。
const path = require('path')
const dotenv = require('dotenv')

// 明确指定 .env 的位置：server/.env
dotenv.config({ path: path.join(__dirname, '..', '.env') })

// 把字符串转成数字，方便后续使用
const port = Number(process.env.PORT || 3000)
const uploadMaxSize = Number(process.env.UPLOAD_MAX_SIZE || 5)

const config = {
  port,

  // 对外访问地址，用来拼接图片的完整 URL
  publicBaseUrl: (process.env.PUBLIC_BASE_URL || `http://localhost:${port}`).replace(/\/+$/, ''),

  db: {
    host: process.env.DB_HOST || '127.0.0.1',
    port: Number(process.env.DB_PORT || 3306),
    user: process.env.DB_USER || 'root',
    password: process.env.DB_PASSWORD || '',
    database: process.env.DB_NAME || 'xiaozhang_notes',
    connectionLimit: 10
  },

  jwt: {
    secret: process.env.JWT_SECRET || 'dev-only-secret',
    expiresIn: process.env.JWT_EXPIRES_IN || '7d'
  },

  wechat: {
    appId: process.env.WECHAT_APPID || '',
    appSecret: process.env.WECHAT_SECRET || ''
  },

  // 是否允许演示登录。生产环境建议设置 ENABLE_DEMO_LOGIN=false。
  // 未显式配置时：开发环境默认开启，NODE_ENV=production 时默认关闭。
  demoLoginEnabled:
    process.env.ENABLE_DEMO_LOGIN === undefined
      ? process.env.NODE_ENV !== 'production'
      : process.env.ENABLE_DEMO_LOGIN === 'true',

  admin: {
    username: process.env.ADMIN_USERNAME || 'admin',
    password: process.env.ADMIN_PASSWORD || 'admin123456'
  },

  // 上传目录：server/uploads
  uploadDir: path.join(__dirname, '..', 'uploads'),

  // 单个图片最大字节数
  uploadMaxBytes: uploadMaxSize * 1024 * 1024
}

module.exports = config
