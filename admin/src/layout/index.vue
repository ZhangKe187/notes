<template>
  <el-container class="admin-layout">
    <el-aside :width="collapsed ? '72px' : '220px'" class="sidebar">
      <div class="logo" @click="router.push('/dashboard')">
        <div class="logo-icon">
          <el-icon :size="22"><Notebook /></el-icon>
        </div>
        <span v-show="!collapsed" class="logo-text">小张便签</span>
      </div>

      <el-menu
        :default-active="activeMenu"
        :collapse="collapsed"
        :collapse-transition="false"
        router
        class="sidebar-menu"
      >
        <el-menu-item index="/dashboard">
          <el-icon><DataLine /></el-icon>
          <template #title>数据概览</template>
        </el-menu-item>
        <el-sub-menu index="/recipes" popper-class="sidebar-popper">
          <template #title>
            <el-icon><Food /></el-icon>
            <span>菜谱管理</span>
          </template>
          <el-menu-item index="/recipes/categories">
            <el-icon><FolderOpened /></el-icon>
            <template #title>菜谱分类</template>
          </el-menu-item>
          <el-menu-item index="/recipes/list">
            <el-icon><List /></el-icon>
            <template #title>菜谱列表</template>
          </el-menu-item>
        </el-sub-menu>
        <el-menu-item index="/users">
          <el-icon><UserFilled /></el-icon>
          <template #title>用户管理</template>
        </el-menu-item>
        <el-menu-item index="/feedback">
          <el-icon><ChatDotRound /></el-icon>
          <template #title>意见反馈</template>
        </el-menu-item>
        <el-menu-item index="/menus">
          <el-icon><List /></el-icon>
          <template #title>我的菜单</template>
        </el-menu-item>
        <el-menu-item index="/versions">
          <el-icon><InfoFilled /></el-icon>
          <template #title>版本更新</template>
        </el-menu-item>
      </el-menu>

      <div v-show="!collapsed" class="sidebar-footer">小张便签 · 后台管理</div>
    </el-aside>

    <el-container class="right-container">
      <el-header class="header">
        <div class="header-left">
          <el-button text class="collapse-btn" @click="collapsed = !collapsed">
            <el-icon :size="20">
              <Expand v-if="collapsed" />
              <Fold v-else />
            </el-icon>
          </el-button>
          <span class="page-title">{{ route.meta.title || '后台管理' }}</span>
        </div>

        <el-dropdown trigger="click" @command="handleCommand">
          <div class="admin-entry">
            <el-avatar :size="32" class="admin-avatar">{{ adminInitial }}</el-avatar>
            <span class="admin-name">{{ adminName }}</span>
            <el-icon class="arrow"><ArrowDown /></el-icon>
          </div>
          <template #dropdown>
            <el-dropdown-menu>
              <el-dropdown-item command="logout">退出登录</el-dropdown-item>
            </el-dropdown-menu>
          </template>
        </el-dropdown>
      </el-header>

      <el-main class="main">
        <router-view />
      </el-main>
    </el-container>
  </el-container>
</template>

<script setup>
import { computed, onMounted, ref } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { ElMessage, ElMessageBox } from 'element-plus'
import {
  ArrowDown,
  ChatDotRound,
  DataLine,
  Expand,
  Fold,
  FolderOpened,
  Food,
  InfoFilled,
  List,
  Notebook,
  UserFilled
} from '@element-plus/icons-vue'
import { getAdminMe } from '../api'
import { clearAuth, getAdminName, setAdminName } from '../utils/auth'

const route = useRoute()
const router = useRouter()
const collapsed = ref(false)
const adminName = ref(getAdminName() || '管理员')

const activeMenu = computed(() => {
  // 新增/编辑菜谱时，左侧菜单仍然高亮“菜谱列表”
  if (route.path.startsWith('/recipes/edit') || route.path.startsWith('/recipes/create')) {
    return '/recipes/list'
  }
  return route.path
})
const adminInitial = computed(() => adminName.value.slice(0, 1) || '管')

onMounted(async () => {
  try {
    const data = await getAdminMe()
    adminName.value = data.username
    setAdminName(data.username)
  } catch (error) {
    // 登录过期时 axios 拦截器会自动跳回登录页
  }
})

async function handleCommand(command) {
  if (command !== 'logout') return

  try {
    await ElMessageBox.confirm('确定要退出登录吗？', '提示', {
      confirmButtonText: '退出',
      cancelButtonText: '取消',
      type: 'warning'
    })

    clearAuth()
    ElMessage.success('已退出登录')
    router.replace('/login')
  } catch (error) {
    // 用户点击取消，不做处理
  }
}
</script>

<style scoped>
.admin-layout {
  height: 100vh;
  overflow: hidden;
}

.sidebar {
  display: flex;
  flex-direction: column;
  overflow: hidden;
  background: linear-gradient(180deg, #111827 0%, #0f172a 55%, #0b1220 100%);
  transition: width 0.22s ease;
}

.logo {
  display: flex;
  flex-shrink: 0;
  gap: 12px;
  align-items: center;
  height: 64px;
  padding: 0 20px;
  overflow: hidden;
  cursor: pointer;
  border-bottom: 1px solid rgba(255, 255, 255, 0.07);
}

.logo-icon {
  display: flex;
  flex-shrink: 0;
  align-items: center;
  justify-content: center;
  width: 36px;
  height: 36px;
  color: #fff;
  background: linear-gradient(135deg, #FA9C2B, #E8820C);
  border-radius: 10px;
}

.logo-text {
  font-size: 18px;
  font-weight: 700;
  color: #f8fafc;
  letter-spacing: 1px;
  white-space: nowrap;
}

.sidebar-menu {
  flex: 1;
  padding-top: 12px;
  overflow-x: hidden;
  background: transparent;
  border-right: none;
}

:deep(.sidebar-menu .el-menu-item) {
  height: 46px;
  margin: 6px 10px;
  color: #cbd5e1;
  border-radius: 10px;
}

:deep(.sidebar-menu .el-menu-item:hover) {
  color: #fff;
  background: rgba(255, 255, 255, 0.08);
}

:deep(.sidebar-menu .el-menu-item.is-active) {
  color: #fff;
  background: linear-gradient(135deg, #FA9C2B, #E8820C);
  box-shadow: 0 8px 18px rgba(250, 156, 43, 0.35);
}

:deep(.sidebar-menu .el-sub-menu__title) {
  height: 46px;
  margin: 6px 10px;
  color: #cbd5e1;
  border-radius: 10px;
}

:deep(.sidebar-menu .el-sub-menu__title:hover) {
  color: #fff;
  background: rgba(255, 255, 255, 0.08);
}

:deep(.sidebar-menu .el-sub-menu.is-active > .el-sub-menu__title) {
  color: #fff;
}

:deep(.sidebar-menu .el-sub-menu .el-menu) {
  background: transparent;
}

:deep(.sidebar-menu .el-sub-menu .el-menu-item) {
  min-width: auto;
  padding-left: 46px !important;
}

:deep(.sidebar-menu.el-menu--collapse .el-menu-item),
:deep(.sidebar-menu.el-menu--collapse .el-sub-menu__title) {
  margin: 6px;
}

.sidebar-footer {
  flex-shrink: 0;
  padding: 16px 20px;
  font-size: 12px;
  color: rgba(255, 255, 255, 0.35);
  white-space: nowrap;
}

.right-container {
  min-width: 0;
}

.header {
  display: flex;
  flex-shrink: 0;
  align-items: center;
  justify-content: space-between;
  height: 64px;
  padding: 0 22px;
  background: #fff;
  border-bottom: 1px solid #eef1f6;
}

.header-left {
  display: flex;
  gap: 8px;
  align-items: center;
}

.collapse-btn {
  color: #64748b;
}

.page-title {
  font-size: 17px;
  font-weight: 600;
  color: #1e293b;
}

.admin-entry {
  display: flex;
  gap: 8px;
  align-items: center;
  padding: 6px 10px;
  cursor: pointer;
  border-radius: 10px;
  transition: background 0.2s;
}

.admin-entry:hover {
  background: #f8fafc;
}

.admin-avatar {
  font-size: 14px;
  font-weight: 600;
  color: #fff;
  background: linear-gradient(135deg, #FA9C2B, #E8820C);
}

.admin-name {
  font-size: 14px;
  color: #334155;
}

.arrow {
  color: #94a3b8;
}

.main {
  padding: 22px;
  overflow-y: auto;
  background: #f5f7fa;
}

@media (max-width: 768px) {
  .admin-name {
    display: none;
  }

  .main {
    padding: 14px;
  }
}
</style>
