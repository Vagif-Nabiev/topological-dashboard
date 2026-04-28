/** @type {import('tailwindcss').Config} */
export default {
  content: [
    "./index.html",
    "./src/**/*.{js,ts,jsx,tsx}",
  ],
  theme: {
    extend: {
      colors: {
        // Warm Shell (UI chrome)
        shell:       '#FAFAF9',
        surface:     '#F5F5F4',
        raised:      '#E7E5E4',
        ink:         '#1C1917',
        muted:       '#57534E',
        border:      '#D6D3D1',
        // Primary actions
        terra:       '#C2410C',
        terraHover:  '#9A3412',
        amber:       '#F59E0B',
        // Dark canvas (graph area)
        canvas:      '#1C1917',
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
