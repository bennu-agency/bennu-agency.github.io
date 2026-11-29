/* BENNU website script — v3 (2026-11-29)
   Contact form: posts to FormSubmit with a hard timeout, one retry, and an
   Arabic mailto fallback so a browser failure never shows a raw error message. */

const menuToggle = document.querySelector('.menu-toggle');
const mainNav = document.querySelector('.main-nav');

if (menuToggle && mainNav) {
  menuToggle.addEventListener('click', () => {
    const isOpen = menuToggle.getAttribute('aria-expanded') === 'true';
    menuToggle.setAttribute('aria-expanded', String(!isOpen));
    menuToggle.setAttribute('aria-label', isOpen ? 'فتح القائمة' : 'إغلاق القائمة');
    mainNav.classList.toggle('is-open', !isOpen);
  });

  mainNav.addEventListener('click', (event) => {
    if (event.target.closest('a')) {
      menuToggle.setAttribute('aria-expanded', 'false');
      menuToggle.setAttribute('aria-label', 'فتح القائمة');
      mainNav.classList.remove('is-open');
    }
  });
}

const revealItems = document.querySelectorAll('.reveal');

if ('IntersectionObserver' in window) {
  const revealObserver = new IntersectionObserver((entries, observer) => {
    entries.forEach((entry) => {
      if (entry.isIntersecting) {
        entry.target.classList.add('is-visible');
        observer.unobserve(entry.target);
      }
    });
  }, { threshold: 0.12 });

  revealItems.forEach((element) => revealObserver.observe(element));
} else {
  revealItems.forEach((element) => element.classList.add('is-visible'));
}

const heroVisual = document.querySelector('.hero-visual');
const reduceMotion = typeof window.matchMedia === 'function'
  ? window.matchMedia('(prefers-reduced-motion: reduce)')
  : null;

if (heroVisual) {
  heroVisual.addEventListener('pointermove', (event) => {
    if (!reduceMotion || reduceMotion.matches || event.pointerType !== 'mouse') return;
    const bounds = heroVisual.getBoundingClientRect();
    const x = (event.clientX - bounds.left) / bounds.width - 0.5;
    const y = (event.clientY - bounds.top) / bounds.height - 0.5;
    heroVisual.style.setProperty('--tilt-y', (x * 5) + 'deg');
    heroVisual.style.setProperty('--tilt-x', (y * -5) + 'deg');
  });

  heroVisual.addEventListener('pointerleave', () => {
    heroVisual.style.removeProperty('--tilt-x');
    heroVisual.style.removeProperty('--tilt-y');
  });
}

/* ---------- contact form ---------- */

const contactForm = document.querySelector('#contact-form');
const contactNote = document.querySelector('#form-note');

const CONTACT_ENDPOINT = 'https://formsubmit.co/ajax/ab802e5b789588ef1e24e1f9cb326121';
const CONTACT_EMAIL = 'sayed.mohsenpp@gmail.com';
const CONTACT_NOTE_DEFAULT = 'بياناتك تُرسل مباشرة لفريق بينو عبر اتصال آمن.';
const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
const CONTACT_TIMEOUT_MS = 15000;

if (contactForm && contactNote) {
  const contactSubmit = contactForm.querySelector('button[type="submit"]');
  const contactName = document.querySelector('#name');
  const contactEmail = document.querySelector('#email');
  const contactMarket = document.querySelector('#market');
  const contactNeed = document.querySelector('#need');

  const setContactNote = (message, state) => {
    contactNote.className = state ? 'form-note ' + state : 'form-note';
    contactNote.textContent = message;
  };

  const focusInvalidField = (field, message) => {
    if (field) {
      field.setAttribute('aria-invalid', 'true');
      field.focus();
    }
    setContactNote(message, 'is-error');
  };

  const mailtoHref = (values) => {
    const subject = 'طلب جديد من موقع بينو - ' + (values.name || 'عميل');
    const body = [
      'الاسم: ' + (values.name || ''),
      'الإيميل: ' + (values.email || ''),
      'السوق: ' + (values.market || ''),
      'التفاصيل: ' + (values.need || ''),
    ].join('\n');
    return 'mailto:' + CONTACT_EMAIL
      + '?subject=' + encodeURIComponent(subject)
      + '&body=' + encodeURIComponent(body);
  };

  const showContactFallback = (values) => {
    setContactNote('مقدرناش نبعت الطلب من المتصفح دلوقتي. اضغط على اللينك ده وهيتبعتلنا على الإيميل بنفس البيانات:', 'is-error');
    const link = document.createElement('a');
    link.href = mailtoHref(values);
    link.textContent = 'ابعت الطلب على ' + CONTACT_EMAIL;
    link.style.color = 'inherit';
    link.style.textDecoration = 'underline';
    contactNote.append(' ', link);
  };

  const postContact = async (payload) => {
    const controller = typeof AbortController === 'function' ? new AbortController() : null;
    const timer = controller ? setTimeout(() => controller.abort(), CONTACT_TIMEOUT_MS) : null;
    try {
      const response = await fetch(CONTACT_ENDPOINT, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
        body: JSON.stringify(payload),
        signal: controller ? controller.signal : undefined,
      });
      const text = await response.text();
      let result = null;
      try {
        result = JSON.parse(text);
      } catch (parseError) {
        result = null;
      }
      if (!response.ok || !result || String(result.success) !== 'true') {
        throw new Error('formsubmit status ' + response.status);
      }
      return true;
    } finally {
      if (timer) clearTimeout(timer);
    }
  };

  [contactName, contactEmail, contactMarket, contactNeed].forEach((field) => {
    if (!field) return;
    const clear = () => {
      field.removeAttribute('aria-invalid');
      if (contactNote.classList.contains('is-error')) setContactNote(CONTACT_NOTE_DEFAULT);
    };
    field.addEventListener('input', clear);
    field.addEventListener('change', clear);
  });

  contactForm.addEventListener('submit', async (event) => {
    event.preventDefault();

    let values = { name: '', email: '', market: '', need: '' };
    try {
      const raw = Object.fromEntries(new FormData(contactForm));
      values = {
        name: String(raw.name || '').trim(),
        email: String(raw.email || '').replace(/\s+/g, ''),
        market: String(raw.market || '').trim(),
        need: String(raw.need || '').trim(),
      };
    } catch (readError) {
      values = { name: '', email: '', market: '', need: '' };
    }

    if (values.name.length < 2) return focusInvalidField(contactName, 'اكتب اسمك الأول.');
    if (!values.email) return focusInvalidField(contactEmail, 'اكتب بريدك الإلكتروني.');
    if (!EMAIL_PATTERN.test(values.email)) return focusInvalidField(contactEmail, 'البريد الإلكتروني مش مظبوط. اكتبه بالشكل ده: name@company.com');
    if (!values.market) return focusInvalidField(contactMarket, 'اختار السوق اللي تستهدفه.');
    if (values.need.length < 5) return focusInvalidField(contactNeed, 'اكتب سطرين عن مشروعك عشان نقدر نساعدك.');

    const payload = {
      name: values.name,
      email: values.email,
      market: values.market,
      need: values.need,
      _replyto: values.email,
      _subject: 'طلب جديد من موقع بينو - ' + values.name,
      _template: 'table',
      _captcha: 'false',
    };

    if (contactSubmit) contactSubmit.disabled = true;
    setContactNote('جارٍ إرسال طلبك إلى فريق بينو...');

    try {
      try {
        await postContact(payload);
      } catch (firstError) {
        await postContact(payload);
      }
      contactForm.reset();
      contactForm.querySelectorAll('[aria-invalid]').forEach((field) => field.removeAttribute('aria-invalid'));
      setContactNote('وصل طلبك بنجاح. فريق بينو هيتواصل معك قريبًا.', 'is-success');
    } catch (error) {
      showContactFallback(values);
    } finally {
      if (contactSubmit) contactSubmit.disabled = false;
    }
  });
}

/* ---------- Bino chat widget ---------- */

const chatLauncher = document.querySelector('#chat-launcher');
const chatPanel = document.querySelector('#chat-panel');
const chatClose = document.querySelector('#chat-close');
const chatForm = document.querySelector('#bennu-chat-form');
const chatInput = document.querySelector('#chat-input');
const chatMessages = document.querySelector('#chat-messages');
const chatDisclaimer = document.querySelector('#chat-disclaimer');

if (chatLauncher && chatPanel && chatClose && chatForm && chatInput && chatMessages) {
  const chatSubmit = chatForm.querySelector('button[type="submit"]');
  const conversation = [];

  const setChatOpen = (isOpen) => {
    chatPanel.hidden = !isOpen;
    chatLauncher.setAttribute('aria-expanded', String(isOpen));
    chatLauncher.setAttribute('aria-label', isOpen ? 'أغلق مساعد بينو' : 'افتح مساعد بينو');
    if (isOpen) chatInput.focus();
  };

  const addChatMessage = (role, text, isError = false) => {
    const message = document.createElement('p');
    message.className = 'chat-message chat-message-' + role + (isError ? ' chat-message-error' : '');
    message.textContent = text;
    chatMessages.append(message);
    chatMessages.scrollTop = chatMessages.scrollHeight;
    return message;
  };

  const sendChatMessage = async (rawMessage) => {
    const message = String(rawMessage || '').trim();
    if (!message || chatSubmit.disabled) return;

    const prompts = chatMessages.querySelector('.chat-prompts');
    if (prompts) prompts.remove();
    addChatMessage('user', message);
    conversation.push({ role: 'user', content: message });
    chatInput.value = '';
    chatSubmit.disabled = true;
    const pendingMessage = addChatMessage('assistant', 'بينو بيفكر في سؤالك...');

    try {
      const response = await fetch('/api/chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ messages: conversation }),
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || 'مساعد بينو مشغول مؤقتًا. حاول بعد لحظات.');
      pendingMessage.textContent = result.reply;
      conversation.push({ role: 'assistant', content: result.reply });
      if (chatDisclaimer) {
        chatDisclaimer.textContent = result.mode === 'ai'
          ? 'مساعد بينو مدعوم بالذكاء الاصطناعي. راجع التفاصيل مع فريقنا.'
          : 'بينو يقدّم إجابات إرشادية. التفاصيل النهائية مع فريقنا.';
      }
      chatMessages.scrollTop = chatMessages.scrollHeight;
    } catch (error) {
      pendingMessage.remove();
      addChatMessage('assistant', 'مساعد بينو المباشر مش متاح على الموقع دلوقتي. ابعتلنا من الفورم أو على ' + CONTACT_EMAIL + ' وهنرد عليك بسرعة.', true);
    } finally {
      chatSubmit.disabled = false;
      chatInput.focus();
    }
  };

  chatLauncher.addEventListener('click', () => setChatOpen(chatPanel.hidden));
  chatClose.addEventListener('click', () => setChatOpen(false));
  chatForm.addEventListener('submit', (event) => {
    event.preventDefault();
    sendChatMessage(chatInput.value);
  });

  document.querySelectorAll('.chat-prompts button').forEach((button) => {
    button.addEventListener('click', () => sendChatMessage(button.dataset.prompt));
  });

  document.addEventListener('keydown', (event) => {
    if (event.key !== 'Escape') return;

    if (!chatPanel.hidden) {
      setChatOpen(false);
      chatLauncher.focus();
    }

    if (menuToggle && mainNav && menuToggle.getAttribute('aria-expanded') === 'true') {
      menuToggle.setAttribute('aria-expanded', 'false');
      menuToggle.setAttribute('aria-label', 'فتح القائمة');
      mainNav.classList.remove('is-open');
      menuToggle.focus();
    }
  });
}
