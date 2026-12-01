import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// A tela fica em src/web. Em desenvolvimento, /api/ vai para o servidor Express (porta 3001).
// O padrão termina em "/" de propósito: "/api" também casaria com o módulo /api.ts da tela.
export default defineConfig({
  root: 'src/web',
  plugins: [react()],
  build: { outDir: '../../dist/web', emptyOutDir: true },
  server: {
    port: 5173,
    proxy: { '^/api/': 'http://localhost:3001' },
  },
});
