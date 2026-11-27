// 数据库模块：负责连接 MySQL、自动建库建表、写入默认数据。
// 新手可以把它理解成“数据库管家”：服务启动时先找它报到。
const mysql = require('mysql2/promise')
const bcrypt = require('bcryptjs')
const config = require('./config')

// 连接池：复用数据库连接，避免每次请求都重新连接，提高性能
let pool = null

// 建表语句按依赖顺序排列：
// 先建 users，再建依赖 users 的 todos / favorites / analytics_events
const TABLE_STATEMENTS = [
  // 后台管理员表
  `CREATE TABLE IF NOT EXISTS admin_users (
    id INT UNSIGNED NOT NULL AUTO_INCREMENT COMMENT '管理员ID',
    username VARCHAR(50) NOT NULL COMMENT '登录账号',
    password_hash VARCHAR(255) NOT NULL COMMENT '加密后的密码',
    created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP COMMENT '创建时间',
    PRIMARY KEY (id),
    UNIQUE KEY uk_admin_username (username)
  ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci COMMENT='后台管理员'`,

  // 小程序用户表
  `CREATE TABLE IF NOT EXISTS users (
    id INT UNSIGNED NOT NULL AUTO_INCREMENT COMMENT '用户ID',
    openid VARCHAR(128) NULL COMMENT '微信openid（演示登录时为虚拟openid）',
    phone VARCHAR(30) NULL COMMENT '手机号',
    nickname VARCHAR(100) NOT NULL DEFAULT '微信用户' COMMENT '昵称',
    avatar VARCHAR(500) NOT NULL DEFAULT '' COMMENT '头像地址',
    created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP COMMENT '创建时间',
    updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP COMMENT '更新时间',
    last_login_at DATETIME NULL COMMENT '最后登录时间',
    PRIMARY KEY (id),
    UNIQUE KEY uk_users_openid (openid)
  ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci COMMENT='小程序用户'`,

  // 待办表：status 只有进行中(active)和已完成(done)两种
  `CREATE TABLE IF NOT EXISTS todos (
    id INT UNSIGNED NOT NULL AUTO_INCREMENT COMMENT '待办ID',
    user_id INT UNSIGNED NOT NULL COMMENT '所属用户',
    content VARCHAR(500) NOT NULL COMMENT '待办内容',
    status ENUM('active','done') NOT NULL DEFAULT 'active' COMMENT '状态：active进行中，done已完成',
    created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP COMMENT '创建时间',
    updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP COMMENT '更新时间',
    PRIMARY KEY (id),
    KEY idx_todos_user_status (user_id, status),
    CONSTRAINT fk_todos_user FOREIGN KEY (user_id) REFERENCES users (id) ON DELETE CASCADE
  ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci COMMENT='待办事项'`,

  // 便签表：纯文本便签，按创建时间倒序展示
  `CREATE TABLE IF NOT EXISTS notes (
    id INT UNSIGNED NOT NULL AUTO_INCREMENT COMMENT '便签ID',
    user_id INT UNSIGNED NOT NULL COMMENT '所属用户',
    title VARCHAR(200) NOT NULL DEFAULT '' COMMENT '便签标题',
    content VARCHAR(2000) NOT NULL DEFAULT '' COMMENT '便签正文（纯文本，用于列表预览和搜索）',
    content_html MEDIUMTEXT NULL COMMENT '便签正文富文本（HTML，保留加粗和颜色）',
    color VARCHAR(20) NOT NULL DEFAULT 'black' COMMENT '文本颜色：black/gray/red/green/blue/orange',
    bold TINYINT(1) NOT NULL DEFAULT 0 COMMENT '是否加粗：1是，0否',
    created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP COMMENT '创建时间',
    updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP COMMENT '更新时间',
    PRIMARY KEY (id),
    KEY idx_notes_user_created (user_id, created_at),
    CONSTRAINT fk_notes_user FOREIGN KEY (user_id) REFERENCES users (id) ON DELETE CASCADE
  ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci COMMENT='便签'`,

  // 菜谱分类表
  `CREATE TABLE IF NOT EXISTS recipe_categories (
    id INT UNSIGNED NOT NULL AUTO_INCREMENT COMMENT '分类ID',
    name VARCHAR(100) NOT NULL COMMENT '分类名称',
    is_default TINYINT(1) NOT NULL DEFAULT 0 COMMENT '是否默认分类：1是，0否',
    created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP COMMENT '创建时间',
    updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP COMMENT '更新时间',
    PRIMARY KEY (id)
  ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci COMMENT='菜谱分类'`,

  // 菜谱表：图文详情使用 HTML 字符串存储
  `CREATE TABLE IF NOT EXISTS recipes (
    id INT UNSIGNED NOT NULL AUTO_INCREMENT COMMENT '菜谱ID',
    name VARCHAR(150) NOT NULL COMMENT '菜谱名称',
    image VARCHAR(500) NOT NULL DEFAULT '' COMMENT '菜品图片',
    cook_time INT UNSIGNED NOT NULL DEFAULT 0 COMMENT '制作耗时（分钟）',
    calories INT UNSIGNED NOT NULL DEFAULT 0 COMMENT '卡路里（千卡）',
    content MEDIUMTEXT NULL COMMENT '菜谱详细图文（HTML）',
    created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP COMMENT '创建时间',
    updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP COMMENT '更新时间',
    PRIMARY KEY (id),
    KEY idx_recipes_name (name)
  ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci COMMENT='菜谱'`,

  // 菜谱和分类是多对多关系，所以单独用一张关联表
  `CREATE TABLE IF NOT EXISTS recipe_category_relations (
    recipe_id INT UNSIGNED NOT NULL COMMENT '菜谱ID',
    category_id INT UNSIGNED NOT NULL COMMENT '分类ID',
    PRIMARY KEY (recipe_id, category_id),
    KEY idx_relation_category (category_id),
    CONSTRAINT fk_relation_recipe FOREIGN KEY (recipe_id) REFERENCES recipes (id) ON DELETE CASCADE,
    CONSTRAINT fk_relation_category FOREIGN KEY (category_id) REFERENCES recipe_categories (id) ON DELETE CASCADE
  ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci COMMENT='菜谱分类关联'`,

  // 食材清单表：一个菜谱可以有多条食材
  `CREATE TABLE IF NOT EXISTS recipe_ingredients (
    id INT UNSIGNED NOT NULL AUTO_INCREMENT COMMENT '食材ID',
    recipe_id INT UNSIGNED NOT NULL COMMENT '所属菜谱',
    name VARCHAR(100) NOT NULL COMMENT '食材名称',
    amount VARCHAR(100) NOT NULL DEFAULT '' COMMENT '用量',
    sort INT NOT NULL DEFAULT 0 COMMENT '排序值，越小越靠前',
    PRIMARY KEY (id),
    KEY idx_ingredients_recipe (recipe_id),
    CONSTRAINT fk_ingredients_recipe FOREIGN KEY (recipe_id) REFERENCES recipes (id) ON DELETE CASCADE
  ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci COMMENT='菜谱食材清单'`,

  // 用户收藏表：同一个用户不能重复收藏同一道菜
  `CREATE TABLE IF NOT EXISTS user_favorites (
    user_id INT UNSIGNED NOT NULL COMMENT '用户ID',
    recipe_id INT UNSIGNED NOT NULL COMMENT '菜谱ID',
    created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP COMMENT '收藏时间',
    PRIMARY KEY (user_id, recipe_id),
    KEY idx_favorites_recipe (recipe_id),
    CONSTRAINT fk_favorites_user FOREIGN KEY (user_id) REFERENCES users (id) ON DELETE CASCADE,
    CONSTRAINT fk_favorites_recipe FOREIGN KEY (recipe_id) REFERENCES recipes (id) ON DELETE CASCADE
  ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci COMMENT='用户收藏菜谱'`,

  // 埋点事件表：记录谁在什么时候使用了待办、查看了哪道菜谱
  `CREATE TABLE IF NOT EXISTS analytics_events (
    id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT COMMENT '事件ID',
    user_id INT UNSIGNED NULL COMMENT '登录用户ID，游客为空',
    visitor_id VARCHAR(100) NULL COMMENT '游客标识，用于统计未登录用户',
    event_type VARCHAR(50) NOT NULL COMMENT '事件类型：todo_use/recipe_view',
    recipe_id INT UNSIGNED NULL COMMENT '相关菜谱ID',
    created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP COMMENT '发生时间',
    PRIMARY KEY (id),
    KEY idx_events_type_time (event_type, created_at),
    KEY idx_events_user_time (user_id, created_at),
    KEY idx_events_recipe (recipe_id),
    CONSTRAINT fk_events_user FOREIGN KEY (user_id) REFERENCES users (id) ON DELETE SET NULL,
    CONSTRAINT fk_events_recipe FOREIGN KEY (recipe_id) REFERENCES recipes (id) ON DELETE SET NULL
  ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci COMMENT='埋点事件'`,

  `CREATE TABLE IF NOT EXISTS user_feedback (
    id INT UNSIGNED NOT NULL AUTO_INCREMENT COMMENT '反馈ID',
    user_id INT UNSIGNED NOT NULL COMMENT '反馈用户',
    content TEXT NOT NULL COMMENT '反馈内容',
    attachments TEXT NULL COMMENT '附件图片路径JSON数组',
    created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP COMMENT '提交时间',
    PRIMARY KEY (id),
    KEY idx_feedback_user (user_id),
    KEY idx_feedback_created (created_at),
    CONSTRAINT fk_feedback_user FOREIGN KEY (user_id) REFERENCES users (id) ON DELETE CASCADE
  ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci COMMENT='意见反馈'`,

  `CREATE TABLE IF NOT EXISTS menus (
    id INT UNSIGNED NOT NULL AUTO_INCREMENT COMMENT '菜单ID',
    user_id INT UNSIGNED NOT NULL COMMENT '创建用户',
    title VARCHAR(100) NOT NULL DEFAULT '' COMMENT '菜单标题',
    share_token VARCHAR(64) NOT NULL COMMENT '分享令牌',
    created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP COMMENT '创建时间',
    updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP COMMENT '更新时间',
    PRIMARY KEY (id),
    UNIQUE KEY uk_menus_share_token (share_token),
    KEY idx_menus_user (user_id),
    CONSTRAINT fk_menus_user FOREIGN KEY (user_id) REFERENCES users (id) ON DELETE CASCADE
  ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci COMMENT='点菜菜单'`,

  `CREATE TABLE IF NOT EXISTS menu_items (
    id INT UNSIGNED NOT NULL AUTO_INCREMENT COMMENT '菜单项ID',
    menu_id INT UNSIGNED NOT NULL COMMENT '所属菜单',
    recipe_id INT UNSIGNED NULL COMMENT '菜谱ID，菜谱删除后置空',
    recipe_name VARCHAR(150) NOT NULL COMMENT '菜谱名称快照',
    recipe_image VARCHAR(500) NOT NULL DEFAULT '' COMMENT '菜谱图片快照',
    sort INT NOT NULL DEFAULT 0 COMMENT '排序值',
    PRIMARY KEY (id),
    KEY idx_menu_items_menu (menu_id),
    KEY idx_menu_items_recipe (recipe_id),
    CONSTRAINT fk_menu_items_menu FOREIGN KEY (menu_id) REFERENCES menus (id) ON DELETE CASCADE,
    CONSTRAINT fk_menu_items_recipe FOREIGN KEY (recipe_id) REFERENCES recipes (id) ON DELETE SET NULL
  ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci COMMENT='菜单菜品'`,

  `CREATE TABLE IF NOT EXISTS menu_share_records (
    id INT UNSIGNED NOT NULL AUTO_INCREMENT COMMENT '分享记录ID',
    user_id INT UNSIGNED NOT NULL COMMENT '分享用户',
    menu_id INT UNSIGNED NOT NULL COMMENT '菜单ID',
    share_date DATE NOT NULL COMMENT '分享日期',
    type ENUM('free','ad') NOT NULL COMMENT '分享类型',
    created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP COMMENT '分享时间',
    PRIMARY KEY (id),
    KEY idx_share_user_date (user_id, share_date),
    KEY idx_share_menu (menu_id),
    CONSTRAINT fk_share_user FOREIGN KEY (user_id) REFERENCES users (id) ON DELETE CASCADE,
    CONSTRAINT fk_share_menu FOREIGN KEY (menu_id) REFERENCES menus (id) ON DELETE CASCADE
  ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci COMMENT='菜单分享记录'`,

  `CREATE TABLE IF NOT EXISTS app_versions (
    id INT UNSIGNED NOT NULL AUTO_INCREMENT COMMENT '版本ID',
    version VARCHAR(30) NOT NULL COMMENT '版本号',
    content TEXT NOT NULL COMMENT '版本文本',
    created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP COMMENT '创建时间',
    updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP COMMENT '更新时间',
    PRIMARY KEY (id),
    UNIQUE KEY uk_app_versions_version (version)
  ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci COMMENT='版本更新'`
]

// 检查数据库名，防止拼接到 SQL 时出现意外字符
function assertSafeDatabaseName(name) {
  if (!/^[A-Za-z0-9_]+$/.test(name)) {
    throw new Error(`数据库名不合法：${name}`)
  }
}

// 确保分类存在，返回“分类名称 -> 分类ID”的映射
async function ensureCategories(names) {
  const result = new Map()
  for (const name of names) {
    const existing = await pool.execute(
      'SELECT id FROM recipe_categories WHERE name = ? LIMIT 1',
      [name]
    )
    if (existing[0].length > 0) {
      result.set(name, existing[0][0].id)
      continue
    }
    const inserted = await pool.execute(
      'INSERT INTO recipe_categories (name, is_default) VALUES (?, 0)',
      [name]
    )
    result.set(name, inserted[0].insertId)
  }
  return result
}

// 首次启动时写入几道示例菜谱，方便直接看到客户端和后台效果
async function seedDemoRecipes() {
  const [countRows] = await pool.execute('SELECT COUNT(*) AS total FROM recipes')
  if (Number(countRows[0].total) > 0) return

  const categoryMap = await ensureCategories(['家常菜', '减脂餐', '早餐'])

  const recipes = [
    {
      name: '番茄炒蛋',
      image: '/uploads/seed/tomato-egg.png',
      cookTime: 15,
      calories: 220,
      categoryNames: ['家常菜', '早餐'],
      ingredients: [
        { name: '番茄', amount: '2 个' },
        { name: '鸡蛋', amount: '3 个' },
        { name: '盐', amount: '适量' },
        { name: '白糖', amount: '1 小勺' },
        { name: '食用油', amount: '适量' }
      ],
      content:
        '<h3>准备食材</h3><p>番茄洗净切块，鸡蛋打散备用。</p>' +
        '<h3>制作步骤</h3><ol><li>热锅倒油，先把鸡蛋炒至凝固后盛出。</li>' +
        '<li>锅中留少许油，放入番茄翻炒出汁。</li>' +
        '<li>加入盐和白糖调味，倒回鸡蛋翻炒均匀即可。</li></ol>' +
        '<p>小贴士：番茄先炒出汁，味道会更浓郁。</p>'
    },
    {
      name: '鸡胸肉沙拉',
      image: '/uploads/seed/chicken-salad.png',
      cookTime: 20,
      calories: 320,
      categoryNames: ['减脂餐'],
      ingredients: [
        { name: '鸡胸肉', amount: '200g' },
        { name: '生菜', amount: '100g' },
        { name: '小番茄', amount: '8 个' },
        { name: '橄榄油', amount: '1 勺' },
        { name: '黑胡椒', amount: '适量' }
      ],
      content:
        '<h3>准备食材</h3><p>鸡胸肉切块，用黑胡椒和少许盐腌制 10 分钟。</p>' +
        '<h3>制作步骤</h3><ol><li>平底锅刷少量橄榄油，把鸡胸肉煎熟。</li>' +
        '<li>生菜洗净铺底，放入小番茄和鸡胸肉。</li>' +
        '<li>淋上橄榄油或喜欢的低脂沙拉汁即可。</li></ol>' +
        '<p>小贴士：鸡胸肉不要煎太久，避免口感变柴。</p>'
    },
    {
      name: '牛奶燕麦粥',
      image: '/uploads/seed/oatmeal.png',
      cookTime: 10,
      calories: 260,
      categoryNames: ['早餐', '减脂餐'],
      ingredients: [
        { name: '燕麦片', amount: '50g' },
        { name: '牛奶', amount: '250ml' },
        { name: '香蕉', amount: '半根' },
        { name: '蓝莓', amount: '少许' }
      ],
      content:
        '<h3>准备食材</h3><p>准备好燕麦片、牛奶和喜欢的水果。</p>' +
        '<h3>制作步骤</h3><ol><li>牛奶倒入锅中，小火加热。</li>' +
        '<li>加入燕麦片，边煮边搅拌 3-5 分钟。</li>' +
        '<li>盛出后放上香蕉片和蓝莓即可。</li></ol>' +
        '<p>小贴士：喜欢浓稠口感可以少放一点牛奶。</p>'
    },
    {
      name: '红烧牛肉',
      image: '/uploads/seed/braised-beef.png',
      cookTime: 90,
      calories: 480,
      categoryNames: ['家常菜'],
      ingredients: [
        { name: '牛腩', amount: '500g' },
        { name: '土豆', amount: '1 个' },
        { name: '胡萝卜', amount: '1 根' },
        { name: '生抽', amount: '2 勺' },
        { name: '老抽', amount: '1 勺' },
        { name: '八角', amount: '2 个' }
      ],
      content:
        '<h3>准备食材</h3><p>牛腩切块焯水，土豆和胡萝卜切滚刀块。</p>' +
        '<h3>制作步骤</h3><ol><li>锅中放油，下牛腩翻炒上色。</li>' +
        '<li>加入生抽、老抽和八角，倒入热水没过牛肉。</li>' +
        '<li>小火炖 60 分钟后加入土豆和胡萝卜，再炖 20 分钟。</li></ol>' +
        '<p>小贴士：加热水炖煮，牛肉口感更软烂。</p>'
    }
  ]

  for (const recipe of recipes) {
    const [inserted] = await pool.execute(
      `INSERT INTO recipes (name, image, cook_time, calories, content)
       VALUES (?, ?, ?, ?, ?)`,
      [recipe.name, recipe.image, recipe.cookTime, recipe.calories, recipe.content]
    )
    const recipeId = inserted.insertId

    for (const categoryName of recipe.categoryNames) {
      const categoryId = categoryMap.get(categoryName)
      if (categoryId) {
        await pool.execute(
          'INSERT IGNORE INTO recipe_category_relations (recipe_id, category_id) VALUES (?, ?)',
          [recipeId, categoryId]
        )
      }
    }

    for (let index = 0; index < recipe.ingredients.length; index++) {
      const ingredient = recipe.ingredients[index]
      await pool.execute(
        `INSERT INTO recipe_ingredients (recipe_id, name, amount, sort)
         VALUES (?, ?, ?, ?)`,
        [recipeId, ingredient.name, ingredient.amount, index]
      )
    }
  }

  console.log(`[数据库] 已写入 ${recipes.length} 道示例菜谱`)
}

// 首次启动时写入一条版本更新记录，保证客户端首页通知栏有内容
async function seedDefaultVersion() {
  const [rows] = await pool.execute('SELECT COUNT(*) AS total FROM app_versions')
  if (Number(rows[0].total) > 0) return

  await pool.execute(
    'INSERT INTO app_versions (version, content) VALUES (?, ?)',
    [
      '1.0.2',
      '新增骨架屏、意见反馈、菜谱搜索、点菜菜单与分享、今日买菜清单、版本更新等功能。'
    ]
  )
  console.log('[数据库] 已创建默认版本记录：1.0.2')
}

// 写入默认数据：管理员账号、默认菜谱分类、示例菜谱
// 注意：不预设任何埋点数据，后台统计全部来自用户真实使用。
async function seedBaseData() {
  // 1. 默认管理员
  const [admins] = await pool.execute(
    'SELECT id FROM admin_users WHERE username = ? LIMIT 1',
    [config.admin.username]
  )
  if (admins.length === 0) {
    // bcrypt 会把密码变成不可逆的哈希值，数据库里不保存明文密码
    const passwordHash = await bcrypt.hash(config.admin.password, 10)
    await pool.execute(
      'INSERT INTO admin_users (username, password_hash) VALUES (?, ?)',
      [config.admin.username, passwordHash]
    )
    console.log(`[数据库] 已创建默认管理员：${config.admin.username}`)
  }

  // 2. “默认”分类，客户端不展示空分类，但它是删除其他分类时的兜底分类
  const [defaultCategories] = await pool.execute(
    'SELECT id FROM recipe_categories WHERE is_default = 1 LIMIT 1'
  )
  if (defaultCategories.length === 0) {
    await pool.execute(
      'INSERT INTO recipe_categories (name, is_default) VALUES (?, 1)',
      ['默认']
    )
    console.log('[数据库] 已创建默认菜谱分类：默认')
  }

  // 3. 示例菜谱（只在菜谱表为空时写入）
  await seedDemoRecipes()

  // 4. 默认版本更新记录（只在版本表为空时写入）
  await seedDefaultVersion()
}

// 初始化数据库：建库 -> 建表 -> 写默认数据
async function initPool() {
  if (pool) return pool

  const { database, ...connectionOptions } = config.db
  assertSafeDatabaseName(database)

  // 先不指定数据库连接，因为数据库可能还不存在
  const bootstrapConnection = await mysql.createConnection({
    ...connectionOptions,
    charset: 'utf8mb4'
  })
  await bootstrapConnection.query(
    `CREATE DATABASE IF NOT EXISTS \`${database}\`
     CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci`
  )
  await bootstrapConnection.end()

  // 再创建带数据库名的连接池
  pool = mysql.createPool({
    ...connectionOptions,
    database,
    charset: 'utf8mb4',
    waitForConnections: true,
    connectionLimit: config.db.connectionLimit,
    queueLimit: 0,
    timezone: 'local'
  })

  // 逐条建表，避免依赖 multipleStatements 配置
  for (const sql of TABLE_STATEMENTS) {
    await pool.query(sql)
  }

  // 老库补字段：CREATE TABLE IF NOT EXISTS 不会给已存在的表加列
  await ensureColumn('notes', 'title', "VARCHAR(200) NOT NULL DEFAULT '' COMMENT '便签标题' AFTER user_id")
  await ensureColumn(
    'notes',
    'content_html',
    "MEDIUMTEXT NULL COMMENT '便签正文富文本' AFTER content"
  )
  await ensureColumn(
    'notes',
    'color',
    "VARCHAR(20) NOT NULL DEFAULT 'black' COMMENT '文本颜色' AFTER content_html"
  )
  await ensureColumn('notes', 'bold', "TINYINT(1) NOT NULL DEFAULT 0 COMMENT '是否加粗' AFTER color")

  await seedBaseData()
  console.log(`[数据库] 连接成功：${database}`)
  return pool
}

// 幂等补列：字段不存在时才 ALTER，避免每次启动都改表
async function ensureColumn(table, column, definition) {
  const [rows] = await pool.query(
    `SELECT COUNT(*) AS total
     FROM information_schema.COLUMNS
     WHERE TABLE_SCHEMA = ? AND TABLE_NAME = ? AND COLUMN_NAME = ?`,
    [config.db.database, table, column]
  )

  if (Number(rows[0].total) > 0) return

  await pool.query(`ALTER TABLE \`${table}\` ADD COLUMN \`${column}\` ${definition}`)
  console.log(`[数据库] 已补充字段：${table}.${column}`)
}

// 查询辅助函数：返回多行数据
async function query(sql, params = []) {
  if (!pool) throw new Error('数据库尚未初始化')
  const [rows] = await pool.execute(sql, params)
  return rows
}

// 查询单行数据，没有则返回 null
async function queryOne(sql, params = []) {
  const rows = await query(sql, params)
  return rows[0] || null
}

// 执行新增/修改/删除，返回 mysql2 的结果对象
async function execute(sql, params = []) {
  if (!pool) throw new Error('数据库尚未初始化')
  const [result] = await pool.execute(sql, params)
  return result
}

// 查询辅助函数：适合拼接 IN (?, ?, ?) 这类动态 SQL
async function rawQuery(sql, params = []) {
  if (!pool) throw new Error('数据库尚未初始化')
  const [rows] = await pool.query(sql, params)
  return rows
}

// 获取底层连接池（事务等高级场景使用）
function getPool() {
  if (!pool) throw new Error('数据库尚未初始化')
  return pool
}

// 优雅关闭连接池
async function closePool() {
  if (pool) {
    await pool.end()
    pool = null
  }
}

module.exports = {
  initPool,
  query,
  queryOne,
  execute,
  rawQuery,
  getPool,
  closePool
}
