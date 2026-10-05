// Injects the CreatVid mark (public/logo-mark.svg) into every <i data-logo="SIZE">.
const MARK = `<svg viewBox="0 0 60 64" fill="none" xmlns="http://www.w3.org/2000/svg">
  <path d="M8 14.5C4.1 16.7 2 20 2 24.3v16.2c0 4.3 2.1 7.6 6 9.8L28.3 62c1.9 1.1 4 1.1 5.9 0l5.4-3.1-18.4-10.6c-3-1.7-4.6-4.4-4.6-7.8V25c0-3.6 1.6-6.2 4.6-7.9L12 12.2 8 14.5Z" fill="#BD8E29"/>
  <path d="M28.3 2C30.2.9 32.3.9 34.2 2L54 13.4c4.9 2.8 4.9 8.2 0 11l-5.7 3.3c-2 1.2-4.1 1.2-6.2 0L20.5 15.2c-2.9-1.7-5.7-1.7-8.5 0L8 14.5 28.3 2Z" fill="#E5B83A"/>
  <path d="M16.6 40.5c0 5.8 4.4 8.4 9.4 5.5l16.1-9.3c2.1-1.2 4.2-1.2 6.2 0L54 40c4.9 2.8 4.9 8.2 0 11L34.2 62c-1.9 1.1-4 1.1-5.9 0L8 50.3l8.6-9.8Z" fill="#D4A42F"/>
</svg>`;

for (const el of document.querySelectorAll("[data-logo]")) {
  const size = Number(el.dataset.logo) || 32;
  el.outerHTML = MARK.replace("<svg ", `<svg width="${size * (60 / 64)}" height="${size}" `);
}
