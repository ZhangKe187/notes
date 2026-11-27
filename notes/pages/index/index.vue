<template>
	<view class="page">
		<!-- 游客状态：引导登录 -->
		<view v-if="!loggedIn" class="guest-wrap">
			<view class="guest-icon">
				<u-icon name="list" size="64" color="#E8820C"></u-icon>
			</view>
			<view class="guest-title">登录后记录你的待办</view>
			<view class="guest-desc">家务、健身、缴费，一件件完成更轻松</view>
			<view class="primary-btn" @click="goLogin">去登录</view>
		</view>

		<!-- 登录后的待办内容 -->
		<block v-else>
			<view class="add-card">
				<input
					v-model="newContent"
					class="add-input"
					placeholder="添加待办，例如：买菜、缴费"
					placeholder-class="add-placeholder"
					confirm-type="done"
					maxlength="500"
					@confirm="handleAdd"
				/>
				<view class="add-button" :class="{ disabled: !canAdd }" @click="handleAdd">
					<u-icon name="plus" color="#ffffff" size="18"></u-icon>
				</view>
			</view>

			<view v-if="loading" class="skeleton-list">
				<view v-for="item in 3" :key="item" class="skeleton-card">
					<u-skeleton :loading="true" :rows="1" title></u-skeleton>
				</view>
			</view>

			<view v-if="!loading && todos.length === 0" class="empty-wrap">
				<u-empty text="还没有待办" mode="list" marginTop="60"></u-empty>
				<view class="empty-tip">在上面输入框记录第一件事吧</view>
			</view>

			<!-- 进行中 -->
			<view v-if="!loading && activeTodos.length > 0" class="section">
				<view class="section-head">
					<view class="section-title">进行中</view>
					<view class="section-count">{{ activeTodos.length }}</view>
				</view>

				<view class="todo-card">
					<u-swipe-action>
						<u-swipe-action-item
							v-for="(item, index) in activeTodos"
							:key="item.id"
							:name="item.id"
							:options="swipeOptions"
							@click="onSwipeClick"
						>
							<view class="todo-item" :class="{ 'is-last': index === activeTodos.length - 1 }">
								<view class="check-box" @click="toggleStatus(item)"></view>
								<view class="todo-main" @click="openEdit(item)">
									<view class="todo-content">{{ item.content }}</view>
								</view>
							</view>
						</u-swipe-action-item>
					</u-swipe-action>
				</view>
			</view>

			<!-- 已完成 -->
			<view v-if="!loading && doneTodos.length > 0" class="section">
				<view class="section-head">
					<view class="section-title">已完成</view>
					<view class="section-count done-count">{{ doneTodos.length }}</view>
				</view>

				<view class="todo-card">
					<u-swipe-action>
						<u-swipe-action-item
							v-for="(item, index) in doneTodos"
							:key="item.id"
							:name="item.id"
							:options="swipeOptions"
							@click="onSwipeClick"
						>
							<view class="todo-item" :class="{ 'is-last': index === doneTodos.length - 1 }">
								<view class="check-box checked" @click="toggleStatus(item)">
									<u-icon name="checkmark" size="13" color="#ffffff"></u-icon>
								</view>
								<view class="todo-main" @click="openEdit(item)">
									<view class="todo-content done-content">{{ item.content }}</view>
								</view>
							</view>
						</u-swipe-action-item>
					</u-swipe-action>
				</view>
			</view>
		</block>

		<!-- 编辑待办弹窗 -->
		<view v-if="editVisible" class="dialog-mask" @click="closeEdit">
			<view class="dialog" @click.stop>
				<view class="dialog-title">编辑待办</view>
				<textarea
					v-model="editContent"
					class="dialog-input"
					maxlength="500"
					auto-height
					focus
					placeholder="请输入待办内容"
				></textarea>
				<view class="dialog-actions">
					<view class="dialog-btn cancel" @click="closeEdit">取消</view>
					<view class="dialog-btn confirm" @click="saveEdit">保存</view>
				</view>
			</view>
		</view>
	</view>
</template>

<script>
	import { isLoggedIn, getUser } from '@/common/auth.js'

	export default {
		data() {
			return {
				loggedIn: false,
				user: null,
				todos: [],
				loading: false,
				adding: false,
				newContent: '',
				editVisible: false,
				editingId: null,
				editContent: '',
				swipeOptions: [
					{
						text: '删除',
						icon: 'trash',
						iconSize: 17,
						style: {
							backgroundColor: '#f56c6c',
							color: '#ffffff',
							fontSize: '15px'
						}
					}
				]
			}
		},
		computed: {
			activeTodos() {
				return this.todos.filter(item => item.status === 'active')
			},
			doneTodos() {
				return this.todos.filter(item => item.status === 'done')
			},
			canAdd() {
				return Boolean(this.newContent.trim()) && !this.adding
			}
		},
		onShow() {
			this.checkLogin()

			if (this.loggedIn) {
				this.loadTodos()
			} else {
				this.todos = []
			}
		},
		onPullDownRefresh() {
			if (!this.loggedIn) {
				uni.stopPullDownRefresh()
				return
			}

			this.loadTodos().finally(() => {
				uni.stopPullDownRefresh()
			})
		},
		methods: {
			checkLogin() {
				this.loggedIn = isLoggedIn()
				this.user = getUser()

				if (!this.loggedIn) {
					this.todos = []
				}
			},
			loadTodos() {
				this.loading = true

				return this.$api
					.getTodos()
					.then((list) => {
						this.todos = list || []
					})
					.catch((error) => {
						if (error.statusCode === 401) {
							this.loggedIn = false
							this.todos = []
						}
					})
					.finally(() => {
						this.loading = false
					})
			},
			goLogin() {
				uni.navigateTo({
					url: '/pages/login/index'
				})
			},
			async handleAdd() {
				const content = this.newContent.trim()

				if (!content || this.adding) return

				this.adding = true

				try {
					await this.$api.addTodo(content)
					this.newContent = ''
					uni.showToast({ title: '已添加', icon: 'success' })
					await this.loadTodos()
				} catch (error) {
					// 错误提示已在请求封装里统一处理
				} finally {
					this.adding = false
				}
			},
			async toggleStatus(item) {
				const oldStatus = item.status
				const nextStatus = oldStatus === 'active' ? 'done' : 'active'

				// 先改界面，失败再改回来，操作更顺手
				item.status = nextStatus

				try {
					await this.$api.updateTodo(item.id, { status: nextStatus })
				} catch (error) {
					item.status = oldStatus
				}
			},
			openEdit(item) {
				this.editingId = item.id
				this.editContent = item.content
				this.editVisible = true
			},
			closeEdit() {
				this.editVisible = false
				this.editingId = null
				this.editContent = ''
			},
			async saveEdit() {
				const content = this.editContent.trim()

				if (!content) {
					uni.showToast({ title: '待办内容不能为空', icon: 'none' })
					return
				}

				try {
					await this.$api.updateTodo(this.editingId, { content })
					uni.showToast({ title: '已保存', icon: 'success' })
					this.closeEdit()
					await this.loadTodos()
				} catch (error) {
					// 错误提示已在请求封装里统一处理
				}
			},
			onSwipeClick({ index, name }) {
				// 目前右侧只有一个“删除”按钮
				if (index !== 0) return

				const item = this.todos.find((todo) => todo.id === Number(name))
				if (item) this.confirmDelete(item)
			},
			confirmDelete(item) {
				uni.showModal({
					title: '删除待办',
					content: `确定删除“${item.content}”吗？`,
					confirmColor: '#f56c6c',
					success: async (res) => {
						if (!res.confirm) return

						try {
							await this.$api.deleteTodo(item.id)
							this.todos = this.todos.filter(todo => todo.id !== item.id)
							uni.showToast({ title: '已删除', icon: 'success' })
						} catch (error) {
							// 错误提示已在请求封装里统一处理
						}
					}
				})
			}
		}
	}
</script>

<style scoped lang="scss">
	.page {
		min-height: 100vh;
		padding: 24rpx;
		box-sizing: border-box;
		background-color: #f5f7fa;
	}

	.skeleton-card {
		padding: 26rpx 24rpx;
		margin-bottom: 16rpx;
		background-color: #ffffff;
		border-radius: 24rpx;
	}

	/* 游客引导 */
	.guest-wrap {
		display: flex;
		flex-direction: column;
		align-items: center;
		padding: 120rpx 40rpx 0;
		text-align: center;
	}

	.guest-icon {
		display: flex;
		align-items: center;
		justify-content: center;
		width: 160rpx;
		height: 160rpx;
		background-color: #FFF4E5;
		border-radius: 50%;
	}

	.guest-title {
		margin-top: 36rpx;
		font-size: 36rpx;
		font-weight: 600;
		color: #1f2d3d;
	}

	.guest-desc {
		margin-top: 16rpx;
		font-size: 26rpx;
		color: #8a8f99;
	}

	.primary-btn {
		display: flex;
		align-items: center;
		justify-content: center;
		width: 360rpx;
		height: 88rpx;
		margin-top: 48rpx;
		font-size: 30rpx;
		color: #ffffff;
		background: linear-gradient(135deg, #FA9C2B, #E8820C);
		border-radius: 44rpx;
		box-shadow: 0 12rpx 28rpx rgba(250, 156, 43, 0.28);
	}

	/* 添加栏 */
	.add-card {
		display: flex;
		align-items: center;
		padding: 16rpx 16rpx 16rpx 30rpx;
		background-color: #ffffff;
		border-radius: 24rpx;
		box-shadow: 0 8rpx 24rpx rgba(31, 45, 61, 0.06);
	}

	.add-input {
		flex: 1;
		height: 80rpx;
		font-size: 30rpx;
		color: #1f2d3d;
	}

	.add-placeholder {
		color: #b6bcc6;
	}

	.add-button {
		display: flex;
		flex-shrink: 0;
		align-items: center;
		justify-content: center;
		width: 76rpx;
		height: 76rpx;
		background: linear-gradient(135deg, #FA9C2B, #E8820C);
		border-radius: 50%;
		box-shadow: 0 8rpx 18rpx rgba(250, 156, 43, 0.28);
	}

	.add-button.disabled {
		opacity: 0.4;
		box-shadow: none;
	}

	/* 分组 */
	.section {
		margin-top: 32rpx;
	}

	.section-head {
		display: flex;
		align-items: center;
		margin-bottom: 16rpx;
		padding-left: 6rpx;
	}

	.section-title {
		font-size: 30rpx;
		font-weight: 600;
		color: #1f2d3d;
	}

	.section-count {
		display: flex;
		align-items: center;
		justify-content: center;
		min-width: 40rpx;
		height: 40rpx;
		padding: 0 12rpx;
		margin-left: 12rpx;
		font-size: 22rpx;
		color: #E8820C;
		background-color: #FFF4E5;
		border-radius: 20rpx;
	}

	.done-count {
		color: #8a8f99;
		background-color: #eef0f3;
	}

	.todo-card {
		overflow: hidden;
		background-color: #ffffff;
		border-radius: 24rpx;
		box-shadow: 0 8rpx 24rpx rgba(31, 45, 61, 0.05);
	}

	.todo-item {
		display: flex;
		align-items: center;
		padding: 28rpx 24rpx;
		border-bottom: 1rpx solid #f2f4f7;
	}

	.todo-item.is-last {
		border-bottom: none;
	}

	.check-box {
		display: flex;
		flex-shrink: 0;
		align-items: center;
		justify-content: center;
		width: 42rpx;
		height: 42rpx;
		border: 2rpx solid #cbd2dc;
		border-radius: 50%;
	}

	.check-box.checked {
		background: linear-gradient(135deg, #FA9C2B, #E8820C);
		border-color: #E8820C;
	}

	.todo-main {
		flex: 1;
		min-width: 0;
		padding: 0 20rpx;
	}

	.todo-content {
		font-size: 30rpx;
		line-height: 1.5;
		color: #1f2d3d;
		word-break: break-all;
	}

	.done-content {
		color: #9aa0a8;
		text-decoration: line-through;
	}

	.loading {
		padding: 80rpx 0;
		font-size: 26rpx;
		color: #9aa0a8;
		text-align: center;
	}

	.empty-wrap {
		padding-top: 20rpx;
	}

	.empty-tip {
		margin-top: 8rpx;
		font-size: 26rpx;
		color: #b6bcc6;
		text-align: center;
	}

	/* 编辑弹窗 */
	.dialog-mask {
		position: fixed;
		top: 0;
		right: 0;
		bottom: 0;
		left: 0;
		z-index: 999;
		display: flex;
		align-items: center;
		justify-content: center;
		background-color: rgba(0, 0, 0, 0.45);
	}

	.dialog {
		width: 620rpx;
		padding: 36rpx;
		background-color: #ffffff;
		border-radius: 24rpx;
		box-sizing: border-box;
	}

	.dialog-title {
		margin-bottom: 24rpx;
		font-size: 32rpx;
		font-weight: 600;
		color: #1f2d3d;
	}

	.dialog-input {
		width: 100%;
		min-height: 160rpx;
		padding: 20rpx;
		font-size: 28rpx;
		line-height: 1.5;
		color: #1f2d3d;
		background-color: #f7f8fa;
		border-radius: 16rpx;
		box-sizing: border-box;
	}

	.dialog-actions {
		display: flex;
		justify-content: flex-end;
		margin-top: 30rpx;
	}

	.dialog-btn {
		display: flex;
		align-items: center;
		justify-content: center;
		width: 150rpx;
		height: 70rpx;
		margin-left: 16rpx;
		font-size: 28rpx;
		border-radius: 35rpx;
	}

	.dialog-btn.cancel {
		color: #606266;
		background-color: #f2f4f7;
	}

	.dialog-btn.confirm {
		color: #ffffff;
		background: linear-gradient(135deg, #FA9C2B, #E8820C);
	}
</style>
