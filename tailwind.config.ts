import type { Config } from 'tailwindcss'

const config: Config = {
  content: ['./index.html', './src/**/*.{js,jsx,ts,tsx}'],
  darkMode: 'class',
  theme: {
    extend: {
      colors: {
        // v2 (tokens, DESIGN.md)
        bg: 'var(--bg)',
        card: 'var(--card)',
        'card-2': 'var(--card-2)',
        line: 'var(--line)',
        text: 'var(--text)',
        'text-2': 'var(--text-2)',
        'text-3': 'var(--text-3)',
        neon: 'var(--neon)',
        'neon-ink': 'var(--neon-ink)',
        alert: 'var(--alert)',
        'aurora-1': 'var(--aurora-1)',
        'aurora-2': 'var(--aurora-2)',
        'aurora-3': 'var(--aurora-3)',
      },
      fontFamily: {
        sans: ['-apple-system', '"SF Pro Text"', 'Inter', 'system-ui', 'sans-serif'],
      },
      borderRadius: {
        xl2: 'var(--r-xl)',
        lg2: 'var(--r-lg)',
        md2: 'var(--r-md)',
        sm2: 'var(--r-sm)',
        pill: 'var(--r-pill)',
      },
      boxShadow: {
        glow: 'var(--glow-neon)',
      },
      animation: {
        'slide-up': 'slideUp 280ms cubic-bezier(0.32, 0.72, 0, 1)',
        'fade-in': 'fadeIn 200ms ease-out',
      },
      keyframes: {
        slideUp: {
          from: { transform: 'translateY(100%)' },
          to: { transform: 'translateY(0)' },
        },
        fadeIn: {
          from: { opacity: '0' },
          to: { opacity: '1' },
        },
      },
    },
  },
  plugins: [],
}

export default config
