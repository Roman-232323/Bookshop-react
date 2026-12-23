import { defineConfig } from "vite";
const target = "http://127.0.0.1:8000";
export default defineConfig({
  server: {
    port: 5173,
    strictPort: true,
    proxy: { "/api": target, "/media": target },
  },
});
