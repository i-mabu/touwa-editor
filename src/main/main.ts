// 🚀 Electron main entry point.
//
// 💡 Creates the single editor window with the hardened web
// preferences the security model requires, registers the IPC
// surface, and makes sure terminals, the language server and any
// debug session are torn down before the process exits.

import { app, BrowserWindow, shell } from "electron";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { dapDebugService } from "./debug/dap-debug-service.ts";
import { debugService } from "./debug/debug-service.ts";
import { registerIpc } from "./ipc/register-ipc.ts";
import { lspService } from "./lsp/lsp-service.ts";
import { terminalService } from "./terminal/terminal-service.ts";

const dirname = path.dirname(fileURLToPath(import.meta.url));

function createWindow(): void {
  const window = new BrowserWindow({
    width: 1400,
    height: 900,
    minWidth: 900,
    minHeight: 600,
    backgroundColor: "#10141c",
    webPreferences: {
      // 🛡️ sandbox有効時のpreloadはCommonJSのみ読み込める。
      preload: path.join(dirname, "../preload/preload.cjs"),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
    },
  });

  // 🛡️ The renderer never navigates: external https links go to the
  // OS browser, everything else is denied.
  window.webContents.setWindowOpenHandler(({ url }) => {
    if (url.startsWith("https://")) {
      void shell.openExternal(url);
    }
    return { action: "deny" };
  });
  window.webContents.on("will-navigate", (event, url) => {
    const devUrl = process.env.ELECTRON_RENDERER_URL;
    if (devUrl !== undefined && url.startsWith(devUrl)) return;
    const ownPage = pathToFileURL(
      path.join(dirname, "../renderer/index.html"),
    ).href;
    if (url === ownPage) return;
    event.preventDefault();
  });
  window.webContents.session.setPermissionRequestHandler(
    (_webContents, _permission, callback) => {
      callback(false);
    },
  );

  // 🚨 起動失敗を無言の真っ黒画面にしないため、preloadと読み込みの
  // 💡 失敗を必ずログへ残す（画面側でもエラー表示を出す）。
  window.webContents.on("preload-error", (_event, preloadPath, error) => {
    console.error(`Failed to load preload script: ${preloadPath}`, error);
  });
  window.webContents.on(
    "did-fail-load",
    (_event, errorCode, errorDescription, validatedURL) => {
      console.error(
        `Failed to load renderer: ${validatedURL} (${errorCode} ${errorDescription})`,
      );
    },
  );

  const devUrl = process.env.ELECTRON_RENDERER_URL;
  if (devUrl !== undefined) {
    void window.loadURL(devUrl);
  } else {
    void window.loadFile(path.join(dirname, "../renderer/index.html"));
  }
}

app.whenReady().then(() => {
  registerIpc({ userDataPath: app.getPath("userData") });
  createWindow();
  app.on("activate", () => {
    if (BrowserWindow.getAllWindows().length === 0) createWindow();
  });
});

app.on("window-all-closed", () => {
  if (process.platform !== "darwin") app.quit();
});

app.on("before-quit", () => {
  terminalService.killAll();
  void lspService.dispose();
  void debugService.dispose();
  void dapDebugService.dispose();
});
