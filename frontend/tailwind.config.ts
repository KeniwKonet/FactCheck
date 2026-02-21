import type { Config } from 'tailwindcss'

const config: Config = {
  content: ['./src/**/*.{js,ts,jsx,tsx,mdx}'],
  theme: {
    extend: {
      colors: {
        brand: { 50: '#eff6ff', 100: '#dbeafe', 500: '#2563eb', 600: '#1e40af', 700: '#1d4ed8', 900: '#0f172a' },
        verdict: {
          true: '#16a34a', 'true-bg': '#dcfce7',
          false: '#dc2626', 'false-bg': '#fee2e2',
          misleading: '#d97706', 'misleading-bg': '#fef3c7',
          unverified: '#2563eb', 'unverified-bg': '#dbeafe',
          satire: '#7c3aed', 'satire-bg': '#ede9fe',
        },
      },
      fontFamily: {
        display: ['"Instrument Serif"', 'Georgia', 'serif'],
        sans: ['"DM Sans"', 'system-ui', 'sans-serif'],
      },
    },
  },
  plugins: [],
}
export default config
