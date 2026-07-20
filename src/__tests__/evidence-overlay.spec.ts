import { mount } from '@vue/test-utils'
import { describe, expect, it } from 'vitest'
import EvidenceOverlay from '@/components/EvidenceOverlay/EvidenceOverlay.vue'

describe('证据目标框', () => {
  it('将归一化坐标准确换算为百分比定位', () => {
    const wrapper = mount(EvidenceOverlay, {
      props: {
        riskType: 'SMOKING',
        boxes: [
          { order: 0, confidence: 0.97, x: 0.56, y: 0.38, width: 0.315, height: 0.6 },
        ],
      },
    })

    const box = wrapper.get('.target-box')
    expect(box.attributes('style')).toContain('left: 56%')
    expect(box.attributes('style')).toContain('top: 38%')
    expect(box.attributes('style')).toContain('width: 31.5%')
    expect(box.attributes('style')).toContain('height: 60%')
    expect(box.text()).toContain('现场吸烟 97.0%')
  })

  it('使用中文显示未佩戴口罩风险', () => {
    const wrapper = mount(EvidenceOverlay, {
      props: {
        riskType: 'NO_MASK',
        boxes: [{ order: 0, confidence: 0.91, x: 0.2, y: 0.2, width: 0.3, height: 0.4 }],
      },
    })

    expect(wrapper.get('.target-box').text()).toContain('未佩戴口罩 91.0%')
  })
})
