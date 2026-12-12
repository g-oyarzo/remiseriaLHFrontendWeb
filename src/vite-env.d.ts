/// <reference types="vite/client" />

interface ImportMetaEnv {
  readonly VITE_API_URL?: string;
  readonly VITE_REVERB_APP_KEY?: string;
  readonly VITE_REVERB_HOST?: string;
  readonly VITE_REVERB_PORT?: string;
  readonly VITE_REVERB_SCHEME?: string;
  readonly VITE_MAP_TILES_URL?: string;
  readonly VITE_MAP_ATTRIBUTION?: string;
  readonly VITE_MAP_CENTER?: string;
  readonly VITE_GEOCODING_URL?: string;
  readonly VITE_GEOCODING_COUNTRY?: string;
}

interface ImportMeta {
  readonly env: ImportMetaEnv;
}
