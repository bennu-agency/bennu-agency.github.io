const http = require('http');
const fs = require('fs');
const path = require('path');

const root = __dirname;
const port = Number(process.env.PORT || 3000);
const mimeTypes = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.xml': 'application/xml; charset=utf-8',
  '.txt': 'text/plain; charset=utf-8',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.webp': 'image/webp',
  '.svg': 'image/svg+xml',
  '.ico': 'image/x-icon',
};

const projectRoot = __dirname;
const nestedSiteRoot = path.join(projectRoot, 'bennu-site');
const siteRoot = fs.existsSync(nestedSiteRoot) ? nestedSiteRoot : projectRoot;
const localLogoPath = path.join(projectRoot, 'infinity store', '2.png');
const logoPath = fs.existsSync(localLogoPath) ? localLogoPath : path.join(siteRoot, 'brand-logo.png');
const requestCounts = new Map();

loadEnvironment(path.join(siteRoot, '.env'));
const contactEmail = process.env.CONTACT_EMAIL || 'sayed.mohsenpp@gmail.com';

function loadEnvironment(filePath) {
  if (!fs.existsSync(filePath)) return;
  const contents = fs.readFileSync(filePath, 'utf8');
  for (const line of contents.split(/\r?\n/)) {
    const match = line.match(/^\s*([A-Z_][A-Z0-9_]*)\s*=\s*(.*?)\s*$/);
    if (!match || process.env[match[1]] !== undefined) continue;
    process.env[match[1]] = match[2].replace(/^(['"])(.*)\1$/, '$2');
  }
}

function sendJson(response, status, payload, headers = {}) {
  response.writeHead(status, {
    'Content-Type': 'application/json; charset=utf-8',
    'Cache-Control': 'no-store',
    ...headers,
  });
  response.end(JSON.stringify(payload));
}

function readJson(request, maxBytes = 16000) {
  return new Promise((resolve, reject) => {
    const chunks = [];
    let size = 0;
    let tooLarge = false;
    request.on('data', (chunk) => {
      size += chunk.length;
      if (size > maxBytes) tooLarge = true;
      else chunks.push(chunk);
    });
    request.on('end', () => {
      if (tooLarge) return reject(new Error('BODY_TOO_LARGE'));
      try {
        resolve(JSON.parse(Buffer.concat(chunks).toString('utf8')));
      } catch {
        reject(new Error('INVALID_JSON'));
      }
    });
    request.on('error', () => reject(new Error('REQUEST_FAILED')));
  });
}

function sameOrigin(request) {
  if (!request.headers.origin) return true;
  try {
    return new URL(request.headers.origin).host === request.headers.host;
  } catch {
    return false;
  }
}

function allowRequest(key, limit, windowMs) {
  const now = Date.now();
  const entry = requestCounts.get(key);
  if (!entry || now - entry.startedAt >= windowMs) {
    requestCounts.set(key, { startedAt: now, count: 1 });
    return true;
  }
  if (entry.count >= limit) return false;
  entry.count += 1;
  return true;
}

function cleanText(value, maxLength) {
  return typeof value === 'string' ? value.trim().slice(0, maxLength) : '';
}

async function sendContact(request, response) {
  if (!process.env.RESEND_API_KEY || !process.env.EMAIL_FROM) {
    return sendJson(response, 503, {
      error: 'أضف RESEND_API_KEY وعنوان EMAIL_FROM موثّقًا في bennu-site/.env لتفعيل إرسال البريد.',
    });
  }

  let payload;
  try {
    payload = await readJson(request);
  } catch (error) {
    return sendJson(response, error.message === 'BODY_TOO_LARGE' ? 413 : 400, {
      error: 'تعذر قراءة الطلب. تحقق من البيانات وحاول مرة أخرى.',
    });
  }

  const name = cleanText(payload.name, 120);
  const email = cleanText(payload.email, 254);
  const market = cleanText(payload.market, 60);
  const need = cleanText(payload.need, 3000);
  if (!name || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || !market || !need) {
    return sendJson(response, 400, { error: 'أكمل البيانات المطلوبة ببريد إلكتروني صحيح.' });
  }

  try {
    const providerResponse = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${process.env.RESEND_API_KEY}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        from: process.env.EMAIL_FROM,
        to: [contactEmail],
        reply_to: email,
        subject: `طلب تعاون جديد من ${name}`,
        text: `الاسم: ${name}\nالبريد: ${email}\nالسوق: ${market}\n\nعن المشروع:\n${need}`,
      }),
      signal: AbortSignal.timeout(15000),
    });
    if (!providerResponse.ok) {
      return sendJson(response, 502, { error: 'لم نتمكن من إرسال الطلب الآن. حاول مرة أخرى لاحقًا.' });
    }
    return sendJson(response, 200, { ok: true });
  } catch {
    return sendJson(response, 502, { error: 'تعذر الاتصال بخدمة البريد. حاول مرة أخرى لاحقًا.' });
  }
}

function guidedReply(message) {
  const text = message.toLowerCase();
  if (/سعر|تكلف|بكام|ميزاني|price|cost/.test(text)) {
    return 'التكلفة بتتحدد حسب أهداف المشروع والخدمات المطلوبة والأسواق المستهدفة. ابعت لنا تفاصيلك من نموذج التواصل، والفريق يساعدك بعرض مناسب.';
  }
  if (/سعود|رياض|مكة|مدينة|تبوك|إمار|دبي|أبو ظبي|مصر|قاهر|منصور/.test(text)) {
    return 'بينو بتخدم مشروعات في مصر، الإمارات، والسعودية، ومنها القاهرة والمنصورة ودبي وأبو ظبي والرياض والمدينة ومكة وتبوك. أنهي مدينة بتستهدف؟';
  }
  if (/موقع|ويب|تصميم|هوية/.test(text)) {
    return 'نقدر نساعدك في تصميم المواقع وتجربة المستخدم، والهوية البصرية، بجانب المحتوى والإعلانات. احكي لي عن مشروعك ونوع العملاء اللي عايز توصل لهم.';
  }
  if (/إعلان|اعلان|حمل|سوشيال|محتو|تسويق|خدم/.test(text)) {
    return 'خدماتنا تشمل استراتيجية العلامة، إدارة السوشيال، صناعة المحتوى، الإعلانات، المواقع، تحسين الظهور في البحث، والتسويق عبر المؤثرين. إيه أهم هدف حابب تحققه؟';
  }
  return 'أقدر أساعدك تعرف خدمات بينو والأسواق اللي بنشتغل فيها، وأوجهك للتواصل مع الفريق. عرفني بنشاطك والهدف اللي بتدور عليه.';
}

async function answerChat(request, response) {
  let payload;
  try {
    payload = await readJson(request, 12000);
  } catch {
    return sendJson(response, 400, { error: 'تعذر قراءة الرسالة. حاول مرة أخرى.' });
  }

  const messages = Array.isArray(payload.messages)
    ? payload.messages
      .filter((message) => message && ['user', 'assistant'].includes(message.role))
      .slice(-8)
      .map((message) => ({ role: message.role, content: cleanText(message.content, 1500) }))
      .filter((message) => message.content)
    : [];
  const lastUserMessage = [...messages].reverse().find((message) => message.role === 'user');
  if (!lastUserMessage) return sendJson(response, 400, { error: 'اكتب رسالة أولًا.' });

  if (!process.env.OPENAI_API_KEY) {
    return sendJson(response, 200, { reply: guidedReply(lastUserMessage.content), mode: 'guided' });
  }

  try {
    const providerResponse = await fetch('https://api.openai.com/v1/chat/completions', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${process.env.OPENAI_API_KEY}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        model: process.env.OPENAI_MODEL || 'gpt-4o-mini',
        messages: [
          {
            role: 'system',
            content: 'أنت بينو، مساعد وكالة التسويق Bennu. أجب بالعربية المصرية الودودة وباختصار. ساعد الزائر في خدمات التسويق والاستراتيجية والمحتوى والإعلانات والمواقع، والأسواق: القاهرة والمنصورة، دبي وأبو ظبي، الرياض والمدينة ومكة وتبوك. لا تخترع أسعارًا أو نتائج مضمونة؛ وجّه الزائر لنموذج التواصل عند طلب عرض أو استشارة.',
          },
          ...messages,
        ],
        max_tokens: 300,
        temperature: 0.7,
      }),
      signal: AbortSignal.timeout(20000),
    });
    if (!providerResponse.ok) {
      return sendJson(response, 502, { error: 'مساعد بينو مشغول مؤقتًا. حاول بعد لحظات.' });
    }
    const result = await providerResponse.json();
    const reply = result.choices?.[0]?.message?.content?.trim();
    if (!reply) return sendJson(response, 502, { error: 'لم يصل رد من المساعد. حاول مرة أخرى.' });
    return sendJson(response, 200, { reply, mode: 'ai' });
  } catch {
    return sendJson(response, 502, { error: 'تعذر الاتصال بمساعد بينو. حاول بعد لحظات.' });
  }
}

const server = http.createServer(async (request, response) => {
  let pathname;
  try {
    pathname = decodeURIComponent(new URL(request.url, 'http://localhost').pathname);
  } catch {
    response.writeHead(400);
    response.end('Bad request');
    return;
  }

  if (pathname.startsWith('/bennu-site/')) pathname = pathname.slice('/bennu-site'.length);
  if (pathname === '/bennu-site') pathname = '/';

  if (request.method === 'POST' && ['/api/contact', '/api/chat'].includes(pathname)) {
    if (!sameOrigin(request)) return sendJson(response, 403, { error: 'الطلب غير مسموح.' });
    const isChat = pathname === '/api/chat';
    const rateKey = `${isChat ? 'chat' : 'contact'}:${request.socket.remoteAddress}`;
    const windowMs = isChat ? 5 * 60 * 1000 : 60 * 60 * 1000;
    const limit = isChat ? 60 : 10;
    if (!allowRequest(rateKey, limit, windowMs)) {
      const entry = requestCounts.get(rateKey);
      const retryAfter = Math.max(1, Math.ceil((windowMs - (Date.now() - entry.startedAt)) / 1000));
      const waitText = retryAfter >= 60
        ? `بعد ${Math.ceil(retryAfter / 60)} دقيقة.`
        : `بعد ${retryAfter} ثانية.`;
      return sendJson(response, 429, {
        error: `وصلت للحد المؤقت من الطلبات. حاول ${waitText}`,
      }, { 'Retry-After': String(retryAfter) });
    }
    return isChat ? answerChat(request, response) : sendContact(request, response);
  }

  if (request.method !== 'GET' && request.method !== 'HEAD') {
    response.writeHead(405, { Allow: 'GET, HEAD, POST' });
    response.end('Method not allowed');
    return;
  }

  if (pathname.split('/').some((segment) => segment.startsWith('.'))) {
    response.writeHead(404);
    response.end('Not found');
    return;
  }

  const filePath = pathname === '/brand-logo.png'
    ? logoPath
    : path.resolve(siteRoot, `.${pathname === '/' ? '/index.html' : pathname}`);
  if (filePath !== logoPath && !filePath.startsWith(`${siteRoot}${path.sep}`)) {
    response.writeHead(403);
    response.end('Forbidden');
    return;
  }

  fs.readFile(filePath, (error, content) => {
    if (error) {
      response.writeHead(error.code === 'ENOENT' ? 404 : 500, {
        'Content-Type': 'text/plain; charset=utf-8',
      });
      response.end(error.code === 'ENOENT' ? 'Not found' : 'Server error');
      return;
    }

    response.writeHead(200, {
      'Content-Type': mimeTypes[path.extname(filePath)] || 'application/octet-stream',
      'Cache-Control': 'no-cache',
      'X-Content-Type-Options': 'nosniff',
    });
    response.end(request.method === 'HEAD' ? undefined : content);
  });
});

server.listen(port, '0.0.0.0', () => {
  console.log(`Bennu website listening on http://0.0.0.0:${port}`);
});
