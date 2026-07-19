import { createApp } from 'vue'
import { createPinia } from 'pinia'
import ElementPlus from 'element-plus'
import zhCn from 'element-plus/es/locale/lang/zh-cn'
import 'element-plus/dist/index.css'
import App from './App.vue'
import router from './router'
import { setupGuards } from './router/guards'
import { installPermissionDirective } from './directives/permission'
import './styles/global.css'
const app=createApp(App)
app.use(createPinia())
setupGuards(router)
app.use(router)
app.use(ElementPlus,{locale:zhCn})
installPermissionDirective(app)
app.mount('#app')
