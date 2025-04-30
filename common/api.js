import request from "./request"
// 获取 todos
export function getTodos(){
	return request('/todos','GET')
}
// 添加 todos
export function addTodos(data){
	return request('/todos','POST',data)
}
// 删除 todos
export function delTodos(id){
	return request('/todos/'+id,'DELETE')
}
// 获取 done
export function getDone(){
	return request('/done','GET')
}
// 添加 done
export function addDone(data){
	return request('/done','POST',data)
}
// 删除 done
export function delDone(id){
	return request('/done/'+id,'DELETE')
}

// 获取菜谱
export function getBook(){
	return request('/book','GET')
}