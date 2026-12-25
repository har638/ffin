import { defineConfig, loadEnv } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';

// FreelanceFin frontend — dev server proxies /api to the Express backend.
// The static prototype build uses relative assets and hash routing for Pages.
export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), '');
  const prototype = env.VITE_PROTOTYPE_MODE === 'true' || process.env.VITE_PROTOTYPE_MODE === 'true';

  return {
    base: prototype ? './' : '/',
    plugins: [react(), tailwindcss()],
    server: {
      host: '0.0.0.0',
      port: 5200,
      strictPort: true,
      // Arena preview (and any LAN host) must be allowed
      allowedHosts: true,
      proxy: {
        '/api': {
          target: 'http://127.0.0.1:4010',
          changeOrigin: true,
        },
      },
    },
  };
});
