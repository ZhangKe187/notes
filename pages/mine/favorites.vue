<template>
	<view class="page">
		<view v-if="loading" class="loading">加载中...</view>

		<view v-else-if="list.length === 0" class="empty-wrap">
			<u-empty text="还没有收藏菜谱" mode="favor" marginTop="80"></u-empty>
			<view class="primary-btn" @click="goRecipes">去菜谱逛逛</view>
		</view>

		<block v-else>
			<view class="summary">已收藏 {{ list.length }} 道菜谱</view>

			<view
				v-for="item in list"
				:key="item.id"
				class="recipe-card"
				@click="goDetail(item)"
			>
				<image
					v-if="item.image"
					class="recipe-image"
					:src="resolveImageUrl(item.image)"
					mode="aspectFill"
					lazy-load
				/>
				<view v-else class="recipe-image recipe-image-empty">
					<u-icon name="photo" size="28" color="#c4cad3"></u-icon>
				</view>

				<view class="recipe-info">
					<view class="recipe-name">{{ item.name }}</view>

					<view class="recipe-tags">
						<text
							v-for="category in item.categories"
							:key="category.id"
							class="recipe-tag"
						>
							{{ category.name }}
						</text>
					</view>

					<view class="recipe-meta">
						<text>{{ item.cookTime }} 分钟</text>
						<text>{{ item.calories }} 千卡</text>
					</view>
				</view>

				<view class="remove-btn" @click.stop="confirmRemove(item)">
					<u-icon name="trash" size="19" color="#f56c6c"></u-icon>
				</view>
			</view>
		</block>
	</view>
</template>

<script>
	import { isLoggedIn } from '@/common/auth.js'
	import { resolveImageUrl } from '@/common/image.js'

	export default {
		data() {
			return {
				list: [],
				loading: false
			}
		},
		onShow() {
			if (!isLoggedIn()) {
				uni.navigateTo({
					url: '/pages/login/index'
				})
				return
			}

			this.loadFavorites()
		},
		onPullDownRefresh() {
			if (!isLoggedIn()) {
				uni.stopPullDownRefresh()
				return
			}

			this.loadFavorites().finally(() => {
				uni.stopPullDownRefresh()
			})
		},
		methods: {
			resolveImageUrl,

			loadFavorites() {
				this.loading = true

				return this.$api
					.getFavorites()
					.then((list) => {
						this.list = list || []
					})
					.catch((error) => {
						if (error.statusCode === 401) {
							this.list = []
						}
					})
					.finally(() => {
						this.loading = false
					})
			},

			goRecipeDetail(id) {
				uni.navigateTo({
					url: `/pages/book/detail?id=${id}`
				})
			},

			goDetail(item) {
				this.goRecipeDetail(item.id)
			},

			goRecipes() {
				uni.switchTab({
					url: '/pages/book/index'
				})
			},

			confirmRemove(item) {
				uni.showModal({
					title: '取消收藏',
					content: `确定不再收藏“${item.name}”吗？`,
					confirmColor: '#f56c6c',
					success: async (res) => {
						if (!res.confirm) return

						try {
							await this.$api.removeFavorite(item.id)
							this.list = this.list.filter(recipe => recipe.id !== item.id)
							uni.showToast({ title: '已取消收藏', icon: 'none' })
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

	.summary {
		margin: 6rpx 4rpx 20rpx;
		font-size: 25rpx;
		color: #9aa0a8;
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

	.remove-btn {
		flex-shrink: 0;
		padding: 16rpx;
	}

	.loading {
		padding: 100rpx 0;
		font-size: 26rpx;
		color: #9aa0a8;
		text-align: center;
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
</style>
