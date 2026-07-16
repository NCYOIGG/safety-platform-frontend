export interface ApiResponse<T> { code: number; message: string; data: T; traceId: string }
export interface PageResult<T> { records: T[]; total: number; page: number; size: number }
export interface AuthUser { id:number; username:string; realName:string; email:string; phone?:string; avatarUrl?:string; roles:string[]; permissions:string[]; createdAt:string; lastLoginTime?:string }
export interface TokenResponse { accessToken:string; expiresIn:number; user:AuthUser }
export interface MenuItem { id:number; parentId?:number; menuName:string; menuType:'DIRECTORY'|'MENU'|'BUTTON'; routeName?:string; routePath?:string; componentPath?:string; icon?:string; permissionCode?:string; sortOrder:number; visible:boolean; status:string; cacheable:boolean; children:MenuItem[] }
export interface OptionItem { id:number; code:string; name:string }
