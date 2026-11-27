import { createRouter, createWebHistory } from 'vue-router'
import { getToken } from '../utils/auth'
import Login from '../views/Login.vue'
import AdminLayout from '../layout/index.vue'

const routes = [
  {
    path: '/login',
    name: 'Login',
    component: Login,
    meta: { title: '登录', public: true }
  },
  {
    path: '/',
    component: AdminLayout,
    redirect: '/dashboard',
    children: [
      {
        path: 'dashboard',
        name: 'Dashboard',
        component: () => import('../views/Dashboard.vue'),
        meta: { title: '数据概览' }
      },
      {
        path: 'recipes',
        redirect: '/recipes/list'
      },
      {
        path: 'recipes/categories',
        name: 'CategoryManage',
        component: () => import('../views/CategoryManage.vue'),
        meta: { title: '菜谱分类' }
      },
      {
        path: 'recipes/list',
        name: 'RecipeList',
        component: () => import('../views/RecipeList.vue'),
        meta: { title: '菜谱列表' }
      },
      {
        path: 'recipes/create',
        name: 'RecipeCreate',
        component: () => import('../views/RecipeEdit.vue'),
        meta: { title: '新增菜谱' }
      },
      {
        path: 'recipes/edit/:id',
        name: 'RecipeEdit',
        component: () => import('../views/RecipeEdit.vue'),
        meta: { title: '编辑菜谱' }
      },
      {
        path: 'users',
        name: 'UserManage',
        component: () => import('../views/UserManage.vue'),
        meta: { title: '用户管理' }
      },
      {
        path: 'feedback',
        name: 'FeedbackManage',
        component: () => import('../views/FeedbackManage.vue'),
        meta: { title: '意见反馈' }
      },
      {
        path: 'menus',
        name: 'MenuManage',
        component: () => import('../views/MenuManage.vue'),
        meta: { title: '我的菜单' }
      },
      {
        path: 'versions',
        name: 'VersionManage',
        component: () => import('../views/VersionManage.vue'),
        meta: { title: '版本更新' }
      }
    ]
  },
  {
    path: '/:pathMatch(.*)*',
    redirect: '/dashboard'
  }
]

const router = createRouter({
  history: createWebHistory(),
  routes,
  scrollBehavior() {
    return { top: 0 }
  }
})

// 路由守卫：没有登录令牌时只能访问登录页
router.beforeEach((to) => {
  document.title = to.meta.title ? `${to.meta.title} - 小张便签后台` : '小张便签后台'

  if (to.meta.public) {
    if (to.path === '/login' && getToken()) {
      return '/dashboard'
    }
    return true
  }

  if (!getToken()) {
    return {
      path: '/login',
      query: { redirect: to.fullPath }
    }
  }

  return true
})

export default router
