import {afterEach,beforeEach,describe,expect,it,vi} from 'vitest';
const f = vi.hoisted(() => {
  const auth = {};
  return { auth, getAuth: vi.fn(() => auth), initializeAuth: vi.fn((_app: unknown, _options: unknown) => auth), popup: vi.fn(() => Promise.resolve({user:{uid:'demo'}})), reauth: vi.fn(() => Promise.resolve({})), resolver: {}, connect: vi.fn() };
});
vi.mock('firebase/app',()=>({getApps:()=>[],getApp:()=>({}),initializeApp:()=>({})}));
vi.mock('firebase/auth',()=>({ getAuth:f.getAuth, initializeAuth:f.initializeAuth, indexedDBLocalPersistence:{},browserLocalPersistence:{},browserSessionPersistence:{},browserPopupRedirectResolver:f.resolver,connectAuthEmulator:f.connect,GoogleAuthProvider:class{setCustomParameters(){}},onAuthStateChanged:vi.fn(),signInWithPopup:f.popup,signInWithCredential:vi.fn(),signOut:vi.fn(),deleteUser:vi.fn(),reauthenticateWithPopup:f.reauth }));
beforeEach(()=>{ vi.resetModules(); vi.clearAllMocks(); vi.stubEnv('VITE_FIREBASE_EMULATOR',undefined); });
afterEach(()=>{vi.unstubAllGlobals();vi.unstubAllEnvs();});
function mode(standalone:boolean, media=false){
  vi.stubGlobal('navigator',{standalone});
  vi.stubGlobal('window',{matchMedia:(query:string)=>({matches:media&&query.includes('standalone')})});
  vi.stubGlobal('location',{hostname:'localhost'});
}
describe('Google popup in installed PWA',()=>{
  it.each([[true,false],[false,true]])('prepares the official resolver before the tap (%s, %s)',async (ios,display)=>{
    mode(ios,display);
    const sdk=await import('../src/features/account/firebase-auth');
    expect(f.getAuth).toHaveBeenCalledOnce();
    expect(f.initializeAuth).not.toHaveBeenCalled();
    expect(f.popup).not.toHaveBeenCalled();
    const result=sdk.googleSignIn();
    expect(f.popup).toHaveBeenCalledWith(f.auth,expect.any(Object)); // synchronous invocation before yielding
    await result;
    await sdk.reauthenticate({uid:'demo'} as never);
    expect(f.reauth).toHaveBeenCalledWith({uid:'demo'},expect.any(Object));
  });
  it('does not proactively load the provider in ordinary guest sessions',async()=>{
    mode(false);
    const sdk=await import('../src/features/account/firebase-auth');
    expect(f.getAuth).not.toHaveBeenCalled();
    expect(f.initializeAuth.mock.calls[0][1]).not.toHaveProperty('popupRedirectResolver');
    const result=sdk.googleSignIn();
    expect(f.popup).toHaveBeenCalledWith(f.auth,expect.any(Object),f.resolver);
    await result;
  });
  it('does not prepare a live provider with the emulator even in installed mode',async()=>{
    mode(true);vi.stubEnv('VITE_FIREBASE_EMULATOR','1');
    await import('../src/features/account/firebase-auth');
    expect(f.getAuth).not.toHaveBeenCalled();
    expect(f.connect).toHaveBeenCalled();
  });
});
