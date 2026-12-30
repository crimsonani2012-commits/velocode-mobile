# VeloCode Mobile IDE

بيئة برمجة احترافية للموبايل مستوحاة من **VS Code** وحزمة **Android APK** جاهزة للتثبيت.

## المميزات الرئيسية
- **محرر أكواد متعدد اللغات (CodeMirror 6):** يدعم أكثر من 18 لغة (`JS/TS/JSX/TSX`, `Python`, `HTML`, `CSS`, `JSON`, `Java`, `Kotlin`, `C/C++`, `Rust`, `Go`, `PHP`, `SQL`, `Markdown`, `XML`, `YAML`, `Shell`) مع تلوين الأكواد، طي الأكواد، تطابق الأقواس، خريطة مصغرة، والتفاف الأسطر.
- **الإكمال التلقائي والتشخيص الفوري:** اقتراحات واعية باللغة وقصاصات جاهزة (Snippets) وكشف أخطاء الصياغة وJSON وTODO/FIXME.
- **مساعد الذكاء الاصطناعي:** وضع محلي سريع بدون إنترنت (اقتراحات مضمنة، شرح، فحص أخطاء، إعادة هيكلة، اختبارات، توثيق) مع دعم اختياري لـ **OpenAI / Ollama** و**Google Gemini API**.
- **الطرفية المدمجة:** أوامر المشروع (`ls`, `tree`, `cat`, `touch`, `rm`, `grep`, `wc`, `node`, `run`, `git`, `env`) بالإضافة إلى تنفيذ أوامر Android shell داخل التطبيق.
- **مصحح الأخطاء (Debugger):** نقاط توقف، تتبع خطوة بخطوة، معاينة المتغيرات ومكدس الاستدعاءات، مراقبة التعبيرات (Watch)، ومعاينة حية لملفات الويب وMarkdown.
- **Git محلي وعن بُعد (GitHub):** إدارة الفروع، `Stage/Unstage`، `Commit`، عارض فروقات LCS، ومزامنة `Pull / Push` مع GitHub عبر Personal Access Token.
- **متجر الإضافات وبيئات التشغيل:** 12 إضافة فعّالة، إدارة بيئات التشغيل، ومحرر متغيرات البيئة `.env`.
- **تخصيص كامل للموبايل:** عربية RTL / إنجليزية LTR، 6 سمات لونية، موضع شريط الأدوات (أسفل/يسار/يمين)، شريط رموز سريعة قابل للتخصيص، اهتزاز اللمس (Haptics)، ولوحة الأوامر السريعة.

## البناء والتطوير

### 1. تطبيق الويب (React + Vite + TypeScript)
```bash
npm install
npm run typecheck
npm run build
```

### 2. تطبيق Android APK
```bash
cp -r dist/* android/app/src/main/assets/www/
gradle assembleDebug --no-daemon -p android
```

### 3. توقيع نسخة الإصدار (Release APK)
أنشئ مفتاح التوقيع الخاص بك وملف `android/keystore.properties` (مُستبعَدان تلقائيًا من Git عبر `.gitignore`):
```properties
storeFile=velocoder-release.jks
storePassword=YOUR_STORE_PASSWORD
keyAlias=velocode-release
keyPassword=YOUR_KEY_PASSWORD
```
ثم شغّل:
```bash
gradle assembleRelease --no-daemon -p android
```
