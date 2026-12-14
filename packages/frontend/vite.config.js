import basicSsl from '@vitejs/plugin-basic-ssl'
import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

// https://vite.dev/config/
export default defineConfig(({ mode }) => {
  // `npm run dev:phone`: reachable from the local network, over HTTPS because
  // browsers only open the camera on HTTPS (or localhost).
  const phone = mode === 'phone'

  return {
    plugins: [react(), phone && basicSsl()],
    server: {
      host: phone,
      proxy: { '/api': 'http://localhost:3000' },
    },
  }
})
