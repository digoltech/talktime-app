/** @type {import('tailwindcss').Config} */
module.exports = {
  content: [
    './app/**/*.{js,jsx,ts,tsx}',
    './components/**/*.{js,jsx,ts,tsx}',
    './screens/**/*.{js,jsx,ts,tsx}',
    './Navigation.{js,jsx,ts,tsx}',
  ],
  darkMode: 'class',
  plugins: [],
  presets: [require('nativewind/preset')],
  theme: {
    extend: {
      animation: {},
      borderRadius: {
        lg: '0.5rem',
        md: 'calc(0.5rem - 2px)',
        sm: 'calc(0.5rem - 4px)',
      },
      colors: {
        accent: {
          DEFAULT: '#F7d141',
          foreground: '#1a1a1a',
        },
        background: '#FEF7DB',
        border: '#DDD6FE', // Violet-200
        card: {
          DEFAULT: '#EDE9FE', // Violet-100
          foreground: '#1E1B4B',
        },
        destructive: {
          DEFAULT: '#DC2626', // Red-600
          foreground: '#ffffff',
        },
        foreground: '#4C1D95', // Violet-900
        input: '#DDD6FE', // Violet-200
        muted: {
          DEFAULT: '#E0E7FF', // Indigo-100
          foreground: '#6B7280',
        },
        popover: {
          DEFAULT: '#EDE9FE',
          foreground: '#1E1B4B',
        },
        primary: {
          DEFAULT: '#6D00D9', // Violet-800
          foreground: '#ffffff',
        },
        ring: '#7C3AED', // Violet-500
        secondary: {
          DEFAULT: '#A78BFA', // Violet-400
          foreground: '#ffffff',
        },
      },
      filter: {
        dropShadowDark: 'drop-shadow(0 1px 1px rgb(255 255 255 / 1))',
        dropShadowLight: 'drop-shadow(0 1px 1px rgb(0 0 0 / 1))',
      },
      fontFamily: {
        mono: ['SpaceMono'],
      },
      keyframes: {
        'accordion-down': {
          from: { height: '0' },
          to: { height: 'var(--radix-accordion-content-height)' },
        },
        'accordion-up': {
          from: { height: 'var(--radix-accordion-content-height)' },
          to: { height: '0' },
        },
      },
    },
  },
};
