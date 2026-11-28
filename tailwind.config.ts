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
        // v1 (se quita en la Tarea 22)
        background: '#0A0A0F',
        surface: '#141420',
        elevated: '#1E1E2E',
        border: '#2A2A3E',
        primary: {
          DEFAULT: '#10B981',
          dark: '#059669',
        },
        'text-primary': '#F8F8FC',
        'text-secondary': '#94A3B8',
        'text-disabled': '#4A5568',
        destructive: '#EF4444',
        warning: '#F59E0B',
        info: '#3B82F6',
      },
      fontFamily: {
        serif: ['"DM Serif Display"', 'Georgia', 'serif'],
        sans: ['-apple-system', '"SF Pro Text"', 'Inter', 'system-ui', 'sans-serif'],
      },
      borderRadius: {
        xl2: 'var(--r-xl)',
        lg2: 'var(--r-lg)',
        md2: 'var(--r-md)',
        sm2: 'var(--r-sm)',
        pill: 'var(--r-pill)',
        // v1
        card: '12px',
        modal: '16px',
        chip: '999px',
        hero: '24px',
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
