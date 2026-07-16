import type{App,DirectiveBinding}from'vue';import{useAuthStore}from'@/stores/auth'
export function installPermissionDirective(app:App){app.directive('permission',{mounted(el:HTMLElement,binding:DirectiveBinding<string|string[]>){const required=Array.isArray(binding.value)?binding.value:[binding.value];if(!required.some(code=>useAuthStore().hasPermission(code)))el.remove()}})}
