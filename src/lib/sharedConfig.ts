/** Configuração pública do Firebase da escola (identificadores do app web, não são senhas). */
const env = import.meta.env;
export const firebaseConfig = {
  apiKey: env.VITE_FIREBASE_API_KEY,
  authDomain: env.VITE_FIREBASE_AUTH_DOMAIN,
  projectId: env.VITE_FIREBASE_PROJECT_ID,
  appId: env.VITE_FIREBASE_APP_ID,
};
/** Testes locais: usa os emuladores do Firebase (projeto demo-*), nunca o projeto real. */
export const useEmulators = env.VITE_FIREBASE_EMULATORS === 'true';
/** Base compartilhada ligada: login com Google e dados no Firestore da escola. */
export const sharedConfigured = env.VITE_ENABLE_INSTITUTIONAL_MODE === 'true'
  && Object.values(firebaseConfig).every(value => typeof value === 'string' && value.trim() !== '')
  && (!useEmulators || String(firebaseConfig.projectId).startsWith('demo-'));
