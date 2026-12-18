import type { Config } from 'tailwindcss';

const config: Config = {
  content: ['./src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      colors: {
        brand: {
          50: '#eef7ff',
          100: '#d9edff',
          500: '#0f766e',
          600: '#0d655e',
          700: '#0b4f4a',
        },
      },
    },
  },
  plugins: [],
};

export default config;
