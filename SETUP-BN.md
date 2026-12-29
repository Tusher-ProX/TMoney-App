# Tmoney — চালানো, টেস্ট ও APK রিলিজ

## ১. ফাইল বসানো
zip টা `D:\Projects\personal-Hisab-App\Tmoney\TMoney-App` ফোল্ডারে extract করুন।
এতে `docs/`, `README.md`, `CHANGELOG.md` নেই, তাই আপনার ডকুমেন্ট বদলাবে না।

## ২. যা লাগবে
- Node.js 22 (22.13 বা নতুন)
- শুধু ফোনে/emulator এ চালাতে চাইলে: JDK 17 ও Android Studio (SDK সহ)

## ৩. টেস্ট (VS Code টার্মিনাল)
```powershell
npm ci
npm run check      # lint + typecheck + test
npm run android    # ফোন (USB debugging) বা emulator দরকার
```

## ৪. GitHub এ পুশ
```powershell
git add .
git update-index --chmod=+x android/gradlew
git commit -m "feat: Tmoney v1.0.0 implementation"
git push
```
`main` বা `develop` এ push করলে **CI** workflow টেস্ট চালাবে এবং debug APK build করে দেখবে।

## ৫. Signing key (একবারই)
```powershell
keytool -genkeypair -v -keystore tmoney-release.jks -alias tmoney -keyalg RSA -keysize 2048 -validity 10000
[Convert]::ToBase64String([IO.File]::ReadAllBytes("$PWD\tmoney-release.jks")) | Set-Clipboard
```
`keytool` না পেলে JDK এর `bin` ফোল্ডার থেকে চালান।

**খুব জরুরি:** `.jks` ফাইল আর পাসওয়ার্ড নিরাপদ জায়গায় রাখুন, repo ফোল্ডারের বাইরে।
হারালে পুরনো ব্যবহারকারীরা আর আপডেট ইনস্টল করতে পারবে না।

GitHub → repo → Settings → Secrets and variables → Actions → New repository secret:

| নাম | মান |
|---|---|
| `ANDROID_KEYSTORE_BASE64` | clipboard এর লেখা |
| `ANDROID_KEYSTORE_PASSWORD` | keystore পাসওয়ার্ড |
| `ANDROID_KEY_ALIAS` | `tmoney` |
| `ANDROID_KEY_PASSWORD` | key পাসওয়ার্ড (সাধারণত একই) |

## ৬. APK রিলিজ
CI সবুজ হলে:
```powershell
git tag v1.0.0
git push origin v1.0.0
```
Releases পেজে `Tmoney-v1.0.0.apk` আসবে।
- **সবাই ডাউনলোড করতে পারবে শুধু repo Public হলে।**
- ব্যবহারকারীকে ফোনে "Install unknown apps" অনুমতি দিতে হবে।
- পরের ভার্সন: `package.json` এর `version` বাড়ান, `npm install`, commit, তারপর একই নামে নতুন tag।

## ৭. Google cloud backup (ঐচ্ছিক)
এটা ছাড়াও অ্যাপ পুরো চলে, আর JSON export/import কাজ করে।

1. Firebase প্রজেক্ট খুলে Android app যোগ করুন, package: `com.tmoney.app`
2. SHA-1 যোগ করুন: `keytool -list -v -keystore tmoney-release.jks -alias tmoney`
3. Authentication → Google sign-in চালু করুন
4. Storage চালু করুন। এর জন্য **Blaze (pay-as-you-go) plan** লাগে, অর্থাৎ কার্ড যুক্ত করতে হয়। বাজেট alert দিয়ে রাখুন।
5. Rules deploy: `npx firebase-tools deploy --only storage`
6. `google-services.json` ডাউনলোড করে base64 করে secret `GOOGLE_SERVICES_JSON_BASE64` দিন।
   লোকাল টেস্টে ফাইলটা `android/app/` এ রেখে `npm run firebase:config` চালান
   (এতে বদলানো `src/config/google.json` commit করবেন না)।

## ৮. রিলিজের আগে ফোনে যা যাচাই করবেন
TM-DOC-006 §9 এর checklist পুরোটা। অটোমেটেড টেস্ট ফোনের UI, ফাইল picker, Google sign-in
বা ফোনের গতি যাচাই করে না।

## ৯. ডকুমেন্ট থেকে যেখানে ভিন্ন বা বাকি
- React Navigation এর বদলে সাধারণ নিজস্ব tab bar (কম native dependency)।
- Cash type, loan direction ও time slot dropdown নয়, পাশাপাশি বাটন।
- "Daily" backup শুধু অ্যাপ খোলা অবস্থায় যাচাই হয়; background task নেই।
- Component test ও Storage Rules এর emulator test লেখা হয়নি।
- ১০,০০০ রেকর্ডের গতি শুধু কম্পিউটারে মাপা হয়েছে, ফোনে নয় (NFR-01, NFR-02)।
- ফোনের তারিখ ভুল করে এগিয়ে রেখে অ্যাপ খুললে, আসল তারিখ সেখানে না পৌঁছানো পর্যন্ত estimate lock থাকবে।

## ১০. CHANGELOG এ যোগ করার জন্য
```
## 1.0.0
- Initial Android implementation of TM-DOC-001 to TM-DOC-006 (see SETUP-BN.md for known gaps).
```
