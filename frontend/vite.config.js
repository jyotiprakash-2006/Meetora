
import { defineConfig, transformWithOxc } from 'vite'
import react from '@vitejs/plugin-react'

// https://vite.dev/config/
export default defineConfig({
  plugins: [
    {
      name: 'treat-js-files-as-jsx',
      enforce: 'pre',
      async transform(code, id) {
        if (id.includes('node_modules')) return null

        if (!/src[\\/].*\.js$/.test(id)) return null

        return transformWithOxc(code, id, {
          lang: 'jsx',
        })
      },
    },
    react(),
  ],
})
