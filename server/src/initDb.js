// 单独初始化数据库的脚本：npm run init-db
// 会建库、建表并写入默认管理员和默认分类。
const { initPool, closePool } = require('./db')

async function main() {
  await initPool()
  console.log('[数据库] 初始化完成')
  await closePool()
}

main().catch((error) => {
  console.error('[数据库] 初始化失败：', error.message)
  process.exit(1)
})
