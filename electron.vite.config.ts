import { defineConfig } from "electron-vite";
import react from "@vitejs/plugin-react";

export default defineConfig({
  main: {
    build: {
      rollupOptions: {
        input: {
          main: "src/main/main.ts",
          // 🧩 Extension Host は拡張ごとに fork する別プロセスの入口。
          "extension-host": "src/main/extensions/extension-host.ts",
        },
        // 📝 node-pty is a native module that is loaded lazily at
        // runtime; it must stay out of the bundle.
        external: ["node-pty"],
      },
    },
  },
  preload: {
    build: {
      rollupOptions: {
        input: "src/preload/preload.ts",
        // 🛡️ sandbox有効時のpreloadはESM importを使えないため、
        // 💡 必ずCommonJS（.cjs）で出力する。ESMのままだと実機で
        // 💡 preloadが読み込めず window.touwa が無くなり真っ黒になる。
        output: { format: "cjs", entryFileNames: "[name].cjs" },
      },
    },
  },
  renderer: {
    plugins: [react()],
  },
});
