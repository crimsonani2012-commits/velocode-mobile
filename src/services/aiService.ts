import type { AIMessage, AISettings, IDEFile, SupportedLanguage, UILanguage } from '../types/ide';

export interface AIResponse {
  content: string;
  codeBlock?: { language: string; code: string };
}

/** Generate fast offline inline ghost-text suggestion based on current cursor context */
export function getLocalInlineSuggestion(
  codeBeforeCursor: string,
  lang: SupportedLanguage
): string | null {
  const lastLine = codeBeforeCursor.split('\n').pop() ?? '';
  const trimmed = lastLine.trim();
  if (!trimmed || trimmed.length < 2) return null;

  if (lang === 'javascript' || lang === 'typescript' || lang === 'jsx' || lang === 'tsx') {
    if (/^function\s+\w+\([^)]*\)\s*$/.test(trimmed)) return ' {\n  \n}';
    if (/^const\s+\w+\s*=\s*\([^)]*\)\s*=>\s*$/.test(trimmed)) return ' {\n  \n};';
    if (trimmed === 'try') return ' {\n  \n} catch (error) {\n  console.error(error);\n}';
    if (trimmed === 'console.') return 'log();';
    if (trimmed === 'if (') return 'condition) {\n  \n}';
    if (trimmed.startsWith('fetch(') && !trimmed.includes('then')) return '.then((r) => r.json())';
    if (trimmed === 'async function') return ' loadData(url) {\n  const res = await fetch(url);\n  return res.json();\n}';
  }

  if (lang === 'python') {
    if (/^def\s+\w+\([^)]*\)\s*$/.test(trimmed)) return ':\n    pass';
    if (trimmed === 'if __name__') return ' == "__main__":\n    main()';
    if (trimmed === 'try') return ':\n    pass\nexcept Exception as e:\n    print(e)';
  }

  if (lang === 'html') {
    if (trimmed === '<!') return 'DOCTYPE html>';
    if (trimmed === '<div class="') return 'card">\n  \n</div>';
  }

  if (lang === 'kotlin') {
    if (/^fun\s+\w+\([^)]*\)\s*$/.test(trimmed)) return ' {\n    \n}';
  }

  if (lang === 'rust') {
    if (/^fn\s+\w+\([^)]*\)\s*$/.test(trimmed)) return ' {\n    \n}';
  }

  return null;
}

/** Built-in smart offline AI responder for instant zero-latency help */
function generateLocalAIResponse(
  prompt: string,
  file: IDEFile | null,
  uiLang: UILanguage
): AIResponse {
  const q = prompt.toLowerCase();
  const isAr = uiLang === 'ar';
  const lang = file?.language ?? 'javascript';
  const code = file?.content ?? '';
  const lineCount = code ? code.split('\n').length : 0;

  if (q.includes('شرح') || q.includes('explain')) {
    const fns = [...code.matchAll(/\b(?:function|def|fun|fn)\s+([A-Za-z_][A-Za-z0-9_]*)/g)].map((m) => m[1]);
    const vars = [...code.matchAll(/\b(?:const|let|var)\s+([A-Za-z_][A-Za-z0-9_]*)/g)].map((m) => m[1]).slice(0, 8);
    const fnList = fns.length ? fns.join('، ') : isAr ? 'لا توجد دوال صريحة' : 'none detected';
    const varList = vars.length ? vars.join(', ') : isAr ? 'لا توجد متغيرات رئيسية' : 'none detected';
    return {
      content: isAr
        ? `ملخص سريع للملف **${file?.name ?? 'الحالي'}** (${lang}، ${lineCount} سطر):\n\n• **الدوال المكتشفة:** ${fnList}\n• **المتغيرات الرئيسية:** ${varList}\n• **ملاحظة أداء:** الكود خفيف ومناسب للتشغيل الفوري على الموبايل.\n\nلتحليل عميق باستخدام نموذج LLM، يمكنك إضافة مفتاح OpenAI أو Gemini من الإعدادات.`
        : `Quick analysis of **${file?.name ?? 'current file'}** (${lang}, ${lineCount} lines):\n\n• **Functions:** ${fnList}\n• **Key variables:** ${varList}\n• **Tip:** Connect an OpenAI/Gemini API key in Settings for deep semantic explanations.`,
    };
  }

  if (q.includes('أخطاء') || q.includes('اصلاح') || q.includes('إصلاح') || q.includes('fix') || q.includes('bug')) {
    const issues: string[] = [];
    if (code.includes('var ')) issues.push(isAr ? 'استخدم `const` أو `let` بدلًا من `var`.' : 'Prefer `const`/`let` over `var`.');
    if (code.includes('== ') && !code.includes('=== ')) issues.push(isAr ? 'استخدم المقارنة الصارمة `===` بدلًا من `==`.' : 'Use strict equality `===`.');
    if (/TODO|FIXME/.test(code)) issues.push(isAr ? 'توجد تعليقات `TODO` أو `FIXME` لم تكتمل بعد.' : 'There are unresolved `TODO`/`FIXME` comments.');
    if (!issues.length) issues.push(isAr ? 'لم يتم رصد أخطاء شائعة واضحة في هذا الملف!' : 'No obvious common bugs detected!');
    return {
      content: isAr
        ? `فحص سريع للملف **${file?.name ?? ''}**:\n\n${issues.map((i) => `• ${i}`).join('\n')}`
        : `Quick audit of **${file?.name ?? ''}**:\n\n${issues.map((i) => `• ${i}`).join('\n')}`,
    };
  }

  if (q.includes('اختبار') || q.includes('test')) {
    const fnMatch = code.match(/\b(?:function|def)\s+([A-Za-z_][A-Za-z0-9_]*)/);
    const fnName = fnMatch ? fnMatch[1] : 'myFunction';
    return {
      content: isAr
        ? `هذه اختبارات مقترحة للدالة \`${fnName}\`:`
        : `Suggested unit tests for \`${fnName}\`:`,
      codeBlock: {
        language: lang === 'python' ? 'python' : 'javascript',
        code:
          lang === 'python'
            ? `def test_${fnName}():\n    result = ${fnName}([])\n    assert result is not None\n    print("✓ test_${fnName} passed")\n`
            : `// اختبارات سريعة للدالة ${fnName}\nfunction assertEqual(actual, expected, label) {\n  if (JSON.stringify(actual) !== JSON.stringify(expected)) {\n    console.error('✗ FAIL:', label, { actual, expected });\n  } else {\n    console.log('✓ PASS:', label);\n  }\n}\n\nassertEqual(typeof ${fnName}, 'function', '${fnName} is defined');\n`,
      },
    };
  }

  if (q.includes('تحسين') || q.includes('هيكلة') || q.includes('refactor')) {
    return {
      content: isAr
        ? `توصيات إعادة هيكلة لملف **${file?.name ?? ''}**:\n\n1. قسّم الدوال الطويلة إلى دوال صغيرة بمسؤولية واحدة.\n2. استخدم \`try/catch\` عند التعامل مع البيانات الخارجية.\n3. اضغط زر **تنسيق** (Format) لتوحيد المسافات البادئة.\n4. أضف تعليقات JSDoc أو Docstring لتوثيق المدخلات والمخرجات.`
        : `Refactoring suggestions for **${file?.name ?? ''}**:\n\n1. Break long functions into focused helpers.\n2. Guard async/external calls with \`try/catch\`.\n3. Run **Format** to normalize indentation.\n4. Add clear doc comments for parameters and return values.`,
    };
  }

  if (q.includes('توثيق') || q.includes('doc')) {
    const fnMatch = code.match(/\b(?:function|def|fun)\s+([A-Za-z_][A-Za-z0-9_]*)\s*\(([^)]*)\)/);
    const fnName = fnMatch ? fnMatch[1] : 'example';
    const params = fnMatch ? fnMatch[2].split(',').map((p) => p.trim()).filter(Boolean) : ['input'];
    const doc =
      lang === 'python'
        ? `"""${fnName}\n\nArgs:\n${params.map((p) => `    ${p}: الوصف`).join('\n')}\n\nReturns:\n    النتيجة المعالجة.\n"""`
        : `/**\n * ${fnName} — وصف مختصر للدالة\n${params.map((p) => ` * @param {*} ${p} قيمة الإدخال`).join('\n')}\n * @returns {*} النتيجة\n */`;
    return {
      content: isAr ? 'قالب توثيق جاهز للإدراج:' : 'Ready-to-insert documentation block:',
      codeBlock: { language: lang, code: doc },
    };
  }

  return {
    content: isAr
      ? `تم استلام طلبك: "${prompt}"\n\nأعمل الآن في **الوضع المحلي السريع** (بدون إنترنت). يمكنك استخدام الأزرار السريعة بالأسفل (**شرح الكود**، **إصلاح الأخطاء**، **تحسين**، **اختبارات**، **توثيق**) أو ربط مفتاح API خارجي (OpenAI / Gemini / Ollama) من الإعدادات للحصول على إجابات توليدية كاملة.`
      : `Received: "${prompt}"\n\nRunning in **Fast Offline Local Mode**. Try quick actions below (**Explain**, **Fix Bugs**, **Refactor**, **Write Tests**, **Add Docs**) or configure an OpenAI/Gemini/Ollama API key in Settings for full generative responses.`,
  };
}

export async function askAIAssistant(
  prompt: string,
  history: AIMessage[],
  activeFile: IDEFile | null,
  settings: AISettings,
  uiLang: UILanguage
): Promise<AIResponse> {
  // Try external API if configured
  if (settings.provider !== 'local' && settings.apiKey.trim()) {
    try {
      const systemPrompt = `You are VeloCode AI, a concise expert coding assistant embedded in a mobile VS Code-like IDE. Reply in ${
        uiLang === 'ar' ? 'Arabic (keeping code blocks in English/code)' : 'English'
      }. Current file: ${activeFile?.path ?? 'none'} (${activeFile?.language ?? 'plaintext'}).`;

      const contextSnippet = activeFile
        ? `\n\nCurrent file content (${activeFile.name}):\n\`\`\`${activeFile.language}\n${activeFile.content.slice(0, 4000)}\n\`\`\``
        : '';

      if (settings.provider === 'gemini') {
        const model = settings.model || 'gemini-2.0-flash';
        const url = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent?key=${encodeURIComponent(settings.apiKey)}`;
        const res = await fetch(url, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            contents: [
              {
                role: 'user',
                parts: [{ text: `${systemPrompt}${contextSnippet}\n\nUser request: ${prompt}` }],
              },
            ],
          }),
        });
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        const data = await res.json();
        const text: string = data?.candidates?.[0]?.content?.parts?.[0]?.text ?? 'No response';
        return splitMarkdownCodeBlock(text);
      }

      // OpenAI-compatible endpoint
      const endpoint = settings.endpoint || 'https://api.openai.com/v1/chat/completions';
      const res = await fetch(endpoint, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${settings.apiKey}`,
        },
        body: JSON.stringify({
          model: settings.model || 'gpt-4o-mini',
          messages: [
            { role: 'system', content: systemPrompt + contextSnippet },
            ...history.slice(-6).map((m) => ({ role: m.role, content: m.content })),
            { role: 'user', content: prompt },
          ],
          temperature: 0.3,
        }),
      });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const data = await res.json();
      const text: string = data?.choices?.[0]?.message?.content ?? 'No response';
      return splitMarkdownCodeBlock(text);
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      const fallback = generateLocalAIResponse(prompt, activeFile, uiLang);
      return {
        content: `⚠ ${uiLang === 'ar' ? 'تعذّر الاتصال بمزود API' : 'API request failed'} (${msg}) — ${
          uiLang === 'ar' ? 'تم استخدام المحرك المحلي:' : 'using local engine:'
        }\n\n${fallback.content}`,
        codeBlock: fallback.codeBlock,
      };
    }
  }

  return generateLocalAIResponse(prompt, activeFile, uiLang);
}

function splitMarkdownCodeBlock(text: string): AIResponse {
  const match = text.match(/```(\w+)?\n([\s\S]*?)```/);
  if (!match) return { content: text };
  return {
    content: text.replace(match[0], '').trim(),
    codeBlock: {
      language: match[1] || 'javascript',
      code: match[2].trimEnd() + '\n',
    },
  };
}
