import request from './request';import type{AuthUser,TokenResponse}from '@/types/api'
export const authApi={
 sendCode:(email:string)=>request.post<never,void>('/api/auth/email-code',{email}),
 register:(data:{username:string;realName:string;email:string;password:string;confirmPassword:string;verificationCode:string})=>request.post<never,void>('/api/auth/register',data),
 login:(data:{username:string;password:string;rememberMe:boolean})=>request.post<never,TokenResponse>('/api/auth/login',data),
 logout:()=>request.post<never,void>('/api/auth/logout'),me:()=>request.get<never,AuthUser>('/api/auth/me')}
