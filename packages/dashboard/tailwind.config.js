/** @type {import('tailwindcss').Config} */
export default {
  content: ['./src/**/*.{ts,tsx}', './index.html'],
  theme: {
    extend: {
      colors: {
        surface: {
          DEFAULT: '#0f1117',
          2: '#161822',
          3: '#1e2030',
          4: '#262840',
          hover: '#2a2d42',
        },
        border: {
          DEFAULT: '#2e3148',
          light: '#3d4060',
        },
        accent: {
          DEFAULT: '#7c8fff',
          dim: '#5c6bc0',
          bright: '#a5b4fc',
          bg: 'rgba(124, 143, 255, 0.08)',
          'bg-hover': 'rgba(124, 143, 255, 0.15)',
        },
        text: {
          primary: '#e4e5ed',
          secondary: '#7e819a',
          muted: '#565972',
        },
        green: {
          soft: '#4ade80',
          bg: 'rgba(74, 222, 128, 0.1)',
        },
        red: {
          soft: '#f87171',
          bg: 'rgba(248, 113, 113, 0.1)',
        },
        yellow: {
          soft: '#fbbf24',
          bg: 'rgba(251, 191, 36, 0.1)',
        },
        cyan: {
          soft: '#67e8f9',
        },
        orange: {
          soft: '#fb923c',
        },
        pink: {
          soft: '#f472b6',
        },
        // Syntax colors
        syn: {
          key: '#7c8fff',
          string: '#f0a875',
          number: '#4ade80',
          boolean: '#67e8f9',
          null: '#565972',
        },
      },
      fontFamily: {
        sans: ['Inter', 'system-ui', '-apple-system', 'sans-serif'],
        mono: ['"JetBrains Mono"', '"Fira Code"', 'Menlo', 'monospace'],
      },
      fontSize: {
        '2xs': '0.65rem',
      },
      boxShadow: {
        glow: '0 0 20px rgba(124, 143, 255, 0.15)',
        panel: '0 1px 3px rgba(0, 0, 0, 0.3)',
      },
      animation: {
        'pulse-slow': 'pulse 3s cubic-bezier(0.4, 0, 0.6, 1) infinite',
        'fade-in': 'fadeIn 0.2s ease-out',
      },
      keyframes: {
        fadeIn: {
          '0%': { opacity: '0', transform: 'translateY(4px)' },
          '100%': { opacity: '1', transform: 'translateY(0)' },
        },
      },
    },
  },
  plugins: [],
}
