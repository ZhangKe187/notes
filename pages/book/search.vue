<template>
	<view class="page">
		<view class="search-bar">
			<u-icon name="search" size="19" color="#9aa0a8"></u-icon>
			<input
				v-model="keyword"
				class="search-input"
				placeholder="搜索菜谱名称"
				placeholder-class="search-placeholder"
				confirm-type="search"
				maxlength="100"
				focus
				@confirm="doSearch"
			/>
			<view v-if="keyword" class="clear-btn" @click="clearKeyword">
				<u-icon name="close-circle-fill" size="18" color="#c4cad3"></u-icon>
			</view>
			<view class="search-btn" @click="doSearch">搜索</view>
		</view>

		<view v-if="loading" class="skeleton-list">
			<view v-for="item in 3" :key="item" class="skeleton-card">
				<u-skeleton :loading="true" :rows="2" title avatar :avatar-size="80"></u-skeleton>
			</view>
		</view>

		<block v-else>
			<view v-if="searched" class="summary">找到 {{ list.length }} 道菜谱</view>

			<view v-if="searched && list.length === 0" class="empty-wrap">
				<u-empty text="没有找到相关菜谱" mode="search" marginTop="70"></u-empty>
			</view>

			<view
				v-for="recipe in list"
				:key="recipe.id"
				class="recipe-card"
				@click="goDetail(recipe)"
			>
				<view class="recipe-image">
					<u--image
						:src="resolveImageUrl(recipe.image) || '/static/placeholder-image.png'"
						width="164rpx"
						height="164rpx"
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
						<text>{{ recipe.calories }} kcal</text>
					</view>
				</view>

				<u-icon name="arrow-right" size="14" color="#c4cad3"></u-icon>
			</view>
		</block>
	</view>
</template>

<script>
	import { resolveImageUrl } from '@/common/image.js'

	export default {
		data() {
			return {
				keyword: '',
				list: [],
				loading: false,
				searched: false
			}
		},
		onLoad(options) {
			if (options && options.keyword) {
				this.keyword = String(options.keyword)
				this.doSearch()
			}
		},
		methods: {
			resolveImageUrl,

			clearKeyword() {
				this.keyword = ''
				this.list = []
				this.searched = false
			},

			async doSearch() {
				const keyword = this.keyword.trim()

				if (!keyword) {
					uni.showToast({ title: '请输入搜索关键字', icon: 'none' })
					return
				}

				this.loading = true
				this.searched = true

				try {
					this.list = (await this.$api.getRecipes({ keyword })) || []
				} catch (error) {
					this.list = []
				} finally {
					this.loading = false
				}
			},

			goDetail(recipe) {
				uni.navigateTo({
					url: `/pages/book/detail?id=${recipe.id}`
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

	.search-bar {
		display: flex;
		align-items: center;
		height: 86rpx;
		padding: 0 12rpx 0 26rpx;
		background-color: #ffffff;
		border-radius: 43rpx;
		box-shadow: 0 8rpx 24rpx rgba(31, 45, 61, 0.06);
	}

	.search-input {
		flex: 1;
		height: 86rpx;
		padding: 0 16rpx;
		font-size: 28rpx;
		color: #1f2d3d;
	}

	.search-placeholder {
		color: #b6bcc6;
	}

	.clear-btn {
		padding: 10rpx;
	}

	.search-btn {
		flex-shrink: 0;
		padding: 14rpx 28rpx;
		margin-left: 6rpx;
		font-size: 26rpx;
		color: #ffffff;
		background: linear-gradient(135deg, #FA9C2B, #E8820C);
		border-radius: 30rpx;
	}

	.summary {
		margin: 24rpx 6rpx 16rpx;
		font-size: 25rpx;
		color: #9aa0a8;
	}

	.skeleton-card {
		padding: 24rpx;
		margin-top: 20rpx;
		background-color: #ffffff;
		border-radius: 24rpx;
	}

	.recipe-card {
		display: flex;
		align-items: center;
		padding: 20rpx;
		margin-top: 20rpx;
		background-color: #ffffff;
		border-radius: 24rpx;
		box-shadow: 0 8rpx 24rpx rgba(31, 45, 61, 0.05);
	}

	.recipe-image {
		flex-shrink: 0;
		width: 164rpx;
		height: 164rpx;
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
		margin-top: 8rpx;
		font-size: 22rpx;
		color: #9aa0a8;
	}

	.recipe-meta text {
		margin-right: 20rpx;
	}

	.empty-wrap {
		padding-top: 30rpx;
	}
</style>
