/** @type {import('tailwindcss').Config} */
export default {
  content: [
    "./index.html",
    "./src/**/*.{js,ts,jsx,tsx}",
  ],
  theme: {
    extend: {
      colors: {
        brand: {
          teal: '#008489',
          'teal-dark': '#00696d',
          'teal-hover': '#007276',
          'teal-soft': '#E6F4F3',
          'teal-light': '#E6F4F3',
          coral: '#FF385C',
          'coral-hover': '#E0294C',
          'coral-soft': '#FFE8EC',
          cream: '#FFF7F2',
          surface: '#FCF9F8',
          canvas: '#FAF8F5',
          dark: '#222222',
          muted: '#717171',
          border: '#EBEBEB',
          'border-dark': '#E0DCD8',
        },
        surface: {
          DEFAULT: '#FFF7F2',
          card: '#FFFFFF',
          dim: '#DCD9D9',
          bright: '#FCF9F8',
          container: '#F6ECE6',
          'container-low': '#FAF7F5',
          'container-lowest': '#FFFFFF',
        }
      },
      fontFamily: {
        sans: ['Inter', 'system-ui', '-apple-system', 'sans-serif'],
        heading: ['"Plus Jakarta Sans"', 'Inter', 'system-ui', 'sans-serif'],
        display: ['"Plus Jakarta Sans"', 'Inter', 'system-ui', 'sans-serif'],
      },
      borderRadius: {
        'sm': '0.25rem',
        DEFAULT: '0.5rem',
        'md': '0.75rem',
        'lg': '1rem',
        'xl': '1.25rem',
        '2xl': '1.5rem',
        '3xl': '2rem',
        'full': '9999px',
      },
      boxShadow: {
        'subtle': '0 2px 10px rgba(0, 0, 0, 0.03)',
        'card': '0 4px 20px rgba(0, 0, 0, 0.04)',
        'hover': '0 10px 24px rgba(0, 0, 0, 0.08)',
        'modal': '0 16px 36px rgba(0, 0, 0, 0.12)',
      }
    },
  },
  plugins: [],
}
