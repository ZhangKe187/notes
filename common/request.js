import { baseURL } from "./config"
export default (url,method,data)=>{
	return new Promise((resolve,reject)=>{
		uni.request({
			url:baseURL + url,
			method,
			data,
			success: (res) => {
				// console.log(res);
				resolve(res.data)
			},
			fail(err) {
				console.log(err);
				reject(err.errMsg)
			}
		})
	})
	
}