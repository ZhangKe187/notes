<template>
	<view class="page">
		<view v-if="loading" class="skeleton-list">
			<view v-for="item in 3" :key="item" class="skeleton-card">
				<u-skeleton :loading="true" :rows="2" title></u-skeleton>
			</view>
		</view>

		<block v-else>
			<view v-if="menus.length === 0" class="empty-wrap">
				<u-empty text="还没有点过菜" mode="list" marginTop="70"></u-empty>
				<view class="primary-btn" @click="goCreate">去点菜</view>
			</view>

			<block v-else>
				<view class="summary">共 {{ menus.length }} 份菜单</view>

				<u-swipe-action>
					<view v-for="item in menus" :key="item.id" class="card-shell">
						<u-swipe-action-item
							:name="item.id"
							:options="swipeOptions"
							@click="onSwipeClick"
						>
							<view class="menu-card" @click="goDetail(item)">
								<view class="menu-head">
									<view class="menu-title">{{ item.title || '我的菜单' }}</view>
									<view class="menu-count">{{ item.itemCount }} 道</view>
								</view>
								<view class="menu-preview">{{ item.preview || '暂无菜品' }}</view>
								<view class="menu-foot">
									<text class="menu-time">{{ formatDateTime(item.createdAt) }}</text>
									<view class="menu-more">
										<text>查看菜单</text>
										<u-icon name="arrow-right" size="13" color="#E8820C"></u-icon>
									</view>
								</view>
							</view>
						</u-swipe-action-item>
					</view>
				</u-swipe-action>

				<view class="create-tip" @click="goCreate">
					<u-icon name="plus-circle" size="18" color="#E8820C"></u-icon>
					<text class="create-tip-text">再点一桌菜</text>
				</view>
			</block>
		</block>
	</view>
</template>

<script>
	import { isLoggedIn } from '@/common/auth.js'

	export default {
		data() {
			return {
				menus: [],
				loading: false,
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
		onShow() {
			if (!isLoggedIn()) {
				uni.navigateTo({ url: '/pages/login/index' })
				return
			}

			this.loadMenus()
		},
		onPullDownRefresh() {
			if (!isLoggedIn()) {
				uni.stopPullDownRefresh()
				return
			}

			this.loadMenus().finally(() => {
				uni.stopPullDownRefresh()
			})
		},
		methods: {
			loadMenus() {
				this.loading = true

				return this.$api
					.getMenus()
					.then((list) => {
						this.menus = list || []
					})
					.catch((error) => {
						if (error.statusCode === 401) {
							this.menus = []
						}
					})
					.finally(() => {
						this.loading = false
					})
			},

			goDetail(item) {
				uni.navigateTo({
					url: `/pages/menus/detail?id=${item.id}`
				})
			},

			goCreate() {
				uni.navigateTo({
					url: '/pages/menus/create'
				})
			},

			onSwipeClick({ index, name }) {
				// 目前右侧只有一个“删除”按钮
				if (index !== 0) return

				const item = this.menus.find((menu) => menu.id === Number(name))
				if (item) this.confirmDelete(item)
			},

			confirmDelete(item) {
				uni.showModal({
					title: '删除菜单',
					content: '删除后分享链接也将失效，确定删除吗？',
					confirmColor: '#f56c6c',
					success: async (res) => {
						if (!res.confirm) return

						try {
							await this.$api.deleteMenu(item.id)
							this.menus = this.menus.filter((menu) => menu.id !== item.id)
							uni.showToast({ title: '已删除', icon: 'success' })
						} catch (error) {
							// 错误提示已在请求封装里统一处理
						}
					}
				})
			},

			formatDateTime(value) {
				if (!value) return ''
				const date = new Date(value)
				if (Number.isNaN(date.getTime())) return ''
				const pad = (num) => String(num).padStart(2, '0')
				return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())} ${pad(
					date.getHours()
				)}:${pad(date.getMinutes())}`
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

	.summary {
		margin: 4rpx 6rpx 20rpx;
		font-size: 25rpx;
		color: #9aa0a8;
	}

	/* 外层白色卡片负责圆角和阴影，滑动单元格的背景色就不会露出方角 */
	.card-shell {
		overflow: hidden;
		margin-bottom: 20rpx;
		background-color: #ffffff;
		border-radius: 24rpx;
		box-shadow: 0 8rpx 24rpx rgba(31, 45, 61, 0.05);
	}

	.skeleton-card {
		padding: 28rpx;
		margin-bottom: 20rpx;
		background-color: #ffffff;
		border-radius: 24rpx;
		box-shadow: 0 8rpx 24rpx rgba(31, 45, 61, 0.05);
	}

	.menu-card {
		padding: 28rpx;
		background-color: #ffffff;
	}

	.menu-head {
		display: flex;
		align-items: center;
		justify-content: space-between;
	}

	.menu-title {
		flex: 1;
		min-width: 0;
		font-size: 32rpx;
		font-weight: 600;
		color: #1f2d3d;
		overflow: hidden;
		text-overflow: ellipsis;
		white-space: nowrap;
	}

	.menu-count {
		flex-shrink: 0;
		padding: 4rpx 14rpx;
		margin-left: 14rpx;
		font-size: 22rpx;
		color: #E8820C;
		background-color: #FFF4E5;
		border-radius: 20rpx;
	}

	.menu-preview {
		display: -webkit-box;
		margin-top: 16rpx;
		font-size: 26rpx;
		line-height: 1.6;
		color: #606266;
		overflow: hidden;
		-webkit-box-orient: vertical;
		-webkit-line-clamp: 2;
	}

	.menu-foot {
		display: flex;
		align-items: center;
		justify-content: space-between;
		padding-top: 20rpx;
		margin-top: 20rpx;
		border-top: 1rpx solid #f2f4f7;
	}

	.menu-time {
		font-size: 22rpx;
		color: #9aa0a8;
	}

	.menu-more {
		display: flex;
		align-items: center;
		font-size: 24rpx;
		color: #E8820C;
	}

	.menu-more text {
		margin-right: 4rpx;
	}

	.empty-wrap {
		padding-top: 40rpx;
	}

	.primary-btn {
		display: flex;
		align-items: center;
		justify-content: center;
		width: 320rpx;
		height: 84rpx;
		margin: 40rpx auto 0;
		font-size: 28rpx;
		color: #ffffff;
		background: linear-gradient(135deg, #FA9C2B, #E8820C);
		border-radius: 42rpx;
	}

	.create-tip {
		display: flex;
		align-items: center;
		justify-content: center;
		padding: 30rpx 0;
	}

	.create-tip-text {
		margin-left: 8rpx;
		font-size: 27rpx;
		color: #E8820C;
	}
</style>
