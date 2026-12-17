/**
 * Curated icon set — paths extraits de Lucide v1.x (ISC license).
 * Chaque valeur est le contenu SVG interne (sans la balise <svg> elle-même).
 * Usage : import { ICONS } from './vendor/icons.js'
 */

export const ICONS = {
  // Navigation / structure
  'presets':
    `<path d="M5 7h6M5 12h10M5 17h6"/>` +
    `<circle cx="17" cy="7" r="2"/><circle cx="18" cy="17" r="2"/>`,

  'processing':
    `<path d="M5 18a8 8 0 1 1 14 0"/><path d="M12 14l4-4"/>`,

  'settings':
    `<path d="M12.22 2h-.44a2 2 0 0 0-2 2v.18a2 2 0 0 1-1 1.73l-.43.25a2 2 0 0 1-2 0l-.15-.08a2 2 0 0 0-2.73.73l-.22.38a2 2 0 0 0 .73 2.73l.15.08a2 2 0 0 1 1 1.74v.5a2 2 0 0 1-1 1.74l-.15.09a2 2 0 0 0-.73 2.73l.22.38a2 2 0 0 0 2.73.73l.15-.08a2 2 0 0 1 2 0l.43.25a2 2 0 0 1 1 1.73V20a2 2 0 0 0 2 2h.44a2 2 0 0 0 2-2v-.18a2 2 0 0 1 1-1.73l.43-.25a2 2 0 0 1 2 0l.15.08a2 2 0 0 0 2.73-.73l.22-.39a2 2 0 0 0-.73-2.73l-.15-.08a2 2 0 0 1-1-1.74v-.5a2 2 0 0 1 1-1.74l.15-.09a2 2 0 0 0 .73-2.73l-.22-.38a2 2 0 0 0-2.73-.73l-.15.08a2 2 0 0 1-2 0l-.43-.25a2 2 0 0 1-1-1.73V4a2 2 0 0 0-2-2z"/>` +
    `<circle cx="12" cy="12" r="3"/>`,

  // Actions génériques
  'x':
    `<path d="M18 6 6 18M6 6l12 12"/>`,

  'check':
    `<path d="M20 6 9 17l-5-5"/>`,

  'plus':
    `<path d="M12 5v14M5 12h14"/>`,

  'trash':
    `<path d="M3 6h18M8 6V4a1 1 0 0 1 1-1h6a1 1 0 0 1 1 1v2M19 6l-1 14` +
    `a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6"/>`,

  'save':
    `<path d="M19 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11l5 5v11a2 2 0 0 1-2 2z"/>` +
    `<path d="M17 21v-8H7v8M7 3v4h8"/>`,

  'export':
    `<path d="M12 16V4M8 8l4-4 4 4"/>`,

  // Thème
  'moon':
    `<path d="M12 3a6 6 0 0 0 9 9 9 9 0 1 1-9-9Z"/>`,

  'sun':
    `<circle cx="12" cy="12" r="4"/>` +
    `<path d="M12 2v2M12 20v2M4.22 4.22l1.42 1.42M18.36 18.36l1.42 1.42` +
    `M2 12h2M20 12h2M4.22 19.78l1.42-1.42M18.36 5.64l1.42-1.42"/>`,

  // Feedback / état
  'info':
    `<circle cx="12" cy="12" r="9"/><path d="M12 11v5M12 8h.01"/>`,

  // Fichiers
  'upload-cloud':
    `<path d="M12 16V8M9 11l3-3 3 3"/>` +
    `<path d="M20 16.5A4.5 4.5 0 0 0 18 8h-1.26A7 7 0 1 0 4 14.9"/>`,

  // Navigation verticale (ReorderTable)
  'chevron-up':
    `<path d="M18 15l-6-6-6 6"/>`,

  'chevron-down':
    `<path d="M6 9l6 6 6-6"/>`,
  // Run status (footer): Lucide circle-dashed, loader-circle, circle-check,
  // circle-alert, circle-stop
  'status-idle':
    `<path d="M10.1 2.182a10 10 0 0 1 3.8 0"/><path d="M13.9 21.818a10 10 0 0 1-3.8 0"/>` +
    `<path d="M17.609 3.721a10 10 0 0 1 2.69 2.7"/><path d="M2.182 13.9a10 10 0 0 1 0-3.8"/>` +
    `<path d="M20.279 17.609a10 10 0 0 1-2.7 2.69"/><path d="M21.818 10.1a10 10 0 0 1 0 3.8"/>` +
    `<path d="M3.721 6.391a10 10 0 0 1 2.7-2.69"/><path d="M6.391 20.279a10 10 0 0 1-2.69-2.7"/>`,
  'status-running': `<path d="M21 12a9 9 0 1 1-6.219-8.56"/>`,
  'status-done': `<circle cx="12" cy="12" r="10"/><path d="m9 12 2 2 4-4"/>`,
  'status-error':
    `<circle cx="12" cy="12" r="10"/><line x1="12" x2="12" y1="8" y2="12"/>` +
    `<line x1="12" x2="12.01" y1="16" y2="16"/>`,
  'status-stopped': `<circle cx="12" cy="12" r="10"/><rect x="9" y="9" width="6" height="6" rx="1"/>`,
};
