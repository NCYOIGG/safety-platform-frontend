import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { describe, expect, it } from 'vitest'

const nginx = readFileSync(resolve(process.cwd(), 'nginx.conf'), 'utf8')
const compose = readFileSync(resolve(process.cwd(), 'docker-compose.yml'), 'utf8')

describe('Docker frontend reverse proxy', () => {
  it('keeps API calls same-origin and forwards them to the backend gateway', () => {
    expect(nginx).toContain('location /api/')
    expect(nginx).toContain('set $gateway_service http://gateway-service:9000;')
    expect(nginx).toContain('proxy_set_header Host $proxy_host;')
    expect(nginx).toContain('proxy_set_header X-Forwarded-Host $http_host;')
  })

  it('supports websocket upgrades and requests larger than the nginx default', () => {
    expect(nginx).toContain('location /ws/')
    expect(nginx).toContain('proxy_set_header Upgrade $http_upgrade;')
    expect(nginx).toContain('client_max_body_size 20m;')
  })

  it('joins the same external network as gateway-service', () => {
    expect(compose).toContain("name: '${BACKEND_NETWORK:-buildsafe-safety-net}'")
    expect(compose).toContain("VITE_API_BASE_URL: '${VITE_API_BASE_URL:-}'")
  })
})
