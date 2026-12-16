import { GoogleAuthProvider, signInWithCredential, signInWithPopup, type Auth } from 'firebase/auth';

export function signInFixture(auth:Auth,provider:GoogleAuthProvider){
  if (!import.meta.env.DEV || window.location.hostname!=='127.0.0.1' || auth.app.options.projectId!=='demo-mentoria360') {
    throw new Error('Identidade de teste fora do emulador.');
  }
  const fixture=new URLSearchParams(window.location.search).get('conta-teste');
  if (!fixture || !/^[a-z-]+@school\.test$/.test(fixture)) return signInWithPopup(auth,provider);
  return signInWithCredential(auth,GoogleAuthProvider.credential(JSON.stringify({
    sub:fixture.split('@')[0],email:fixture,email_verified:true,displayName:fixture,
  })));
}
