'use strict';

const SAVINGS_RATE = 0.8;

const footerYear = document.getElementById('currentYear');
footerYear.textContent = new Date().getFullYear();

const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
const scenes = [...document.querySelectorAll('[data-scroll-scene]')].map((frame) => ({
  frame,
  image: frame.querySelector('[data-scroll-image]'),
}));

function updateScrollImages() {
  const viewport = window.innerHeight;
  const frames = scenes.map(({ frame, image }) => ({ image, bounds: frame.getBoundingClientRect() }));

  for (const { image, bounds } of frames) {
    if (bounds.bottom <= 0 || bounds.top >= viewport) continue;
    const progress = (viewport - bounds.top) / (viewport + bounds.height);
    const distance = Math.min(bounds.height * 0.09, 64);
    image.style.setProperty('--image-offset', ((progress * 2 - 1) * distance).toFixed(2) + 'px');
  }
}

const heroVideo = document.querySelector('.hero-video');
const mobileVideo = window.matchMedia('(max-width: 670px)');
let videoVisible = false;

function syncHeroVideo() {
  if (reducedMotion.matches || navigator.connection?.saveData || !videoVisible || document.hidden) {
    heroVideo.pause();
    return;
  }

  if (!heroVideo.getAttribute('src')) {
    heroVideo.src = mobileVideo.matches ? heroVideo.dataset.mobileSrc : heroVideo.dataset.desktopSrc;
  }
  if (heroVideo.paused) heroVideo.play().catch(() => {});
}

heroVideo.muted = true;
heroVideo.addEventListener('playing', () => heroVideo.classList.add('has-frame'));
heroVideo.addEventListener('error', () => heroVideo.classList.remove('has-frame'));
reducedMotion.addEventListener('change', syncHeroVideo);
document.addEventListener('visibilitychange', syncHeroVideo);

if ('IntersectionObserver' in window) {
  new IntersectionObserver(([entry]) => {
    videoVisible = entry.isIntersecting;
    syncHeroVideo();
  }, { rootMargin: '72px 0px' }).observe(heroVideo.closest('.hero-media'));
} else {
  videoVisible = true;
  syncHeroVideo();
}

const widget = document.querySelector('.whatsapp-float');
let widgetTimer;

function cycleWidget(expanded = false, delay = expanded ? 4200 : 16000) {
  clearTimeout(widgetTimer);
  widget.classList.toggle('is-expanded', expanded);

  if (reducedMotion.matches || document.hidden) return;
  widgetTimer = setTimeout(() => cycleWidget(!expanded), delay);
}

cycleWidget(false, 4800);
reducedMotion.addEventListener('change', () => cycleWidget());
document.addEventListener('visibilitychange', () => cycleWidget());

if ('IntersectionObserver' in window) {
  new IntersectionObserver(([entry]) => {
    const clearance = entry.isIntersecting ? Math.ceil(entry.boundingClientRect.height) : 0;
    widget.style.setProperty('--footer-clearance', clearance + 'px');
  }).observe(document.querySelector('.site-footer'));
}


const root = document.documentElement;
const headerLinks = [...document.querySelectorAll('.site-header a[href^="#"]:not([data-whatsapp])')];
const headerSections = [...document.querySelectorAll('#inicio, #solucoes, #simulador, #duvidas, #orcamento')];
let docked = false;
let scrollFrame = 0;
let activeSection;

function updateHeader() {
  const shouldDock = window.scrollY > (docked ? 64 : 108);
  if (shouldDock !== docked) {
    docked = shouldDock;
    root.classList.toggle('is-docked', docked);
  }
  if (!docked) return;

  const marker = Math.min(window.innerHeight * 0.35, 250);
  const section = headerSections.reduce((active, current) =>
    current.getBoundingClientRect().top <= marker ? current : active, headerSections[0]);
  if (activeSection === section) return;

  activeSection = section;
  for (const link of headerLinks) {
    if (link.hash === '#' + section.id) link.setAttribute('aria-current', 'location');
    else link.removeAttribute('aria-current');
  }
}

function schedulePageScroll() {
  if (scrollFrame) return;
  scrollFrame = requestAnimationFrame(() => {
    scrollFrame = 0;
    updateHeader();
    if (!reducedMotion.matches) updateScrollImages();
  });
}

root.classList.add('navigation-ready');
window.addEventListener('scroll', schedulePageScroll, { passive: true });
window.addEventListener('resize', schedulePageScroll);
window.addEventListener('pageshow', schedulePageScroll);
reducedMotion.addEventListener('change', () => {
  if (reducedMotion.matches) {
    for (const { image } of scenes) image.style.removeProperty('--image-offset');
  }
  schedulePageScroll();
});
schedulePageScroll();

if ('IntersectionObserver' in window && !reducedMotion.matches) {
  const revealObserver = new IntersectionObserver((entries) => {
    for (const entry of entries) {
      if (!entry.isIntersecting) continue;
      entry.target.classList.add('in-view');
      revealObserver.unobserve(entry.target);
    }
  }, { threshold: 0.12 });

  document.querySelectorAll('.reveal').forEach((element) => {
    if (element.getBoundingClientRect().top > window.innerHeight) revealObserver.observe(element);
  });
}

const billField = document.getElementById('billValue');
const billSlider = document.getElementById('billSlider');
const billError = document.getElementById('billError');
const quoteSimulation = document.getElementById('quoteSimulation');
const minBillCents = Number(billSlider.min) * 100;
const maxBillCents = Number(billSlider.max) * 100;
const monthlySavings = document.getElementById('monthlySavings');
const yearlySavings = document.getElementById('yearlySavings');
const wholeCurrency = new Intl.NumberFormat('pt-BR', {
  style: 'currency',
  currency: 'BRL',
  maximumFractionDigits: 0,
});
const decimalCurrency = new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' });
const billNumber = new Intl.NumberFormat('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 });

const whatsappLinks = document.querySelectorAll('[data-whatsapp]');
const whatsappUrl = document.getElementById('directWhatsApp').href;
let simulation;
let hasSimulation = false;

function formatMoney(cents) {
  const formatter = cents % 100 === 0 ? wholeCurrency : decimalCurrency;
  return formatter.format(cents / 100);
}

function parseBill(text) {
  const value = text.trim().replace(/^R\$\s*/i, '');
  const groupedReais = /^\d{1,3}(?:\.\d{3})+(?:,\d{1,2})?$/;
  const plainReais = /^\d+(?:[,.]\d{1,2})?$/;

  if (!groupedReais.test(value) && !plainReais.test(value)) return null;
  const normalized = (groupedReais.test(value) ? value.replaceAll('.', '') : value).replace(',', '.');
  const [reais, cents = ''] = normalized.split('.');
  return Number(reais) * 100 + Number(cents.padEnd(2, '0'));
}

function updateWhatsAppLinks() {
  const property = document.querySelector('[name="property"]:checked').value;
  const summary = simulation ? [
    '',
    'Simulação solar (estimativa ilustrativa)',
    'Tipo de imóvel: ' + property,
    'Conta de luz: ' + formatMoney(simulation.bill) + ' por mês',
    'Economia estimada: ' + formatMoney(simulation.monthly) + ' por mês',
    'Economia anual estimada: ' + formatMoney(simulation.yearly),
  ] : [];

  for (const link of whatsappLinks) {
    const { whatsapp, service } = link.dataset;
    if (whatsapp === 'simulation' && !simulation) {
      link.href = '#billValue';
      link.removeAttribute('target');
      link.removeAttribute('rel');
      continue;
    }

    let introduction = 'Olá, Pulsar Energy! Gostaria de solicitar um orçamento.';
    if (service) introduction = 'Olá, Pulsar Energy! Gostaria de um orçamento para ' + service + '.';
    if (whatsapp === 'help') introduction = 'Olá, Pulsar Energy! Gostaria de tirar uma dúvida.';

    const isSolarQuote = whatsapp === 'quote' && (!service || service === 'Energia Solar');
    const includeSimulation = whatsapp === 'simulation' || (hasSimulation && isSolarQuote);
    const lines = includeSimulation ? [introduction, ...summary] : [introduction];
    link.href = whatsappUrl + '?text=' + encodeURIComponent(lines.join('\n'));
    link.target = '_blank';
    link.rel = 'noopener noreferrer';
  }
}

function updateBill(cents, interacted = false) {
  const valid = Number.isInteger(cents) && cents >= minBillCents && cents <= maxBillCents;
  if (valid) {
    const monthly = Math.round(cents * SAVINGS_RATE);
    simulation = { bill: cents, monthly, yearly: monthly * 12 };
    hasSimulation ||= interacted;
    const nearestReais = Math.round(cents / 100);
    billSlider.value = nearestReais;
    const progress = (nearestReais * 100 - minBillCents) / (maxBillCents - minBillCents);
    billSlider.style.setProperty('--progress', (progress * 100) + '%');
    billSlider.setAttribute('aria-valuetext', formatMoney(nearestReais * 100));
  } else {
    simulation = null;
  }

  billError.hidden = valid;
  billField.setAttribute('aria-invalid', String(!valid));
  quoteSimulation.setAttribute('aria-disabled', String(!valid));
  monthlySavings.textContent = valid ? formatMoney(simulation.monthly) : '—';
  yearlySavings.textContent = valid ? formatMoney(simulation.yearly) : '—';
  updateWhatsAppLinks();
}

billSlider.addEventListener('input', () => {
  const bill = billSlider.valueAsNumber;
  billField.value = billNumber.format(bill);
  updateBill(bill * 100, true);
});
billField.addEventListener('input', () => updateBill(parseBill(billField.value), true));
billField.addEventListener('blur', () => {
  if (simulation) billField.value = billNumber.format(simulation.bill / 100);
});
quoteSimulation.addEventListener('click', (event) => {
  if (!simulation) {
    event.preventDefault();
    billField.focus();
  }
});
document.querySelectorAll('[name="property"]').forEach((input) => {
  input.addEventListener('change', () => {
    hasSimulation = true;
    updateWhatsAppLinks();
  });
});
document.getElementById('simRate').textContent = SAVINGS_RATE * 100;
updateBill(parseBill(billField.value));
