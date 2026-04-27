/** @type {import('tailwindcss').Config} */
export default {
  content: [
    "./index.html",
    "./src/**/*.{js,ts,jsx,tsx}",
  ],
  theme: {
    extend: {
      colors: {
        primary: '#3B82F6', // Corporate blue
        secondary: '#10B981', // Clean green
        tertiary: '#F59E0B', // Warning amber
        neutral: {
          900: '#18181B', // Dark slate text
          800: '#27272A',
          200: '#E4E4E7', // Borders
          100: '#F4F4F5', // App background
          50: '#FAFAFA'   // Panel background
        }
      },
      fontFamily: {
        sans: ['"IBM Plex Sans"', 'sans-serif'],
        display: ['"IBM Plex Sans"', 'sans-serif'],
        mono: ['"IBM Plex Mono"', 'monospace']
      }
    },
  },
  plugins: [],
}
