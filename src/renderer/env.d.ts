/// <reference types="vite/client" />

import type { TouwaApi } from "../preload/preload.ts";

declare global {
  interface Window {
    touwa: TouwaApi;
  }
}

export {};
