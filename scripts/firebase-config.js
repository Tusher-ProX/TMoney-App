/* Copies the public Web client ID from google-services.json into src/config/google.json. */
const fs = require('fs');
const path = require('path');

const root = path.join(__dirname, '..');
const source = path.join(root, 'android/app/google-services.json');
if (!fs.existsSync(source)) {
  console.log('No android/app/google-services.json: cloud backup stays disabled.');
  process.exit(0);
}
const json = JSON.parse(fs.readFileSync(source, 'utf8'));
const clients = json.client.filter(c => c.client_info.android_client_info.package_name === 'com.tmoney.app');
const web = clients.flatMap(c => c.oauth_client || []).find(c => c.client_type === 3);
if (!web) {
  console.error('google-services.json has no Web client for com.tmoney.app. Enable Google sign-in in Firebase and download it again.');
  process.exit(1);
}
fs.writeFileSync(path.join(root, 'src/config/google.json'), JSON.stringify({ webClientId: web.client_id }) + '\n');
console.log('Cloud backup enabled.');
