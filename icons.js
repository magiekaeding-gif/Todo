// icons.js: the dotted icon set. Every icon is drawn on a 28x28 grid; the dotted look comes from the CSS classes .i and .o.
export const IC={
  check:'<path d="M5 15l6 6 12-13"/>',
  x:'<path d="M6 6l16 16M22 6L6 22"/>',
  back:'<path d="M17 4l-9 10 9 10"/>',
  plus:'<path d="M14 5v18M5 14h18"/>',
  cfg:'<path d="M3 8h22M3 14h22M3 20h22"/><g fill="currentColor" stroke="none"><circle cx="10" cy="8" r="3.5"/><circle cx="19" cy="14" r="3.5"/><circle cx="8" cy="20" r="3.5"/></g>',
  chev:'<path d="M6 10l8 8 8-8"/>',
  up:'<path d="M6 18l8-8 8 8"/>',
  down:'<path d="M6 10l8 8 8-8"/>',
  repeat:'<path d="M6 13a8 8 0 0 1 14-4M21 4v6h-6M22 15a8 8 0 0 1-14 4M7 24v-6h6"/>'
};
export const ic=(n,sz=24,c='i o')=>`<svg width="${sz}" height="${sz}" viewBox="0 0 28 28" class="${c}" aria-hidden="true">${IC[n]}</svg>`;
