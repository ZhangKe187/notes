<template>
	<view class="page">
		<view class="current-card">
			<view class="current-label">当前版本</view>
			<view class="current-version">{{ appVersion ? `v${appVersion}` : '—' }}</view>
		</view>

		<view v-if="loading" class="skeleton-card">
			<u-skeleton :loading="true" :rows="3" title></u-skeleton>
		</view>

		<block v-else>
			<view v-if="versions.length === 0" class="empty-wrap">
				<u-empty text="暂无版本更新记录" mode="list" marginTop="70"></u-empty>
			</view>

			<view
				v-for="item in versions"
				:key="item.id"
				class="version-card"
				@click="toggle(item.id)"
			>
				<view class="version-head">
					<view class="version-left">
						<view class="version-number">v{{ item.version }}</view>
						<view class="version-time">{{ formatDate(item.createdAt) }}</view>
					</view>
					<u-icon
						:name="expandedId === item.id ? 'arrow-up' : 'arrow-down'"
						size="14"
						color="#c4cad3"
					></u-icon>
				</view>
				<view class="version-summary" :class="{ expanded: expandedId === item.id }">
					{{ item.content }}
				</view>
			</view>
		</block>
	</view>
</template>

<script>
	export default {
		data() {
			return {
				// 版本号来自接口，不再写死在 config.js
				appVersion: '',
				versions: [],
				loading: false,
				expandedId: null
			}
		},
		onLoad() {
			this.loadVersions()
		},
		methods: {
			async loadVersions() {
				this.loading = true

				try {
					this.versions = (await this.$api.getVersions()) || []

					if (this.versions.length) {
						// 当前版本取最新一条版本记录
						this.appVersion = String(this.versions[0].version || '')
					} else {
						await this.loadLatestVersion()
					}
				} catch (error) {
					this.versions = []
					await this.loadLatestVersion()
				} finally {
					this.loading = false
				}
			},

			async loadLatestVersion() {
				try {
					const latest = await this.$api.getLatestVersion()
					this.appVersion = latest ? String(latest.version || '') : ''
				} catch (error) {
					this.appVersion = ''
				}
			},

			toggle(id) {
				this.expandedId = this.expandedId === id ? null : id
			},

			formatDate(value) {
				if (!value) return ''
				const date = new Date(value)
				if (Number.isNaN(date.getTime())) return ''
				const pad = (num) => String(num).padStart(2, '0')
				return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`
			}
		}
	}
</script>

<style scoped lang="scss">
	.page {
		min-height: 100vh;
		padding: 28rpx 24rpx 50rpx;
		box-sizing: border-box;
		background-color: #f5f7fa;
	}

	.current-card {
		display: flex;
		align-items: center;
		justify-content: space-between;
		padding: 34rpx 30rpx;
		margin-bottom: 24rpx;
		background: linear-gradient(135deg, #FA9C2B, #E8820C);
		border-radius: 26rpx;
		box-shadow: 0 14rpx 32rpx rgba(250, 156, 43, 0.24);
	}

	.current-label {
		font-size: 27rpx;
		color: rgba(255, 255, 255, 0.82);
	}

	.current-version {
		font-size: 38rpx;
		font-weight: 700;
		color: #ffffff;
	}

	.skeleton-card,
	.version-card {
		padding: 28rpx;
		margin-bottom: 20rpx;
		background-color: #ffffff;
		border-radius: 24rpx;
		box-shadow: 0 8rpx 24rpx rgba(31, 45, 61, 0.05);
	}

	.version-head {
		display: flex;
		align-items: center;
		justify-content: space-between;
	}

	.version-number {
		font-size: 32rpx;
		font-weight: 600;
		color: #1f2d3d;
	}

	.version-time {
		margin-top: 8rpx;
		font-size: 22rpx;
		color: #9aa0a8;
	}

	.version-summary {
		display: -webkit-box;
		margin-top: 20rpx;
		font-size: 26rpx;
		line-height: 1.7;
		color: #606266;
		white-space: pre-wrap;
		word-break: break-word;
		overflow: hidden;
		-webkit-box-orient: vertical;
		-webkit-line-clamp: 2;
	}

	.version-summary.expanded {
		display: block;
		overflow: visible;
	}

	.empty-wrap {
		padding-top: 40rpx;
	}
</style>
