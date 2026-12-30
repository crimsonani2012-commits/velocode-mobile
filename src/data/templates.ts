import type { IDEProject, SupportedLanguage } from '../types/ide';

export function detectLanguage(filePath: string): SupportedLanguage {
  const lower = filePath.toLowerCase();
  const base = lower.split('/').pop() || lower;
  if (base === '.env' || base.startsWith('.env.')) return 'env';
  if (base === 'dockerfile' || base.endsWith('.sh') || base.endsWith('.bash') || base.endsWith('.zsh')) return 'shell';
  const ext = base.includes('.') ? base.split('.').pop() || '' : '';
  switch (ext) {
    case 'js':
    case 'mjs':
    case 'cjs':
      return 'javascript';
    case 'ts':
    case 'mts':
      return 'typescript';
    case 'jsx':
      return 'jsx';
    case 'tsx':
      return 'tsx';
    case 'py':
      return 'python';
    case 'html':
    case 'htm':
      return 'html';
    case 'css':
    case 'scss':
    case 'less':
      return 'css';
    case 'json':
    case 'jsonc':
      return 'json';
    case 'java':
      return 'java';
    case 'kt':
    case 'kts':
      return 'kotlin';
    case 'cpp':
    case 'cc':
    case 'cxx':
    case 'hpp':
      return 'cpp';
    case 'c':
    case 'h':
      return 'c';
    case 'rs':
      return 'rust';
    case 'go':
      return 'go';
    case 'php':
      return 'php';
    case 'sql':
      return 'sql';
    case 'md':
    case 'markdown':
      return 'markdown';
    case 'xml':
    case 'svg':
      return 'xml';
    case 'yml':
    case 'yaml':
      return 'yaml';
    default:
      return 'plaintext';
  }
}

export function getLanguageBadge(lang: SupportedLanguage): { label: string; color: string } {
  const map: Record<SupportedLanguage, { label: string; color: string }> = {
    javascript: { label: 'JS', color: '#f7df1e' },
    typescript: { label: 'TS', color: '#3178c6' },
    jsx: { label: 'JSX', color: '#61dafb' },
    tsx: { label: 'TSX', color: '#38bdf8' },
    python: { label: 'PY', color: '#3776ab' },
    html: { label: 'HTML', color: '#e34f26' },
    css: { label: 'CSS', color: '#2965f1' },
    json: { label: '{}', color: '#cbcb41' },
    java: { label: 'JAVA', color: '#ea8c25' },
    kotlin: { label: 'KT', color: '#7f52ff' },
    cpp: { label: 'C++', color: '#00599c' },
    c: { label: 'C', color: '#5c6bc0' },
    rust: { label: 'RS', color: '#dea584' },
    go: { label: 'GO', color: '#00add8' },
    php: { label: 'PHP', color: '#8993be' },
    sql: { label: 'SQL', color: '#e38c00' },
    markdown: { label: 'MD', color: '#519aba' },
    xml: { label: 'XML', color: '#e37933' },
    shell: { label: 'SH', color: '#4eaa25' },
    yaml: { label: 'YML', color: '#cb171e' },
    env: { label: 'ENV', color: '#ecd53f' },
    plaintext: { label: 'TXT', color: '#8d8d92' },
  };
  return map[lang] ?? map.plaintext;
}

export function createStarterProjects(): IDEProject[] {
  const now = Date.now();
  return [
    {
      id: 'proj-web-starter',
      name: 'velocoder-web-demo',
      description: 'تطبيق ويب تفاعلي مع HTML / CSS / JavaScript ومصحح أخطاء',
      createdAt: now,
      updatedAt: now,
      activeRuntimeId: 'rt-js',
      env: {
        APP_ENV: 'development',
        APP_NAME: 'VeloCode Demo',
        API_BASE_URL: 'https://api.example.com/v1',
        DEBUG_MODE: 'true',
      },
      files: [
        {
          id: 'f-app-js',
          path: 'src/app.js',
          name: 'app.js',
          language: 'javascript',
          modifiedAt: now,
          content: `// VeloCode Mobile IDE — مثال تفاعلي متعدد الميزات
// جرّب الضغط على زر "تشغيل" أو إضافة نقطة توقف بجانب أي سطر!

const tasks = [
  { id: 1, title: 'تصميم واجهة المحرر', done: true, priority: 2 },
  { id: 2, title: 'تفعيل الإكمال التلقائي والذكاء الاصطناعي', done: true, priority: 3 },
  { id: 3, title: 'اختبار الطرفية المدمجة و Git', done: false, priority: 1 },
];

// TODO: أضف دعم التصفية حسب الأولوية
function calculateStats(items) {
  let completed = 0;
  let pending = 0;
  let score = 0;

  for (const item of items) {
    if (item.done) {
      completed += 1;
      score += item.priority * 10;
    } else {
      pending += 1;
    }
  }

  const rate = items.length > 0 ? Math.round((completed / items.length) * 100) : 0;
  return { total: items.length, completed, pending, score, rate };
}

function addTask(title, priority = 2) {
  const nextId = tasks.length + 1;
  tasks.push({ id: nextId, title, done: false, priority });
  console.log('تمت إضافة مهمة:', title);
  return tasks[tasks.length - 1];
}

const stats = calculateStats(tasks);
console.log('إحصائيات المشروع:', JSON.stringify(stats));

addTask('تصدير التطبيق بصيغة APK', 3);
const updated = calculateStats(tasks);
console.log('نسبة الإنجاز:', updated.rate + '%');
console.log('إجمالي النقاط:', updated.score);
`,
        },
        {
          id: 'f-index-html',
          path: 'index.html',
          name: 'index.html',
          language: 'html',
          modifiedAt: now,
          content: `<!DOCTYPE html>
<html lang="ar" dir="rtl">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>تطبيق VeloCode التجريبي</title>
  <link rel="stylesheet" href="src/styles.css" />
</head>
<body>
  <main class="card">
    <div class="badge">VeloCode Live Preview</div>
    <h1>مرحبًا بك في بيئة البرمجة المحمولة</h1>
    <p>عدّل ملفات HTML و CSS و JavaScript ثم اضغط على تبويب <strong>معاينة حية</strong> لرؤية التغييرات فورًا.</p>
    <div class="stats">
      <div class="stat">
        <span id="counter">0</span>
        <small>نقرات</small>
      </div>
      <div class="stat">
        <span>18+</span>
        <small>لغة برمجة</small>
      </div>
      <div class="stat">
        <span>APK</span>
        <small>جاهز للموبايل</small>
      </div>
    </div>
    <button id="btn-inc" type="button">اضغط للتجربة +1</button>
  </main>
  <script>
    let count = 0;
    const btn = document.getElementById('btn-inc');
    const counter = document.getElementById('counter');
    btn.addEventListener('click', () => {
      count += 1;
      counter.textContent = String(count);
    });
  </script>
</body>
</html>
`,
        },
        {
          id: 'f-styles-css',
          path: 'src/styles.css',
          name: 'styles.css',
          language: 'css',
          modifiedAt: now,
          content: `:root {
  color-scheme: dark;
  --bg: #0f172a;
  --card: #1e293b;
  --accent: #38bdf8;
  --text: #f1f5f9;
  --muted: #94a3b8;
}

* {
  box-sizing: border-box;
  margin: 0;
  padding: 0;
}

body {
  min-height: 100vh;
  display: grid;
  place-items: center;
  padding: 24px;
  font-family: system-ui, -apple-system, sans-serif;
  background: radial-gradient(circle at top right, #1e3a5f, var(--bg) 60%);
  color: var(--text);
}

.card {
  width: min(100%, 420px);
  padding: 28px;
  border-radius: 20px;
  background: var(--card);
  border: 1px solid rgba(148, 163, 184, 0.2);
  box-shadow: 0 24px 50px rgba(0, 0, 0, 0.35);
  text-align: center;
}

.badge {
  display: inline-block;
  padding: 4px 12px;
  margin-bottom: 14px;
  font-size: 12px;
  font-weight: 600;
  color: var(--accent);
  background: rgba(56, 189, 248, 0.14);
  border-radius: 999px;
}

h1 {
  font-size: 22px;
  margin-bottom: 10px;
}

p {
  font-size: 14px;
  line-height: 1.7;
  color: var(--muted);
  margin-bottom: 20px;
}

.stats {
  display: grid;
  grid-template-columns: repeat(3, 1fr);
  gap: 10px;
  margin-bottom: 20px;
}

.stat {
  padding: 12px 8px;
  border-radius: 12px;
  background: rgba(15, 23, 42, 0.55);
}

.stat span {
  display: block;
  font-size: 20px;
  font-weight: 700;
  color: var(--accent);
}

.stat small {
  font-size: 11px;
  color: var(--muted);
}

button {
  width: 100%;
  padding: 13px 18px;
  border: none;
  border-radius: 12px;
  font-size: 15px;
  font-weight: 600;
  color: #0b1120;
  background: linear-gradient(135deg, #38bdf8, #0ea5e9);
  cursor: pointer;
}
`,
        },
        {
          id: 'f-main-py',
          path: 'scripts/analyzer.py',
          name: 'analyzer.py',
          language: 'python',
          modifiedAt: now,
          content: `"""محلل بسيط لبيانات المشروع بلغة Python"""
from dataclasses import dataclass
from typing import List


@dataclass
class Task:
    title: str
    done: bool
    hours: float


def summarize(tasks: List[Task]) -> dict:
    total_hours = sum(t.hours for t in tasks)
    done_count = sum(1 for t in tasks if t.done)
    return {
        "total": len(tasks),
        "completed": done_count,
        "remaining": len(tasks) - done_count,
        "total_hours": round(total_hours, 2),
    }


if __name__ == "__main__":
    sample = [
        Task("Build Code Editor", True, 4.5),
        Task("Integrate AI Assistant", True, 3.0),
        Task("Package Android APK", False, 1.5),
    ]
    print("Summary:", summarize(sample))
`,
        },
        {
          id: 'f-helper-kt',
          path: 'android/Greeter.kt',
          name: 'Greeter.kt',
          language: 'kotlin',
          modifiedAt: now,
          content: `package com.velocoder.demo

data class Developer(val name: String, val role: String)

fun greet(dev: Developer): String {
    return "أهلًا يا \${dev.name} — \${dev.role} 🚀"
}

fun main() {
    val dev = Developer(name = "أحمد", role = "مطور أندرويد")
    println(greet(dev))
}
`,
        },
        {
          id: 'f-pkg-json',
          path: 'package.json',
          name: 'package.json',
          language: 'json',
          modifiedAt: now,
          content: `{
  "name": "velocoder-web-demo",
  "version": "1.0.0",
  "description": "Demo workspace inside VeloCode Mobile IDE",
  "main": "src/app.js",
  "scripts": {
    "start": "node src/app.js",
    "dev": "live-preview index.html",
    "test": "echo All checks passed"
  },
  "dependencies": {}
}
`,
        },
        {
          id: 'f-readme-md',
          path: 'README.md',
          name: 'README.md',
          language: 'markdown',
          modifiedAt: now,
          content: `# VeloCode Mobile IDE

بيئة تطوير متكاملة وسريعة للموبايل مستوحاة من **VS Code**.

## المميزات المتوفرة
- **محرر أكواد متعدد اللغات** (CodeMirror 6) يدعم أكثر من 18 لغة برمجة.
- **الإكمال التلقائي وتلوين الأكواد** مع تشخيص فوري للأخطاء.
- **مساعد ذكاء اصطناعي** يعمل محليًا بدون إنترنت أو عبر OpenAI/Gemini API.
- **الطرفية المدمجة** (تدعم أوامر Android الحقيقية داخل الـ APK أو الطرفية الافتراضية).
- **مصحح الأخطاء (Debugger)** مع نقاط توقف ومراقبة المتغيرات ومكدس الاستدعاءات.
- **نظام Git محلي** (Stage / Commit / Branches / Diff Viewer / History).
- **متجر إضافات فعّالة** (Formatter, Emmet, Bracket Colorizer, Todo Highlight).
- **إدارة بيئات التشغيل** ومتغيرات البيئة \`.env\`.

## اختصارات مفيدة
- افتح **لوحة الأوامر** من الأعلى للوصول السريع لكل الأوامر والملفات.
- اضغط على أي **رقم سطر** لإضافة أو إزالة نقطة توقف.
- خصص **السمة اللونية** و **موضع شريط الأدوات** و **شريط الرموز السريعة** من الإعدادات.
`,
        },
      ],
    },
    {
      id: 'proj-algo-ts',
      name: 'algorithms-lab',
      description: 'مختبر خوارزميات وهياكل بيانات بـ TypeScript و Python و Rust',
      createdAt: now - 3600000,
      updatedAt: now - 3600000,
      activeRuntimeId: 'rt-js',
      env: {
        NODE_ENV: 'development',
        BENCH_ITERATIONS: '1000',
      },
      files: [
        {
          id: 'algo-main-js',
          path: 'src/algorithms.js',
          name: 'algorithms.js',
          language: 'javascript',
          modifiedAt: now - 3600000,
          content: `// مختبر الخوارزميات — جرّب تتبع المتغيرات في المصحح!

function fibonacci(n) {
  const seq = [0, 1];
  for (let i = 2; i < n; i++) {
    seq.push(seq[i - 1] + seq[i - 2]);
  }
  return seq.slice(0, n);
}

function binarySearch(arr, target) {
  let left = 0;
  let right = arr.length - 1;
  while (left <= right) {
    const mid = Math.floor((left + right) / 2);
    if (arr[mid] === target) return mid;
    if (arr[mid] < target) left = mid + 1;
    else right = mid - 1;
  }
  return -1;
}

const fib = fibonacci(10);
console.log('متتالية فيبوناتشي:', fib.join(', '));

const sorted = [3, 8, 15, 23, 42, 56, 72];
const index = binarySearch(sorted, 42);
console.log('موقع الرقم 42:', index);
`,
        },
        {
          id: 'algo-rust',
          path: 'src/main.rs',
          name: 'main.rs',
          language: 'rust',
          modifiedAt: now - 3600000,
          content: `fn is_prime(n: u64) -> bool {
    if n < 2 {
        return false;
    }
    let mut i = 2;
    while i * i <= n {
        if n % i == 0 {
            return false;
        }
        i += 1;
    }
    true
}

fn main() {
    let primes: Vec<u64> = (1..30).filter(|&x| is_prime(x)).collect();
    println!("Primes: {:?}", primes);
}
`,
        },
        {
          id: 'algo-sql',
          path: 'sql/queries.sql',
          name: 'queries.sql',
          language: 'sql',
          modifiedAt: now - 3600000,
          content: `-- استعلامات SQL نموذجية
SELECT u.name, COUNT(p.id) AS project_count
FROM users u
LEFT JOIN projects p ON p.owner_id = u.id
WHERE u.active = 1
GROUP BY u.id, u.name
ORDER BY project_count DESC
LIMIT 10;
`,
        },
      ],
    },
  ];
}
