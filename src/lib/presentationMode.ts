import { privateLinkMode } from './privateLink';
export const presentationMode = !privateLinkMode && (import.meta.env.VITE_PRESENTATION_MODE === 'true'
  || (typeof window !== 'undefined' && new URLSearchParams(window.location.search).get('apresentacao') === '1'));
