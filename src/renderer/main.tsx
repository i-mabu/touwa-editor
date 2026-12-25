// 🚪 Renderer entry point.
//
// 💡 Monaco is self-hosted (see monaco-setup) before the app mounts,
// so the packaged editor works fully offline.

import { Component, StrictMode } from "react";
import type { ErrorInfo, ReactNode } from "react";
import { createRoot } from "react-dom/client";
import "./monaco-setup.ts";
import App from "./App.tsx";
import "./styles.css";

// 🚨 起動失敗時の表示。preloadが読み込めない等の理由で初期化に
// 💡 失敗しても、無言の真っ黒画面にはせず理由を表示する。
function showStartupError(container: HTMLElement, message: string): void {
  container.replaceChildren();
  const box = document.createElement("div");
  box.setAttribute("role", "alert");
  box.style.cssText =
    "margin:48px auto;max-width:640px;padding:24px;" +
    "font-family:system-ui,sans-serif;color:#d9e1ee;" +
    "background:#171d28;border:1px solid #2b3443;border-radius:8px";
  const title = document.createElement("h1");
  title.textContent = "Touwa Editor を起動できませんでした";
  title.style.cssText = "font-size:18px;margin:0 0 12px";
  const body = document.createElement("p");
  body.textContent = message;
  body.style.cssText = "margin:0;line-height:1.6;white-space:pre-wrap";
  box.append(title, body);
  container.append(box);
}

type StartupBoundaryProps = { children: ReactNode };
type StartupBoundaryState = { message: string | null };

// 🧯 初期化・描画中の例外で画面全体が消えないよう受け止める。
class StartupBoundary extends Component<
  StartupBoundaryProps,
  StartupBoundaryState
> {
  state: StartupBoundaryState = { message: null };

  static getDerivedStateFromError(error: unknown): StartupBoundaryState {
    return {
      message:
        error instanceof Error ? error.message : "不明なエラーが発生しました。",
    };
  }

  componentDidCatch(error: unknown, info: ErrorInfo): void {
    console.error("Renderer startup failed", error, info.componentStack);
  }

  render(): ReactNode {
    if (this.state.message !== null) {
      return (
        <div
          role="alert"
          style={{
            margin: "48px auto",
            maxWidth: 640,
            padding: 24,
            fontFamily: "system-ui, sans-serif",
            color: "#d9e1ee",
            background: "#171d28",
            border: "1px solid #2b3443",
            borderRadius: 8,
          }}
        >
          <h1 style={{ fontSize: 18, margin: "0 0 12px" }}>
            Touwa Editor を起動できませんでした
          </h1>
          <p style={{ margin: 0, lineHeight: 1.6, whiteSpace: "pre-wrap" }}>
            {this.state.message}
          </p>
        </div>
      );
    }
    return this.props.children;
  }
}

const container = document.getElementById("root");
if (container === null) {
  throw new Error("Root element not found.");
}

// 🌉 preloadブリッジが無いままAppを描画すると、effect内の参照で
// 💡 例外になり画面が消えるため、先に確認して理由を表示する。
if (typeof window.touwa === "undefined") {
  showStartupError(
    container,
    "preloadブリッジ（window.touwa）を読み込めませんでした。" +
      "アプリを再インストールするか、開発者へこの表示を伝えてください。",
  );
} else {
  try {
    createRoot(container).render(
      <StrictMode>
        <StartupBoundary>
          <App />
        </StartupBoundary>
      </StrictMode>,
    );
  } catch (error) {
    showStartupError(
      container,
      error instanceof Error ? error.message : "不明なエラーが発生しました。",
    );
  }
}
