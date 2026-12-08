/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      colors: {
        navy: { DEFAULT: '#1B2A49', 700: '#2A3C63', 600: '#3A4F7D', 500: '#566B97' },
        cream: { DEFAULT: '#FBF6EC', 200: '#F3EBD9', 300: '#E8DCC3' },
        orange: { DEFAULT: '#FF7F3F', dark: '#D9602A' },
        teal: { DEFAULT: '#1FB5A5', dark: '#138B7E' },
        sun: { DEFAULT: '#FFC93C', dark: '#D9A11A' },
      },
      fontFamily: {
        display: ['Fredoka', 'system-ui', 'sans-serif'],
        body: ['"Nunito Sans"', 'system-ui', 'sans-serif'],
      },
      boxShadow: {
        pop: '0 6px 0 rgba(27,42,73,0.22)',
        card: '0 10px 30px -12px rgba(27,42,73,0.35)',
      },
    },
  },
  plugins: [],
}
