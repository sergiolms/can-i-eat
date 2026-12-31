import {afterEach,beforeEach,describe,expect,it,vi} from 'vitest';

const config = {
 VITE_FIREBASE_API_KEY:'test-web-api-key',
 VITE_FIREBASE_AUTH_DOMAIN:'test.invalid',
 VITE_FIREBASE_PROJECT_ID:'test-project',
 VITE_FIREBASE_STORAGE_BUCKET:'test.invalid',
 VITE_FIREBASE_MESSAGING_SENDER_ID:'123456789',
 VITE_FIREBASE_APP_ID:'1:123456789:web:test',
};
beforeEach(()=>{
 vi.resetModules();
 for(const key of Object.keys(config))vi.stubEnv(key,undefined);
 vi.stubEnv('VITE_FIREBASE_EMULATOR',undefined);
});
afterEach(()=>{vi.unstubAllEnvs();vi.unstubAllGlobals()});

describe('Firebase build-time settings',()=>{
 it('runs as a guest when Firebase is not configured',async()=>{
  const module=await import('../src/features/account/firebase-config');
  expect(module.FIREBASE_AVAILABLE).toBe(false);
  expect(module.CLOUD_SYNC_AVAILABLE).toBe(false);
 });
 it('enables optional accounts with complete configuration',async()=>{
  for(const [key,value] of Object.entries(config))vi.stubEnv(key,value);
  const module=await import('../src/features/account/firebase-config');
  expect(module.FIREBASE_AVAILABLE).toBe(true);
  expect(module.firebaseConfig.projectId).toBe(config.VITE_FIREBASE_PROJECT_ID);
 });
 it('does not enable accounts with a blank value',async()=>{
  for(const [key,value] of Object.entries(config))vi.stubEnv(key,value);
  vi.stubEnv('VITE_FIREBASE_API_KEY','  ');
  expect((await import('../src/features/account/firebase-config')).FIREBASE_AVAILABLE).toBe(false);
 });
 it('permits the demo emulator on localhost without web credentials',async()=>{
  vi.stubEnv('VITE_FIREBASE_EMULATOR','1');
  vi.stubGlobal('location',{hostname:'localhost'});
  const module=await import('../src/features/account/firebase-config');
  expect(module.USE_FIREBASE_EMULATOR).toBe(true);
  expect(module.CLOUD_SYNC_AVAILABLE).toBe(true);
 });
 it('never enables the emulator for a remote site',async()=>{
  vi.stubEnv('VITE_FIREBASE_EMULATOR','1');
  vi.stubGlobal('location',{hostname:'example.invalid'});
  const module=await import('../src/features/account/firebase-config');
  expect(module.USE_FIREBASE_EMULATOR).toBe(false);
  expect(module.FIREBASE_AVAILABLE).toBe(false);
 });
});
