import type { Config } from 'tailwindcss';

const config: Config = {
  content: [
    './app/**/*.{ts,tsx}',
    './components/**/*.{ts,tsx}',
    './lib/**/*.{ts,tsx}',
  ],
  theme: {
    extend: {
      colors: {
        ink: '#18202b',
        paper: '#f4f1e8',
        surface: '#fffdf7',
        raised: '#ebe6d9',
        line: '#d7d0c0',
        brand: '#0f766e',
        'brand-soft': '#d8eee9',
        saffron: '#9a4a0a',
        'saffron-soft': '#f7e5c8',
        danger: '#b42318',
        'danger-soft': '#fbe4e1',
        muted: '#5c6675',
      },
      boxShadow: {
        panel: '0 18px 50px rgba(24, 32, 43, 0.10)',
      },
    },
  },
  plugins: [],
};

export default config;
