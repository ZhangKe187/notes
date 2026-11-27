<template>
  <div class="login-page">
    <div class="login-card">
      <div class="brand">
        <div class="brand-icon">
          <el-icon :size="28"><Notebook /></el-icon>
        </div>
        <div>
          <h1>小张便签</h1>
          <p>待办清单 · 菜谱管理</p>
        </div>
      </div>

      <div class="welcome">欢迎回来</div>
      <p class="welcome-tip">登录后可管理菜谱、用户和查看运营数据</p>

      <el-form
        ref="formRef"
        :model="form"
        :rules="rules"
        label-position="top"
        @keyup.enter="handleLogin"
      >
        <el-form-item label="账号" prop="username">
          <el-input
            v-model="form.username"
            size="large"
            placeholder="请输入后台账号"
            :prefix-icon="User"
            clearable
          />
        </el-form-item>

        <el-form-item label="密码" prop="password">
          <el-input
            v-model="form.password"
            size="large"
            type="password"
            placeholder="请输入密码"
            :prefix-icon="Lock"
            show-password
          />
        </el-form-item>

        <el-button
          type="primary"
          size="large"
          class="login-button"
          :loading="loading"
          @click="handleLogin"
        >
          登 录
        </el-button>
      </el-form>

      <div class="login-hint">默认账号：admin</div>
    </div>

    <div class="login-footer">小张便签后台管理系统</div>
  </div>
</template>

<script setup>
import { reactive, ref } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { ElMessage } from 'element-plus'
import { Notebook, User, Lock } from '@element-plus/icons-vue'
import { login } from '../api'
import { setToken, setAdminName } from '../utils/auth'

const router = useRouter()
const route = useRoute()
const formRef = ref(null)
const loading = ref(false)

const form = reactive({
  username: 'admin',
  password: ''
})

const rules = {
  username: [{ required: true, message: '请输入账号', trigger: 'blur' }],
  password: [{ required: true, message: '请输入密码', trigger: 'blur' }]
}

async function handleLogin() {
  if (!formRef.value || loading.value) return

  const valid = await formRef.value.validate().catch(() => false)
  if (!valid) return

  loading.value = true

  try {
    const data = await login({
      username: form.username.trim(),
      password: form.password
    })

    setToken(data.token)
    setAdminName(data.admin.username)
    ElMessage.success('登录成功')

    const redirect = typeof route.query.redirect === 'string' ? route.query.redirect : ''
    router.replace(redirect && redirect.startsWith('/') ? redirect : '/dashboard')
  } catch (error) {
    // 错误提示已经由 axios 拦截器统一处理
  } finally {
    loading.value = false
  }
}
</script>

<style scoped>
.login-page {
  position: relative;
  display: flex;
  align-items: center;
  justify-content: center;
  min-height: 100vh;
  padding: 24px;
  overflow: hidden;
  background: linear-gradient(135deg, #0f172a 0%, #3b2410 50%, #7c3f0a 100%);
}

.login-page::before,
.login-page::after {
  position: absolute;
  content: '';
  border-radius: 50%;
  filter: blur(2px);
  opacity: 0.55;
}

.login-page::before {
  top: -160px;
  right: -120px;
  width: 420px;
  height: 420px;
  background: radial-gradient(circle, rgba(250, 156, 43, 0.5), transparent 68%);
}

.login-page::after {
  bottom: -180px;
  left: -140px;
  width: 460px;
  height: 460px;
  background: radial-gradient(circle, rgba(251, 191, 36, 0.42), transparent 68%);
}

.login-card {
  position: relative;
  z-index: 1;
  width: 420px;
  max-width: 100%;
  padding: 38px 36px 30px;
  background: rgba(255, 255, 255, 0.97);
  border: 1px solid rgba(255, 255, 255, 0.6);
  border-radius: 22px;
  box-shadow: 0 28px 70px rgba(2, 6, 23, 0.38);
}

.brand {
  display: flex;
  gap: 14px;
  align-items: center;
}

.brand-icon {
  display: flex;
  align-items: center;
  justify-content: center;
  width: 54px;
  height: 54px;
  color: #fff;
  background: linear-gradient(135deg, #FA9C2B, #E8820C);
  border-radius: 16px;
  box-shadow: 0 10px 20px rgba(250, 156, 43, 0.32);
}

.brand h1 {
  margin: 0;
  font-size: 24px;
  font-weight: 700;
  color: #0f172a;
  letter-spacing: 1px;
}

.brand p {
  margin: 5px 0 0;
  font-size: 13px;
  color: #64748b;
  letter-spacing: 1px;
}

.welcome {
  margin-top: 30px;
  font-size: 22px;
  font-weight: 600;
  color: #1e293b;
}

.welcome-tip {
  margin: 8px 0 24px;
  font-size: 13px;
  color: #94a3b8;
}

.login-button {
  width: 100%;
  height: 46px;
  margin-top: 6px;
  font-size: 16px;
  letter-spacing: 4px;
  border-radius: 10px;
  background: linear-gradient(135deg, #FA9C2B, #E8820C);
  border: none;
}

.login-button:hover {
  opacity: 0.92;
}

.login-hint {
  margin-top: 18px;
  font-size: 12px;
  color: #94a3b8;
  text-align: center;
}

.login-footer {
  position: absolute;
  bottom: 26px;
  z-index: 1;
  font-size: 12px;
  color: rgba(255, 255, 255, 0.55);
  letter-spacing: 2px;
}

:deep(.el-form-item__label) {
  font-size: 13px;
  color: #475569;
}

:deep(.el-input__wrapper) {
  border-radius: 10px;
}

@media (max-width: 480px) {
  .login-card {
    padding: 30px 22px 24px;
  }

  .login-footer {
    display: none;
  }
}
</style>
