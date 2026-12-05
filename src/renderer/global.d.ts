/// <reference types="vite/client" />
import type { KeyBoxApi } from "../main/preload.cjs";

declare global {
  interface Window {
    keybox: KeyBoxApi;
  }
}

export {};
