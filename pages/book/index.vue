<template>
	<view class="index">
		<scroll-view scroll-y class="menu flex_fdc" enable-flex v-if="data.length>0">
			<view class="menu_item flex_jc_ac fs28" v-for="(item,index) in data" :key="item.id" :class="{'menu_active':index==active,'btr20':index==active+1,'bbr20':index==active-1}" @click="active = index">
				{{item.name}}
			</view>
			<view class="flex1 menu_last" :class="{'btr20':active==data.length-1}"></view>
		</scroll-view>
		<scroll-view scroll-y class="content flex1">
			<block v-if="content">
				<view class="fs30">{{content.name}}</view>
				<view class="content_item mt30" v-for="item in content.children">
					<u--image :src="item.image" width="160rpx" height="160rpx" radius="10"></u--image>
					<view class="flex1 ml20 pt20 pb20">
						<view class="fs28">{{item.name}}</view>
					</view>
				</view>
			</block>
			<view v-if="!content" style="overflow: hidden;">
				<u-empty :show="!content" text="暂无内容" marginTop="100"></u-empty>
			</view>
		</scroll-view>
	</view>
</template>

<script>
	export default{
		data(){
			return{
				data:[],
				active:0,
			}
		},
		computed:{
			content(){
				return this.data[this.active]||''
			}
		},
		onLoad() {
			this.getData()
		},
		methods:{
			getData(){
				this.$api.getBook().then(res=>{
					this.data = res
				})
			}
		}
	}
</script>

<style scoped lang="scss">
	.index{
		height: 100vh;
		display: flex;
	}
	.menu{
		width: 200rpx;
		height: 100%;
		background-color: #ffffff;
		align-items: flex-start;
		.menu_item{
			height: 90rpx;
			width: 100%;
			background-color: #f7f7f7;
		}
		.menu_active{
			background-color: #ffffff;
		}
		.menu_last{
			background-color: #f7f7f7;
			width: 100%;
		}
	}
	.content{
		padding: 30rpx;
		height: 100%;
		box-sizing: border-box;
		.content_item{
			display: flex;
		}
	}
	.btr20{
		border-top-right-radius: 20rpx;
	}
	.bbr20{
		border-bottom-right-radius: 20rpx;
	}
</style>