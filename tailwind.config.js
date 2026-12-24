/** @type {import('tailwindcss').Config} */
const color = (name) => `var(--color-${name})`;
const names = [
  'bg-primary', 'bg-panel', 'bg-surface', 'bg-surface-2', 'bg-hover', 'bg-active',
  'text-primary', 'text-secondary', 'text-tertiary', 'text-quaternary',
  'accent', 'accent-hover', 'accent-muted', 'accent-soft', 'on-accent',
  'border-default', 'border-subtle', 'border-hover', 'border-strong',
  'success', 'warning', 'warning-soft', 'error', 'error-soft',
  'people', 'people-strong', 'people-soft', 'chart',
];

// The values are in src/app.css. They are CSS variables, so `bg-error/10` does nothing: use the -soft colours.
export default {
  content: ['./index.html', './src/**/*.{js,ts,jsx,tsx}'],
  theme: {
    extend: {
      colors: Object.fromEntries(names.map((name) => [name, color(name)])),
      borderColor: { DEFAULT: color('border-default') },
      borderRadius: Object.fromEntries(
        ['sm', 'md', 'lg', 'xl', 'full'].map((size) => [`radius-${size}`, `var(--radius-${size})`]),
      ),
      backgroundImage: { flow: 'var(--flow)' },
      fontFamily: { display: 'var(--font-display)', text: 'var(--font-text)', mono: 'var(--font-mono)' },
    },
  },
  plugins: [],
};
