<template>
	<view class="page">
		<!-- 顶部介绍 -->
		<view class="hero">
			<view class="hero-head">
				<view class="hero-title">今天吃什么</view>

				<view class="search-entry" @click="goSearch">
					<u-icon name="search" size="17" color="#E8820C"></u-icon>
					<text class="search-entry-text">搜索菜谱</text>
				</view>
			</view>
			<view class="hero-sub">一日三餐，都有好选择</view>
		</view>

		<!-- 左侧分类 + 右侧菜谱列表 -->
		<view class="catalog">
			<scroll-view scroll-y class="menu">
				<view v-if="categories.length === 0 && !loading" class="menu-empty">暂无分类</view>

				<view
					v-for="category in categories"
					:key="category.id"
					class="menu-item"
					:class="{ active: category.id === activeId }"
					@click="selectCategory(category)"
				>
					<view class="menu-name">{{ category.name }}</view>
					<view class="menu-count">{{ category.recipeCount }}</view>
				</view>
			</scroll-view>

			<scroll-view scroll-y class="content">
				<view v-if="loading" class="skeleton-list">
					<view v-for="item in 3" :key="item" class="skeleton-card">
						<u-skeleton :loading="true" :rows="2" title avatar :avatar-size="72"></u-skeleton>
					</view>
				</view>

				<block v-else>
					<view v-if="currentCategory" class="content-head">
						<view class="content-title">{{ currentCategory.name }}</view>
						<view class="content-count">{{ recipes.length }} 道</view>
					</view>

					<view
						v-for="recipe in recipes"
						:key="recipe.id"
						class="recipe-card"
						@click="goDetail(recipe)"
					>
						<view class="recipe-image">
							<u--image
								:src="resolveImageUrl(recipe.image) || '/static/placeholder-image.png'"
								width="176rpx"
								height="176rpx"
								radius="18rpx"
								:show-loading="false"
								error-icon="/static/placeholder-image.png"
							/>
						</view>

						<view class="recipe-info">
							<view class="recipe-name">{{ recipe.name }}</view>

							<view class="recipe-tags">
								<text
									v-for="category in recipe.categories"
									:key="category.id"
									class="recipe-tag"
								>
									{{ category.name }}
								</text>
							</view>

							<view class="recipe-meta">
								<text>{{ recipe.cookTime }} 分钟</text>
							</view>
							<view class="recipe-meta">
								<text>{{ recipe.calories }} kcal</text>
							</view>
						</view>

						<view class="recipe-arrow">
							<u-icon name="arrow-right" size="14" color="#c4cad3"></u-icon>
						</view>
					</view>

					<view v-if="recipes.length === 0" class="empty-wrap">
						<u-empty text="这个分类还没有菜谱" mode="list" marginTop="60"></u-empty>
					</view>
				</block>
			</scroll-view>
		</view>

		<!-- 悬浮的点菜入口 -->
		<view class="fab-order" @click="goCreateMenu">
			<u-icon name="plus-circle" size="18" color="#ffffff"></u-icon>
			<text class="fab-order-text">我要点菜</text>
		</view>
	</view>
</template>

<script>
	import { resolveImageUrl } from '@/common/image.js'
	import { isLoggedIn } from '@/common/auth.js'

	export default {
		data() {
			return {
				categories: [],
				activeId: null,
				recipes: [],
				loading: false
			}
		},
		computed: {
			currentCategory() {
				return this.categories.find(item => item.id === this.activeId) || null
			}
		},
		onLoad() {
			this.loadCategories()
		},
		onPullDownRefresh() {
			this.loadCategories().finally(() => {
				uni.stopPullDownRefresh()
			})
		},
		methods: {
			resolveImageUrl,

			async loadCategories() {
				this.loading = true

				try {
					const list = await this.$api.getCategories()
					this.categories = list || []

					if (this.categories.length === 0) {
						this.activeId = null
						this.recipes = []
						return
					}

					// 当前分类仍然存在就保留，否则默认选第一个
					const currentExists = this.categories.some(item => item.id === this.activeId)
					if (!currentExists) {
						this.activeId = this.categories[0].id
					}

					await this.loadRecipes(true)
				} catch (error) {
					// 错误提示已在请求封装里统一处理
				} finally {
					this.loading = false
				}
			},

			async loadRecipes(silentLoading = false) {
				if (!this.activeId) {
					this.recipes = []
					return
				}

				if (!silentLoading) {
					this.loading = true
				}

				try {
					const list = await this.$api.getRecipes({ categoryId: this.activeId })
					this.recipes = list || []
				} catch (error) {
					// 错误提示已在请求封装里统一处理
				} finally {
					if (!silentLoading) {
						this.loading = false
					}
				}
			},

			selectCategory(category) {
				if (this.activeId === category.id) return

				this.activeId = category.id
				this.recipes = []
				this.loadRecipes()
			},

			goDetail(recipe) {
				uni.navigateTo({
					url: `/pages/book/detail?id=${recipe.id}`
				})
			},

			goSearch() {
				uni.navigateTo({
					url: '/pages/book/search'
				})
			},

			goCreateMenu() {
				if (!isLoggedIn()) {
					uni.showModal({
						title: '提示',
						content: '登录后才能点菜和分享菜单',
						confirmText: '去登录',
						cancelText: '再看看',
						success: (res) => {
							if (res.confirm) {
								uni.navigateTo({
									url: '/pages/login/index'
								})
							}
						}
					})
					return
				}

				uni.navigateTo({
					url: '/pages/menus/create'
				})
			}
		}
	}
</script>

<style scoped lang="scss">
	.page {
		display: flex;
		flex-direction: column;
		height: 100vh;
		overflow: hidden;
		background-color: #f5f7fa;
	}

	.hero {
		flex-shrink: 0;
		padding: 38rpx 32rpx 34rpx;
		background: linear-gradient(135deg, #FA9C2B, #E8820C);
		border-radius: 0 0 36rpx 36rpx;
	}

	.hero-head {
		display: flex;
		align-items: flex-start;
		justify-content: space-between;
	}

	.hero-title {
		flex-shrink: 0;
		font-size: 42rpx;
		font-weight: 700;
		color: #ffffff;
		letter-spacing: 2rpx;
	}

	.hero-sub {
		margin-top: 12rpx;
		font-size: 24rpx;
		color: rgba(255, 255, 255, 0.82);
	}

	.search-entry {
		display: flex;
		width:300rpx;
		align-items: center;
		height: 68rpx;
		min-width: 0;
		padding: 0 24rpx;
		margin-left: 24rpx;
		background-color: rgba(255, 255, 255, 0.94);
		border-radius: 34rpx;
	}

	.search-entry-text {
		margin-left: 10rpx;
		font-size: 25rpx;
		color: #9aa0a8;
	}

	/* 右下角悬浮的「我要点菜」 */
	.fab-order {
		position: fixed;
		right: 32rpx;
		bottom: calc(140rpx + env(safe-area-inset-bottom));
		z-index: 20;
		display: flex;
		align-items: center;
		height: 88rpx;
		padding: 0 32rpx;
		background: linear-gradient(135deg, #FA9C2B, #E8820C);
		border-radius: 44rpx;
		box-shadow: 0 12rpx 28rpx rgba(232, 130, 12, 0.35);
	}

	.fab-order-text {
		margin-left: 8rpx;
		font-size: 27rpx;
		font-weight: 500;
		color: #ffffff;
	}

	.catalog {
		display: flex;
		flex: 1;
		overflow: hidden;
	}

	.menu {
		flex-shrink: 0;
		width: 188rpx;
		height: 100%;
		padding-top: 14rpx;
		background-color: #eef1f5;
		box-sizing: border-box;
	}

	.menu-empty {
		padding: 40rpx 20rpx;
		font-size: 24rpx;
		color: #9aa0a8;
		text-align: center;
	}

	.menu-item {
		display: flex;
		align-items: center;
		justify-content: space-between;
		padding: 24rpx 18rpx;
		margin: 8rpx 12rpx;
		font-size: 26rpx;
		color: #606266;
		border-radius: 18rpx;
	}

	.menu-item.active {
		font-weight: 600;
		color: #E8820C;
		background-color: #ffffff;
		box-shadow: 0 8rpx 20rpx rgba(31, 45, 61, 0.06);
	}

	.menu-name {
		flex: 1;
		overflow: hidden;
		text-overflow: ellipsis;
		white-space: nowrap;
	}

	.menu-count {
		flex-shrink: 0;
		min-width: 32rpx;
		height: 32rpx;
		margin-left: 6rpx;
		font-size: 20rpx;
		line-height: 32rpx;
		color: #9aa0a8;
		text-align: center;
		background-color: #e2e6eb;
		border-radius: 16rpx;
	}

	.menu-item.active .menu-count {
		color: #E8820C;
		background-color: #FFF4E5;
	}

	.content {
		flex: 1;
		height: 100%;
		padding: 24rpx 24rpx 160rpx;
		box-sizing: border-box;
	}

	.content-head {
		display: flex;
		align-items: baseline;
		margin-bottom: 20rpx;
	}

	.content-title {
		font-size: 34rpx;
		font-weight: 600;
		color: #1f2d3d;
	}

	.content-count {
		margin-left: 12rpx;
		font-size: 24rpx;
		color: #9aa0a8;
	}

	.skeleton-card {
		padding: 22rpx;
		margin-bottom: 20rpx;
		background-color: #ffffff;
		border-radius: 24rpx;
	}

	.recipe-card {
		display: flex;
		align-items: center;
		padding: 20rpx;
		margin-bottom: 20rpx;
		background-color: #ffffff;
		border-radius: 24rpx;
		box-shadow: 0 8rpx 24rpx rgba(31, 45, 61, 0.05);
	}

	.recipe-image {
		flex-shrink: 0;
		width: 176rpx;
		height: 176rpx;
		border-radius: 18rpx;
	}

	.recipe-image-empty {
		display: flex;
		align-items: center;
		justify-content: center;
		background-color: #f1f4f8;
	}

	.recipe-info {
		flex: 1;
		min-width: 0;
		padding: 0 16rpx 0 22rpx;
	}

	.recipe-name {
		font-size: 30rpx;
		font-weight: 600;
		line-height: 1.4;
		color: #1f2d3d;
		overflow: hidden;
		text-overflow: ellipsis;
		white-space: nowrap;
	}

	.recipe-tags {
		display: flex;
		flex-wrap: wrap;
		margin-top: 12rpx;
	}

	.recipe-tag {
		padding: 4rpx 12rpx;
		margin: 0 8rpx 8rpx 0;
		font-size: 20rpx;
		color: #E8820C;
		background-color: #FFF4E5;
		border-radius: 8rpx;
	}

	.recipe-meta {
		display: flex;
		margin-top: 10rpx;
		font-size: 22rpx;
		color: #9aa0a8;
	}

	.recipe-meta text {
		margin-right: 20rpx;
	}

	.recipe-arrow {
		flex-shrink: 0;
		padding-left: 4rpx;
	}

	.loading {
		padding: 80rpx 0;
		font-size: 26rpx;
		color: #9aa0a8;
		text-align: center;
	}

	.empty-wrap {
		padding-top: 40rpx;
	}
</style>
