import { describe, it, expect } from 'vitest'
import { mount } from '@vue/test-utils'
import App from '../App.vue'
describe('应用入口', () => {
  it('渲染路由视图', () => {
    const wrapper = mount(App, { global: { stubs: { RouterView: { template: '<main>平台入口</main>' } } } })
    expect(wrapper.text()).toContain('平台入口')
  })
})
