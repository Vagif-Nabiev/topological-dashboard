/** @type {import('tailwindcss').Config} */
export default {
  content: [
    "./index.html",
    "./src/**/*.{js,ts,jsx,tsx}",
  ],
  theme: {
    extend: {
      colors: {
        // Light Canvas (Data Journalism Aesthetic)
        shell:       '#F8FAFC', // slate-50
        surface:     '#FFFFFF',
        raised:      '#F1F5F9', // slate-100
        ink:         '#0F172A', // slate-900
        muted:       '#64748B', // slate-500
        border:      '#E2E8F0', // slate-200
        // Dark Canvas
        dShell:      '#0F172A', // slate-900
        dSurface:    '#1E293B', // slate-800
        dRaised:     '#334155', // slate-700
        dInk:        '#F1F5F9', // slate-100
        dMuted:      '#94A3B8', // slate-400
        dBorder:     '#334155', // slate-700
        // Primary actions
        terra:       '#EA580C', // orange-600
        terraHover:  '#C2410C', // orange-700
        amber:       '#F59E0B',
        // Dark canvas (graph area) now identical to shell for seamless look
        canvas:      '#F8FAFC',
        // Graph node colors
        hub:         '#3B82F6',
        bridge:      '#0D9488',
        community:   '#D97706',
        peripheral:  '#64748B',
        cyan:        '#06B6D4',
      },
      fontFamily: {
        editorial: ['"Playfair Display"', 'serif'],
        body:      ['"Source Sans 3"', 'sans-serif'],
        data:      ['"IBM Plex Mono"', 'monospace'],
      },
    },
  },
  plugins: [],
}
