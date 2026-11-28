const menuToggle = document.querySelector('.menu-toggle');
const mainNav = document.querySelector('.main-nav');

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

const revealObserver = new IntersectionObserver((entries, observer) => {
  entries.forEach((entry) => {
    if (entry.isIntersecting) {
      entry.target.classList.add('is-visible');
      observer.unobserve(entry.target);
    }
  });
}, { threshold: 0.12 });

document.querySelectorAll('.reveal').forEach((element) => revealObserver.observe(element));

const heroVisual = document.querySelector('.hero-visual');
const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)');

heroVisual.addEventListener('pointermove', (event) => {
  if (reduceMotion.matches || event.pointerType !== 'mouse') return;
  const bounds = heroVisual.getBoundingClientRect();
  const x = (event.clientX - bounds.left) / bounds.width - 0.5;
  const y = (event.clientY - bounds.top) / bounds.height - 0.5;
  heroVisual.style.setProperty('--tilt-y', `${x * 5}deg`);
  heroVisual.style.setProperty('--tilt-x', `${y * -5}deg`);
});

heroVisual.addEventListener('pointerleave', () => {
  heroVisual.style.removeProperty('--tilt-x');
  heroVisual.style.removeProperty('--tilt-y');
});

const contactForm = document.querySelector('#contact-form');
const contactNote = document.querySelector('#form-note');
const contactSubmit = contactForm.querySelector('button[type="submit"]');

contactForm.addEventListener('submit', async (event) => {
  event.preventDefault();
  if (!contactForm.reportValidity()) return;

  const values = Object.fromEntries(new FormData(contactForm));
  contactSubmit.disabled = true;
  contactNote.className = 'form-note';
  contactNote.textContent = 'جارٍ إرسال طلبك إلى فريق بينو...';

  try {
    const response = await fetch('/api/contact', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(values),
    });
    const result = await response.json();
    if (!response.ok) throw new Error(result.error || 'تعذر إرسال الطلب الآن. حاول مرة أخرى.');
    contactForm.reset();
    contactNote.className = 'form-note is-success';
    contactNote.textContent = 'وصل طلبك بنجاح. فريق بينو هيتواصل معك قريبًا.';
  } catch (error) {
    contactNote.className = 'form-note is-error';
    contactNote.textContent = error.message || 'تعذر الاتصال بالخادم. حاول مرة أخرى بعد قليل.';
  } finally {
    contactSubmit.disabled = false;
  }
});

const chatLauncher = document.querySelector('#chat-launcher');
const chatPanel = document.querySelector('#chat-panel');
const chatClose = document.querySelector('#chat-close');
const chatForm = document.querySelector('#bennu-chat-form');
const chatInput = document.querySelector('#chat-input');
const chatMessages = document.querySelector('#chat-messages');
const chatDisclaimer = document.querySelector('#chat-disclaimer');
const chatSubmit = chatForm.querySelector('button[type="submit"]');
const conversation = [];

function setChatOpen(isOpen) {
  chatPanel.hidden = !isOpen;
  chatLauncher.setAttribute('aria-expanded', String(isOpen));
  chatLauncher.setAttribute('aria-label', isOpen ? 'أغلق مساعد بينو' : 'افتح مساعد بينو');
  if (isOpen) chatInput.focus();
}

function addChatMessage(role, text, isError = false) {
  const message = document.createElement('p');
  message.className = `chat-message chat-message-${role}${isError ? ' chat-message-error' : ''}`;
  message.textContent = text;
  chatMessages.append(message);
  chatMessages.scrollTop = chatMessages.scrollHeight;
  return message;
}

async function sendChatMessage(rawMessage) {
  const message = rawMessage.trim();
  if (!message || chatSubmit.disabled) return;

  chatMessages.querySelector('.chat-prompts')?.remove();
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
    chatDisclaimer.textContent = result.mode === 'ai'
      ? 'مساعد بينو مدعوم بالذكاء الاصطناعي. راجع التفاصيل مع فريقنا.'
      : 'بينو يقدّم إجابات إرشادية. التفاصيل النهائية مع فريقنا.';
    chatMessages.scrollTop = chatMessages.scrollHeight;
  } catch (error) {
    pendingMessage.remove();
    addChatMessage('assistant', error.message || 'تعذر الاتصال بمساعد بينو. حاول مرة أخرى.', true);
  } finally {
    chatSubmit.disabled = false;
    chatInput.focus();
  }
}

chatLauncher.addEventListener('click', () => setChatOpen(chatPanel.hidden));
chatClose.addEventListener('click', () => setChatOpen(false));
chatForm.addEventListener('submit', (event) => {
  event.preventDefault();
  if (!chatForm.reportValidity()) return;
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

  if (menuToggle.getAttribute('aria-expanded') === 'true') {
    menuToggle.setAttribute('aria-expanded', 'false');
    menuToggle.setAttribute('aria-label', 'فتح القائمة');
    mainNav.classList.remove('is-open');
    menuToggle.focus();
  }
});
