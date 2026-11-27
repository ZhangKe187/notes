<template>
	<view class="page">
		<!-- 时间、字数与完成按钮同一排 -->
		<view class="meta-row">
			<text class="meta">{{ metaText }}</text>
			<text class="done" @click="save">完成</text>
		</view>

		<!-- 文本样式工具条：作用于选中的文字 -->
		<view class="toolbar">
			<view class="bold-item" @click="applyBold">
				<text class="bold-text">B</text>
			</view>

			<view class="color-list">
				<view
					v-for="item in colorOptions"
					:key="item.key"
					class="color-item"
					:style="{ backgroundColor: item.value }"
					@click="applyColor(item.value)"
				></view>
			</view>
		</view>

		<input
			v-model="title"
			class="title-input"
			placeholder="标题"
			placeholder-class="title-placeholder"
			maxlength="60"
			confirm-type="next"
		/>

		<!-- 微信小程序：原生 editor，支持选区格式 -->
		<!-- #ifdef MP-WEIXIN -->
		<view class="editor-wrap">
			<editor
				id="note-editor"
				class="editor"
				placeholder="请输入文本内容"
				@ready="onEditorReady"
				@input="onEditorInput"
			></editor>
		</view>
		<!-- #endif -->

		<!-- H5 / App：contenteditable，运行时没有 quill 依赖 -->
		<!-- #ifndef MP-WEIXIN -->
		<view class="editor-wrap">
			<view
				id="note-editor"
				class="h5-editor"
				contenteditable="true"
				data-placeholder="请输入文本内容"
			></view>
		</view>
		<!-- #endif -->
	</view>
</template>

<script>
	import { NOTE_COLORS } from '@/common/noteStyle.js'
	import { htmlToText, textToHtml } from '@/common/richText.js'

	const pad = (num) => String(num).padStart(2, '0')

	export default {
		data() {
			return {
				noteId: null,
				createdAt: null,
				title: '',
				bodyText: '',
				colorOptions: NOTE_COLORS,
				editorCtx: null,
				editorReady: false,
				// 编辑器就绪前先缓存要回填的 HTML
				pendingHtml: '',
				saving: false
			}
		},
		computed: {
			isEdit() {
				return Boolean(this.noteId)
			},
			// 字数：标题 + 正文的非空白字符数
			wordCount() {
				return `${this.bodyText}`.replace(/\s/g, '').length
			},
			metaText() {
				const date = this.createdAt ? new Date(this.createdAt) : new Date()
				const dateText = Number.isNaN(date.getTime())
					? ''
					: `${date.getFullYear()}/${pad(date.getMonth() + 1)}/${pad(date.getDate())} ${pad(
							date.getHours()
					  )}:${pad(date.getMinutes())}`

				return `${dateText} | ${this.wordCount} 字`
			}
		},
		onLoad(options) {
			if (options && options.id) {
				this.noteId = Number(options.id)
				this.loadNote()
				// 打开便签详情（编辑页）记录一次使用埋点
				this.$api.track('note_use').catch(() => {})
			}
		},
		mounted() {
			// #ifndef MP-WEIXIN
			this.initH5Editor()
			// #endif
		},
		methods: {
			async loadNote() {
				try {
					const list = await this.$api.getNotes()
					const note = (list || []).find((item) => item.id === this.noteId)

					if (!note) {
						uni.showToast({ title: '便签不存在', icon: 'none' })
						setTimeout(() => uni.navigateBack(), 600)
						return
					}

					this.title = String(note.title || '')
					this.bodyText = String(note.content || '')
					// 富文本优先；老数据没有 html 时用纯文本转一份
					this.pendingHtml = note.contentHtml || textToHtml(note.content)
					this.createdAt = note.createdAt
					this.fillEditor()
				} catch (error) {
					// 错误提示已在请求封装里统一处理
				}
			},

			// ---------- 微信小程序 editor ----------
			onEditorReady() {
				this.editorReady = true

				uni.createSelectorQuery()
					.in(this)
					.select('#note-editor')
					.context((res) => {
						this.editorCtx = res && res.context ? res.context : null
						this.fillEditor()
					})
					.exec()
			},
			onEditorInput(e) {
				const detail = (e && e.detail) || {}
				this.bodyText = typeof detail.text === 'string' ? detail.text : htmlToText(detail.html)
			},
			fillEditor() {
				// #ifdef MP-WEIXIN
				if (!this.editorCtx) return
				this.editorCtx.setContents({ html: this.pendingHtml || '', success: () => {} })
				// #endif

				// #ifndef MP-WEIXIN
				const el = this.getH5Editor()
				if (!el) return

				el.innerHTML = this.pendingHtml || ''
				this.bodyText = el.innerText || ''
				// #endif
			},
			getH5Editor() {
				// #ifndef MP-WEIXIN
				return this.$el ? this.$el.querySelector('#note-editor') : null
				// #endif
				// #ifdef MP-WEIXIN
				return null
				// #endif
			},
			initH5Editor() {
				// 工具栏按钮会抢走编辑器焦点导致选区丢失，拦掉 mousedown 默认行为
				const toolbar = this.$el && this.$el.querySelector('.toolbar')
				if (toolbar) {
					toolbar.addEventListener('mousedown', (event) => event.preventDefault())
				}

				const el = this.getH5Editor()
				if (!el) return

				// 让 execCommand 生成 span + style，而不是 <font> 标签
				document.execCommand('styleWithCSS', false, true)
				el.innerHTML = this.pendingHtml || ''
				this.bodyText = el.innerText || ''

				el.addEventListener('input', () => {
					this.bodyText = el.innerText || ''
				})
			},

			// ---------- 格式操作 ----------
			applyBold() {
				// #ifdef MP-WEIXIN
				if (this.editorCtx) this.editorCtx.format('bold')
				// #endif

				// #ifndef MP-WEIXIN
				this.focusH5Editor()
				document.execCommand('bold')
				this.syncH5Text()
				// #endif
			},
			applyColor(color) {
				// #ifdef MP-WEIXIN
				if (this.editorCtx) this.editorCtx.format('color', color)
				// #endif

				// #ifndef MP-WEIXIN
				this.focusH5Editor()
				document.execCommand('foreColor', false, color)
				this.syncH5Text()
				// #endif
			},
			focusH5Editor() {
				// #ifndef MP-WEIXIN
				const el = this.getH5Editor()
				if (el) el.focus()
				// #endif
			},
			syncH5Text() {
				// #ifndef MP-WEIXIN
				const el = this.getH5Editor()
				if (el) this.bodyText = el.innerText || ''
				// #endif
			},

			// ---------- 读取内容并保存 ----------
			getEditorHtml() {
				// #ifdef MP-WEIXIN
				return new Promise((resolve) => {
					if (!this.editorCtx) {
						resolve(this.pendingHtml || '')
						return
					}

					this.editorCtx.getContents({
						success: (res) => resolve((res && res.html) || ''),
						fail: () => resolve('')
					})
				})
				// #endif

				// #ifndef MP-WEIXIN
				const el = this.getH5Editor()
				return Promise.resolve(el ? el.innerHTML : this.pendingHtml || '')
				// #endif
			},
			async save() {
				if (this.saving) return

				const title = this.title.trim()
				const contentHtml = await this.getEditorHtml()
				const content = htmlToText(contentHtml)

				if (!title && !content) {
					uni.showToast({ title: '写点什么吧', icon: 'none' })
					return
				}

				const payload = { title, contentHtml }

				this.saving = true

				try {
					if (this.isEdit) {
						await this.$api.updateNote(this.noteId, payload)
					} else {
						await this.$api.addNote(payload)
					}

					uni.showToast({ title: '已保存', icon: 'success' })
					setTimeout(() => uni.navigateBack(), 300)
				} catch (error) {
					// 错误提示已在请求封装里统一处理
				} finally {
					this.saving = false
				}
			}
		}
	}
</script>

<style scoped lang="scss">
	.page {
		display: flex;
		flex-direction: column;
		height: 100vh;
		background-color: #ffffff;
		box-sizing: border-box;
	}

	.meta-row {
		display: flex;
		flex-shrink: 0;
		align-items: center;
		justify-content: space-between;
		padding: 16rpx 32rpx 0;
	}

	.meta {
		flex: 1;
		min-width: 0;
		font-size: 25rpx;
		color: #9aa0a8;
		overflow: hidden;
		text-overflow: ellipsis;
		white-space: nowrap;
	}

	.done {
		flex-shrink: 0;
		padding-left: 24rpx;
		font-size: 32rpx;
		font-weight: 500;
		color: #E8820C;
	}

	/* 文本样式工具条：加粗 + 颜色 */
	.toolbar {
		display: flex;
		flex-shrink: 0;
		align-items: center;
		padding: 12rpx 32rpx 0;
	}

	.bold-item {
		display: flex;
		align-items: center;
		justify-content: center;
		width: 56rpx;
		height: 56rpx;
		background-color: #f7f8fa;
		border: 2rpx solid #e6e9ef;
		border-radius: 12rpx;
		box-sizing: border-box;
	}

	.bold-text {
		font-size: 30rpx;
		font-weight: 700;
		color: #1f2d3d;
	}

	.color-list {
		display: flex;
		align-items: center;
		margin-left: 26rpx;
	}

	.color-item {
		width: 36rpx;
		height: 36rpx;
		margin-right: 22rpx;
		border-radius: 50%;
		box-shadow: inset 0 0 0 2rpx rgba(255, 255, 255, 0.6);
	}

	.title-input {
		flex-shrink: 0;
		height: 96rpx;
		padding: 0 32rpx;
		margin-top: 8rpx;
		font-size: 40rpx;
		font-weight: 600;
		color: #1f2d3d;
	}

	.title-placeholder {
		font-size: 40rpx;
		font-weight: 600;
		color: #c4cad3;
	}

	.editor-wrap {
		flex: 1;
		min-height: 0;
		padding: 8rpx 32rpx 24rpx;
		box-sizing: border-box;
	}

	.editor {
		width: 100%;
		height: 100%;
		font-size: 30rpx;
		line-height: 1.7;
		color: #1f2d3d;
		box-sizing: border-box;
	}

	.h5-editor {
		width: 100%;
		height: 100%;
		font-size: 30rpx;
		line-height: 1.7;
		color: #1f2d3d;
		outline: none;
		overflow-y: auto;
		box-sizing: border-box;
	}

	.h5-editor:empty::before {
		content: attr(data-placeholder);
		color: #c4cad3;
		pointer-events: none;
	}
</style>
