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
        ok: 'var(--ok)',
        pill: 'var(--pill)',
        glass: 'var(--glass)',
        'glass-line': 'var(--glass-line)',
        agua: 'var(--agua)',
        'agua-2': 'var(--agua-2)',
        'agua-alert': 'var(--agua-alert)',
        'agua-alert-2': 'var(--agua-alert-2)',
        'cat-gris': 'var(--cat-gris-bg)',
        'cat-gris-ink': 'var(--cat-gris-ink)',
        'cat-amarillo': 'var(--cat-amarillo-bg)',
        'cat-amarillo-ink': 'var(--cat-amarillo-ink)',
        'cat-durazno': 'var(--cat-durazno-bg)',
        'cat-durazno-ink': 'var(--cat-durazno-ink)',
        'cat-rosa': 'var(--cat-rosa-bg)',
        'cat-rosa-ink': 'var(--cat-rosa-ink)',
        'cat-menta': 'var(--cat-menta-bg)',
        'cat-menta-ink': 'var(--cat-menta-ink)',
        'cat-azul': 'var(--cat-azul-bg)',
        'cat-azul-ink': 'var(--cat-azul-ink)',
        'cat-cian': 'var(--cat-cian-bg)',
        'cat-cian-ink': 'var(--cat-cian-ink)',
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
        'glow-agua': 'var(--glow-agua)',
        'glow-agua-alert': 'var(--glow-agua-alert)',
      },
      animation: {
        'slide-up': 'slideUp 280ms cubic-bezier(0.32, 0.72, 0, 1)',
        'slide-down': 'slideDown 220ms cubic-bezier(0.32, 0.72, 0, 1)',
        'fade-in': 'fadeIn 200ms ease-out',
      },
      keyframes: {
        slideUp: {
          from: { transform: 'translateY(100%)' },
          to: { transform: 'translateY(0)' },
        },
        slideDown: {
          from: { transform: 'translateY(-16px)', opacity: '0' },
          to: { transform: 'translateY(0)', opacity: '1' },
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
