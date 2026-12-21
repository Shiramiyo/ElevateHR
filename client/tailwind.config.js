/** @type {import('tailwindcss').Config} */
export default {
  content: [
    "./index.html",
    "./src/**/*.{js,ts,jsx,tsx}",
  ],
  theme: {
    extend: {
      fontFamily: {
        sans: ['Inter', '-apple-system', 'BlinkMacSystemFont', 'Segoe UI', 'sans-serif'],
        mono: ['JetBrains Mono', 'ui-monospace', 'SFMono-Regular', 'monospace'],
      },
      colors: {
        accent: {
          50: '#eef7f4',
          100: '#d5ebe3',
          200: '#add7c9',
          500: '#16654e',
          600: '#0f4c3a',
          700: '#0b3b2d',
          800: '#082c21',
        },
        brand: {
          50: '#eef7f4',
          100: '#d5ebe3',
          200: '#add7c9',
          300: '#7abfa8',
          400: '#479f84',
          500: '#16654e',
          600: '#0f4c3a',
          700: '#0b3b2d',
          800: '#082c21',
          900: '#051f17',
        }
      }
    },
  },
  plugins: [],
};
