import request from './request';import type{AuthUser,TokenResponse}from '@/types/api'
export const authApi={
 sendEmailCode:(email:string)=>request.post<never,void>('/api/auth/email-code',{email}),
 sendPhoneCode:(phone:string)=>request.post<never,void>('/api/auth/phone-code',{phone}),
 register:(data:{username:string;realName:string;email:string;phone:string;verificationType:'EMAIL'|'PHONE';password:string;confirmPassword:string;verificationCode:string})=>request.post<never,void>('/api/auth/register',data),
 login:(data:{username:string;password:string;rememberMe:boolean})=>request.post<never,TokenResponse>('/api/auth/login',data),
 logout:()=>request.post<never,void>('/api/auth/logout'),me:()=>request.get<never,AuthUser>('/api/auth/me')}
