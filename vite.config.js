import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import process from "node:process";

export default defineConfig({
  plugins: [react()],
  build: {
    rollupOptions: {
      input: ["index.html", "wedding.html"],
    },
  },
  server: {
    proxy: {
      "/api": {
        target: process.env.INVITATION_API_PROXY || "https://backend.test",
        changeOrigin: true,
        secure: false,
      },
    },
  },
});
