<template>
	<view class="content">
		<u--input v-model="title" class="fs28" placeholder="添加计划" prefixIcon="plus" maxlength="-1" @confirm="handleInput"></u--input>
		<view class="mt30" v-if="todos.length>0">
			<u-checkbox-group @change="changeTodos">
				<view class="flex1">
					<view class="title" @click="todos_show = !todos_show">
						<view :style="{'transform':todos_show?'rotate(0deg)':'rotate(-90deg)'}">
							<u-icon name="arrow-down-fill" size="12"></u-icon>
						</view>
						<view class="fs28 ml10">进行中 {{todos.length}}项</view>
					</view>
					<view v-show="todos_show">
						<u-swipe-action v-show="todos_show">
							<u-swipe-action-item :options="option" v-for="item in todos" :key="item.id" @click="delTodos2(item.id)">
								<view class="todos_item u-border-bottom">
									<u-checkbox size="16" :name="item.id"></u-checkbox>
									{{item.content}}
								</view>
							</u-swipe-action-item>
						</u-swipe-action>
					</view>
				</view>
			</u-checkbox-group>
		</view>
		<view class="mt30" v-if="done.length>0">
			<u-checkbox-group @change="changeDone">
				<view class="flex1">
					<view class="title" @click="done_show = !done_show">
						<view :style="{'transform':done_show?'rotate(0deg)':'rotate(-90deg)'}">
							<u-icon name="arrow-down-fill" size="12"></u-icon>
						</view>
						<view class="fs28 ml10">已完成 {{done.length}}项</view>
					</view>
					<view v-show="done_show">
						<u-swipe-action >
							<u-swipe-action-item :options="option" v-for="item in done" :key="item.id" @click="delDone2(item.id)">
								<view class="done_item colorgrey u-border-bottom">
									<u-checkbox size="16" :name="item.id" checked></u-checkbox>
									{{item.content}}
								</view>
							</u-swipe-action-item>
						</u-swipe-action>
					</view>
				</view>
			</u-checkbox-group>
		</view>
		<u-empty :show="todos.length==0 && done.length==0" text="暂无计划" marginTop="100">
			<view class="fs28 mt20 colorgrey">在输入框中记录事情吧</view>
		</u-empty>
	</view>
</template>

<script>
	export default {
		data() {
			return {
				title: '',
				todos:[],
				done:[],
				option:[
					{
						text: '删除',
						style: {
							backgroundColor: '#f56c6c',
						},
					},
				],
				todos_show:true,
				done_show:true
			}
		},
		computed:{
			done_ids(){
				return this.done.map(v=>v.id)
			}
		},
		onLoad() {
			this.getTodos()
			this.getDone()
		},
		methods: {
			handleInput(){
				if(!this.title) return
				this.addTodos(this.title)
			},
			getTodos() {
				this.$api.getTodos().then(res=>{
					this.todos = res
					this.todos_show = true
				})
			},
			getDone() {
				this.$api.getDone().then(res=>{
					this.done = res
					this.done_show = true
				})
			},
			changeTodos(e){
				setTimeout(()=>{
					if(e[0]){
						let content = (this.todos.find(v=>v.id==e[0]))?.content
						this.delTodos(e[0])
						if(content) this.addDone(content)
					}
				},400)
			},
			delTodos(id){
				this.$api.delTodos(id).then(res=>{
					this.getTodos()
				})
			},
			addTodos(content){
				this.$api.addTodos({
					content:content
				}).then(res=>{
					this.title = ''
					this.getTodos()
				})
			},
			addDone(content){
				this.$api.addDone({
					content:content
				}).then(res=>{
					this.getDone()
				})
			},
			changeDone(e){
				setTimeout(()=>{
					let id = ''
					if(e.length>0){
						id = this.done_ids.find(v=>!e.includes(v))
					}else{
						id = this.done_ids[0]
					}
					let content = (this.done.find(v=>v.id==id))?.content
					this.delDone(id)
					if(content) this.addTodos(content)
				},400)
			},
			delDone(id){
				this.$api.delDone(id).then(res=>{
					this.getDone()
				})
			},
			delTodos2(id){
				uni.showModal({
					title: '提示',
					content: '确定要删除此项？',
					success: res=> {
						if (res.confirm) {
							this.delTodos(id)
						} else if (res.cancel) {
							console.log('用户点击取消');
						}
					}
				})
			},
			delDone2(id){
				uni.showModal({
					title: '提示',
					content: '确定要删除此项？',
					success: res=> {
						if (res.confirm) {
							this.delDone(id)
						} else if (res.cancel) {
							console.log('用户点击取消');
						}
					}
				})
			}
		}
	}
</script>

<style scoped lang="scss">
	.content{
		padding: 30rpx;
		.title{
			height: 90rpx;
			display: flex;
			align-items:center;
		}
		.todos_item,.done_item{
			height: 90rpx;
			display: flex;
			align-items:center;
			padding: 0 20rpx;
		}
	}
</style>
