// Fail closed in the publish pipeline (never print configuration values).
const required = [
  'VITE_FIREBASE_API_KEY',
  'VITE_FIREBASE_AUTH_DOMAIN',
  'VITE_FIREBASE_PROJECT_ID',
  'VITE_FIREBASE_STORAGE_BUCKET',
  'VITE_FIREBASE_MESSAGING_SENDER_ID',
  'VITE_FIREBASE_APP_ID',
];
const missing = required.filter(name => !process.env[name]?.trim());
if (missing.length) {
  console.error('Missing Firebase build configuration: ' + missing.join(', '));
  console.error('Set the repository Actions secret and variables before publishing.');
  process.exitCode = 1;
}
if (process.env.VITE_FIREBASE_EMULATOR === '1') {
  console.error('The Firebase emulator cannot be enabled in a production deployment.');
  process.exitCode = 1;
}
