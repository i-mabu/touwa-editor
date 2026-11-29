import { defineConfig } from "electron-vite";
import react from "@vitejs/plugin-react";

export default defineConfig({
  main: {
    build: {
      rollupOptions: {
        input: "src/main/main.ts",
        // 📝 node-pty is a native module that is loaded lazily at
        // runtime; it must stay out of the bundle.
        external: ["node-pty"],
      },
    },
  },
  preload: {
    build: {
      rollupOptions: { input: "src/preload/preload.ts" },
    },
  },
  renderer: {
    plugins: [react()],
  },
});
