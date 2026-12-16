/** Colours are CSS variables (see src/index.css) so that dark mode is one block. */
const colour = (name) => `rgb(var(--${name}) / <alpha-value>)`;

/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  theme: {
    screens: {
      // Stage left, controls right.
      wide: '900px',
    },
    extend: {
      colors: {
        stage: colour('stage'),
        column: colour('column'),
        ink: colour('ink'),
        muted: colour('muted'),
        rule: colour('rule'),
        field: colour('field'),
        edge: colour('edge'),
        accent: colour('accent'),
        'on-accent': colour('on-accent'),
        warn: colour('warn'),
        lost: colour('lost'),
      },
      fontFamily: {
        sans: ['Barlow', 'system-ui', 'sans-serif'],
        display: ['"Barlow Semi Condensed"', 'Barlow', 'system-ui', 'sans-serif'],
      },
    },
  },
  plugins: [],
};
