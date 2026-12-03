import { defineConfig } from 'vite';

export default defineConfig({
  publicDir: 'launcher/public',
  server: { proxy: { '/api/social': 'http://127.0.0.1:3000' } },
});
