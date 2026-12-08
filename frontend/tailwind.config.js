/** @type {import('tailwindcss').Config} */
export default {
  content: ["./index.html", "./src/**/*.{js,ts,jsx,tsx}"],
  theme: {
    extend: {
      fontFamily: {
        sans: ['"Schibsted Grotesk"', 'system-ui', '-apple-system', 'sans-serif'],
      },
      colors: {
        // navy-tinted greys; 900 is the ink
        ink: {
          50: '#f4f6f9', 100: '#e9edf2', 200: '#d9dee5', 300: '#bcc4cf', 400: '#8b96a5',
          500: '#5f6b7a', 600: '#475363', 700: '#334050', 800: '#1f2d3e', 900: '#13243a',
        },
        // marks the stage the caller is on
        signal: { DEFAULT: '#f2c14e', soft: '#fdf4dc' },
      },
    },
  },
  plugins: [],
}
