import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import type { Plugin } from 'postcss'

// The web and mobile versions use the same class names, so each stylesheet only applies while its version shows (<html data-view>).
// :where() adds no specificity: the rules beat each other exactly as written. Styles both versions use are left alone.
const BOTH = /\/src\/(styles\/|app\/(view|dev-fab)\.css|components\/(lumi-|heartbeat\.css|battery-day\.css|cut-list\.css|photos\.css|money-saved\.css|power-cuts\.css|panels-view\.css)|screens\/lumi\/lumi-orb\.css|screens\/settings\/widget\.css)/
const viewScope: Plugin = {
  postcssPlugin: 'view-scope',
  Once(root) {
    const file = (root.source?.input.file ?? '').replace(/\\/g, '/')
    if (!file.includes('/src/') || BOTH.test(file)) return
    const view = file.includes('/src/mobile/') ? 'mobile' : 'web'
    const scope = `:where([data-view="${view}"], [data-view="${view}"] *)`
    root.walkRules((rule) => {
      const up = rule.parent as { type: string; name?: string } | undefined
      if (up?.type === 'rule' || (up?.type === 'atrule' && up.name?.endsWith('keyframes'))) return
      rule.selectors = rule.selectors.map((s) => s.replace(/^([a-z][\w-]*|\*)?/i, `$1${scope}`)) // a tag name must stay first
    })
  },
}

export default defineConfig({ plugins: [react()], server: { port: 5173 }, css: { postcss: { plugins: [viewScope] } } })
