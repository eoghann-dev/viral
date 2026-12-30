/// <reference types="vite/client" />

interface ImportMetaEnv {
  readonly VITE_APP_TITLE?: string;
  /** The 1v1 match server's address, e.g. https://viral-match.onrender.com (T-017). */
  readonly VITE_MATCH_SERVER_URL?: string;
}

interface ImportMeta {
  readonly env: ImportMetaEnv;
}
