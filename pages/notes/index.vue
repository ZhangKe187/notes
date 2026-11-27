<template>
	<view class="page">
		<!-- 版本通知：便签现在是首页，通知放这里 -->
		<view v-if="noticeText" class="version-notice">
			<u-notice-bar
				:text="noticeText"
				color="#E8820C"
				bg-color="#FFF4E5"
				font-size="13"
				speed="70"
				mode="link"
				@click="goVersions"
			></u-notice-bar>
		</view>

		<!-- 标题 -->
		<view class="header">
			<!-- <view class="header-title">便签</view> -->
			<view class="header-sub">共 {{ notes.length }} 篇</view>
		</view>

		<!-- 游客状态：引导登录 -->
		<view v-if="!loggedIn" class="guest-wrap">
			<view class="guest-icon">
				<u-icon name="file-text" size="64" color="#E8820C"></u-icon>
			</view>
			<view class="guest-title">登录后记录你的便签</view>
			<view class="guest-desc">随手记下想到的事，按日期自动归好</view>
			<view class="primary-btn" @click="goLogin">去登录</view>
		</view>

		<block v-else>
			<view v-if="loading" class="skeleton-list">
				<view v-for="item in 3" :key="item" class="skeleton-card">
					<u-skeleton :loading="true" :rows="2" title></u-skeleton>
				</view>
			</view>

			<view v-if="!loading && notes.length === 0" class="empty-wrap">
				<u-empty text="还没有便签" mode="list" marginTop="50"></u-empty>
				<view class="empty-tip">点右下角加号写下第一条吧</view>
			</view>

			<!-- 按创建日期分组 -->
			<view v-for="group in groups" :key="group.key" class="section">
				<view class="section-head">
					<text class="section-title">{{ group.label }}</text>
					<text class="section-count">{{ group.list.length }} 条</text>
				</view>

				<view class="note-card">
					<u-swipe-action>
						<u-swipe-action-item
							v-for="(item, index) in group.list"
							:key="item.id"
							:name="item.id"
							:options="swipeOptions"
							@click="onSwipeClick"
						>
							<view
								class="note-item"
								:class="{ 'is-last': index === group.list.length - 1 }"
								@click="openEdit(item)"
							>
								<view class="note-title">{{ item.title }}</view>
								<view class="note-meta">
									<text class="note-time">{{ item.time }}</text>
									<text v-if="item.preview" class="note-preview">{{ item.preview }}</text>
								</view>
							</view>
						</u-swipe-action-item>
					</u-swipe-action>
				</view>
			</view>
		</block>

		<!-- 新增便签 -->
		<view v-if="loggedIn" class="fab" @click="goCreate">
			<u-icon name="plus" size="26" color="#ffffff"></u-icon>
		</view>
	</view>
</template>

<script>
	import { isLoggedIn } from '@/common/auth.js'

	const pad = (num) => String(num).padStart(2, '0')

	export default {
		data() {
			return {
				loggedIn: false,
				notes: [],
				loading: false,
				noticeText: '',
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
			// 列表展示：标题优先用 title，老数据（没有 title）从正文首行取
			rows() {
				return this.notes.map((note) => {
					const storedTitle = String(note.title || '').trim()
					const contentLines = String(note.content || '').split('\n')
					const firstLine = (contentLines[0] || '').trim()

					const title = storedTitle || firstLine || '无标题'
					const preview = (storedTitle ? contentLines.join(' ') : contentLines.slice(1).join(' '))
						.replace(/\s+/g, ' ')
						.trim()

					const created = new Date(note.createdAt)

					return {
						id: note.id,
						raw: note,
						title,
						preview,
						created,
						time: Number.isNaN(created.getTime())
							? ''
							: `${pad(created.getHours())}:${pad(created.getMinutes())}`
					}
				})
			},
			// 按创建日期分组：新的一天在前，同一天内时间近的在前
			groups() {
				const currentYear = new Date().getFullYear()
				const map = new Map()

				this.rows.forEach((row) => {
					if (Number.isNaN(row.created.getTime())) return

					const key = `${row.created.getFullYear()}-${pad(row.created.getMonth() + 1)}-${pad(
						row.created.getDate()
					)}`

					if (!map.has(key)) {
						map.set(key, {
							key,
							// 今年只显示“月-日”，往年带上年份
							label:
								row.created.getFullYear() === currentYear
									? `${pad(row.created.getMonth() + 1)}-${pad(row.created.getDate())}`
									: `${row.created.getFullYear()}-${pad(row.created.getMonth() + 1)}-${pad(
											row.created.getDate()
									  )}`,
							list: []
						})
					}

					map.get(key).list.push(row)
				})

				return Array.from(map.values()).sort((a, b) => (a.key < b.key ? 1 : -1))
			}
		},
		onShow() {
			this.checkLogin()
			this.loadLatestVersion()

			if (this.loggedIn) {
				this.loadNotes()
			} else {
				this.notes = []
			}
		},
		onPullDownRefresh() {
			if (!this.loggedIn) {
				uni.stopPullDownRefresh()
				return
			}

			this.loadNotes().finally(() => {
				uni.stopPullDownRefresh()
			})
		},
		methods: {
			checkLogin() {
				this.loggedIn = isLoggedIn()

				if (!this.loggedIn) {
					this.notes = []
				}
			},
			async loadLatestVersion() {
				try {
					const latest = await this.$api.getLatestVersion()
					if (!latest) {
						this.noticeText = ''
						return
					}

					const content = String(latest.content || '').replace(/\s+/g, ' ').trim()
					this.noticeText = `v${latest.version} 更新：${content}`
				} catch (error) {
					this.noticeText = ''
				}
			},
			goVersions() {
				uni.navigateTo({
					url: '/pages/mine/versions'
				})
			},
			loadNotes() {
				this.loading = true

				return this.$api
					.getNotes()
					.then((list) => {
						this.notes = list || []
					})
					.catch((error) => {
						if (error.statusCode === 401) {
							this.loggedIn = false
							this.notes = []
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
			goCreate() {
				uni.navigateTo({
					url: '/pages/notes/edit'
				})
			},
			openEdit(row) {
				uni.navigateTo({
					url: `/pages/notes/edit?id=${row.id}`
				})
			},
			onSwipeClick({ index, name }) {
				// 目前右侧只有一个“删除”按钮
				if (index !== 0) return

				const row = this.rows.find((item) => item.id === Number(name))
				if (row) this.confirmDelete(row)
			},
			confirmDelete(row) {
				uni.showModal({
					title: '删除便签',
					content: '删除后无法恢复，确定删除吗？',
					confirmColor: '#f56c6c',
					success: async (res) => {
						if (!res.confirm) return

						try {
							await this.$api.deleteNote(row.id)
							this.notes = this.notes.filter((item) => item.id !== row.id)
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
		padding: 24rpx 24rpx 180rpx;
		box-sizing: border-box;
		background-color: #f5f7fa;
	}

	/* 通知条上下左右贴边 */
	.version-notice {
		margin: -24rpx -24rpx 20rpx;
		overflow: hidden;
		border-radius: 0;
	}

	.header {
		padding: 16rpx 6rpx 8rpx;
	}

	.header-title {
		font-size: 60rpx;
		font-weight: 700;
		line-height: 1.2;
		color: #1f2d3d;
		letter-spacing: 2rpx;
	}

	.header-sub {
		// margin-top: 10rpx;
		font-size: 26rpx;
		color: #9aa0a8;
	}

	.skeleton-card {
		padding: 26rpx 24rpx;
		margin-top: 20rpx;
		background-color: #ffffff;
		border-radius: 24rpx;
	}

	/* 游客引导 */
	.guest-wrap {
		display: flex;
		flex-direction: column;
		align-items: center;
		padding: 80rpx 40rpx 0;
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

	/* 分组 */
	.section {
		margin-top: 28rpx;
	}

	.section-head {
		display: flex;
		align-items: center;
		padding-left: 6rpx;
		margin-bottom: 14rpx;
	}

	.section-title {
		font-size: 26rpx;
		color: #8a8f99;
	}

	.section-count {
		margin-left: 12rpx;
		font-size: 22rpx;
		color: #b6bcc6;
	}

	.note-card {
		overflow: hidden;
		background-color: #ffffff;
		border-radius: 24rpx;
		box-shadow: 0 8rpx 24rpx rgba(31, 45, 61, 0.05);
	}

	.note-item {
		padding: 30rpx 28rpx;
		border-bottom: 1rpx solid #f2f4f7;
	}

	.note-item.is-last {
		border-bottom: none;
	}

	.note-title {
		font-size: 32rpx;
		font-weight: 600;
		line-height: 1.4;
		color: #1f2d3d;
		overflow: hidden;
		text-overflow: ellipsis;
		white-space: nowrap;
	}

	.note-meta {
		display: flex;
		align-items: center;
		margin-top: 10rpx;
		overflow: hidden;
	}

	.note-time {
		flex-shrink: 0;
		font-size: 25rpx;
		color: #9aa0a8;
	}

	.note-preview {
		flex: 1;
		min-width: 0;
		margin-left: 16rpx;
		font-size: 25rpx;
		color: #b6bcc6;
		overflow: hidden;
		text-overflow: ellipsis;
		white-space: nowrap;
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

	/* 右下角新增按钮 */
	.fab {
		position: fixed;
		right: 40rpx;
		bottom: calc(160rpx + env(safe-area-inset-bottom));
		z-index: 20;
		display: flex;
		align-items: center;
		justify-content: center;
		width: 112rpx;
		height: 112rpx;
		background: linear-gradient(135deg, #FA9C2B, #E8820C);
		border-radius: 50%;
		box-shadow: 0 14rpx 30rpx rgba(232, 130, 12, 0.4);
	}
</style>
