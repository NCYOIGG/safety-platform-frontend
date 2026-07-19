import axios, { AxiosError, type InternalAxiosRequestConfig } from 'axios'
import { ElMessage } from 'element-plus'
import type { ApiResponse } from '@/types/api'

const TOKEN_KEY='buildsafe_access_token'
export const tokenStorage={get:()=>sessionStorage.getItem(TOKEN_KEY),set:(value:string)=>sessionStorage.setItem(TOKEN_KEY,value),clear:()=>sessionStorage.removeItem(TOKEN_KEY)}
const request=axios.create({baseURL:import.meta.env.VITE_API_BASE_URL||'',timeout:15000,withCredentials:true})
let refreshing:Promise<string>|null=null

request.interceptors.request.use((config)=>{const token=tokenStorage.get();if(token)config.headers.Authorization=`Bearer ${token}`;return config})
request.interceptors.response.use((response)=>{if(response.config.responseType==='blob')return response.data as never;const body=response.data as ApiResponse<unknown>;if(body&&typeof body.code==='number'&&body.code!==0)return Promise.reject(new Error(body.message));return body.data as never},async(error:AxiosError<ApiResponse<unknown>>)=>{
 const config=error.config as (InternalAxiosRequestConfig&{_retried?:boolean})|undefined
 if(error.response?.status===401&&config&&!config._retried&&!config.url?.includes('/api/auth/refresh')){
  config._retried=true
  try{if(!refreshing)refreshing=axios.post<ApiResponse<{accessToken:string}>>(`${import.meta.env.VITE_API_BASE_URL||''}/api/auth/refresh`,{}, {withCredentials:true}).then(r=>{const token=r.data.data.accessToken;tokenStorage.set(token);return token}).finally(()=>refreshing=null);const token=await refreshing;config.headers.Authorization=`Bearer ${token}`;return request(config)}catch{tokenStorage.clear();if(location.pathname!='/login')location.href=`/login?redirect=${encodeURIComponent(location.pathname)}`;return Promise.reject(error)}
 }
 const status=error.response?.status;const messages:Record<number,string>={401:'登录状态已失效',403:'没有操作权限',404:'请求的资源不存在',409:'数据已被其他人修改，请刷新后重试',422:'提交的数据校验失败',500:'服务器暂时无法处理请求'}
 const trace=error.response?.data?.traceId||error.response?.headers?.['x-trace-id'];ElMessage.error(`${error.response?.data?.message||messages[status||0]||error.message}${trace?`（追踪号：${trace}）`:''}`);return Promise.reject(error)
})
export default request
