// 🧩 Monaco self-hosting setup.
//
// 💡 Points @monaco-editor/react at the bundled monaco-editor package
// instead of the default CDN loader, and registers the language
// workers as bundled module workers. Without this the packaged
// app would need network access to show an editor at all.

import { loader } from "@monaco-editor/react";
import * as monaco from "monaco-editor";
// 💡 monaco-editor 0.58のexports仕様に合わせ、esm/vsを省いたパスで読み込む
import editorWorker from "monaco-editor/editor/editor.worker?worker";
import jsonWorker from "monaco-editor/language/json/json.worker?worker";
import cssWorker from "monaco-editor/language/css/css.worker?worker";
import htmlWorker from "monaco-editor/language/html/html.worker?worker";
import tsWorker from "monaco-editor/language/typescript/ts.worker?worker";
import { COLOR_THEMES } from "../shared/color-themes.ts";

type MonacoEnvironmentShape = {
  getWorker: (workerId: string, label: string) => Worker;
};

const globalScope = self as unknown as {
  MonacoEnvironment?: MonacoEnvironmentShape;
};

globalScope.MonacoEnvironment = {
  getWorker(_workerId: string, label: string): Worker {
    if (label === "json") return new jsonWorker();
    if (label === "css" || label === "scss" || label === "less") {
      return new cssWorker();
    }
    if (label === "html" || label === "handlebars" || label === "razor") {
      return new htmlWorker();
    }
    if (label === "typescript" || label === "javascript") {
      return new tsWorker();
    }
    return new editorWorker();
  },
};

// 🎨 Register one Monaco theme per built-in color theme; the
// active one is selected through the Editor theme prop.
for (const theme of COLOR_THEMES) {
  monaco.editor.defineTheme(theme.id, {
    base: theme.monacoBase,
    inherit: true,
    rules: [],
    colors: theme.monacoColors,
  });
}

loader.config({ monaco });
