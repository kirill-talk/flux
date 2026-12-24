/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,ts,jsx,tsx}'],
  theme: {
    extend: {
      fontFamily: {
        sans: ['"Plus Jakarta Sans"', 'system-ui', 'sans-serif'],
        display: ['"Plus Jakarta Sans"', 'system-ui', 'sans-serif'],
        headline: ['"Plus Jakarta Sans"', 'system-ui', 'sans-serif'],
        title: ['"Plus Jakarta Sans"', 'system-ui', 'sans-serif'],
        label: ['"JetBrains Mono"', 'ui-monospace', 'monospace'],
        body: ['"JetBrains Mono"', 'ui-monospace', 'monospace'],
        mono: ['"JetBrains Mono"', 'ui-monospace', 'monospace'],
      },
      transitionDuration: { 'state-change': '180ms' },
      colors: {
        surface: '#292F37',
        'surface-pewter': '#3A424D',
        'surface-low': '#242A31',
        'surface-container': '#303741',
        'surface-high': '#3D4552',
        'on-surface': '#F1F5F9',
        'on-variant': '#BAC4D0',
        champagne: '#E2C285',
        ice: '#8FC5E8',
        sage: '#8CCDB9',
        coral: '#E58E82',
        muted: '#7D8794',
        outline: '#414954',
      },
    },
  },
  plugins: [],
};
