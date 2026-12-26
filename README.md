# KitPVP — السيرفر + اللعبة

## التشغيل (يحتاج Node.js 22)
    npm ci
    npm start
افتح http://localhost:8080 — اللعبة تبدأ وتتصل بالسيرفر لحالها.

## من رابط GitHub
**Codespaces (اللعبة + السيرفر):** ارفع محتويات المجلد لمستودع بـ GitHub Desktop أو git (الرفع من الموقع حده 100 ملف واللعبة أكثر)، ثم Code > Codespaces > Create.
يثبت ويشغل ويفتح اللعبة تلقائياً. عشان غيرك يدخل: تبويب Ports > المنفذ 8080 > Port Visibility > Public، وأرسل لهم رابط المنفذ.
الـCodespace ينطفي إذا تركته، فهو مو استضافة دائمة.

**GitHub Pages (اللعبة فقط):** Pages ما يشغل سيرفر. شغل السيرفر في استضافة تدعم Node و WebSocket، ثم:
1. Settings > Pages > Source = GitHub Actions
2. Settings > Secrets and variables > Actions > Variables: أضف `SERVER_URL` = `wss://عنوان-سيرفرك`
3. ارفع على فرع main (أو شغل workflow اسمه pages)

## التعديل على اللعبة
والسيرفر شغال، أي حفظ داخل `game/` يعيد البناء، والصفحات المفتوحة تتحدث خلال ثواني (اللاعب يرجع للقائمة).

- `game/extensions/pvpInput.js` — إضافتك، عدلها مباشرة
- `game/project.json` — البلوكات والمتغيرات
- `game/assets/` — الصور والأصوات

للتعديل بالمحرر:
    npm run export                  # يطلع game.sb3
    npm run import -- MyGame.sb3    # بعد الحفظ من turbowarp.org/editor

## كيف يشتغل
`tools/build.js` يجمع `game/` ويغلفه بـ TurboWarp Packager الرسمي (3.14.0) إلى `public/index.html`،
وفيها TurboWarp VM والـrenderer والـcompiler نفسهم. إعدادات `_twconfig_` مطبقة (FPS = 0 يعني حسب الشاشة، 640×400، HQ pen).
`tools/autoconnect.js` يعدل النسخة المبنية فقط عشان تتصل تلقائياً.
إذا فشل البناء تبقى آخر نسخة ناجحة شغالة.

## ملاحظات
- `accounts.json` (حسابات اللاعبين) مستثنى من git. لا ترفعه.
- المتصفح ما يسمح بقفل الماوس أو تشغيل الصوت قبل أول ضغطة من اللاعب.
- تعديل `server.js` يحتاج إعادة تشغيل السيرفر.
