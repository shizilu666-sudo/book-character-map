/** @type {import('tailwindcss').Config} */
export default {
  content: ["./index.html", "./src/**/*.{js,ts,jsx,tsx}"],
  theme: {
    extend: {
      colors: {
        surface: {
          DEFAULT: '#080706',
          raised: '#100F0D',
          overlay: '#1B1814',
        },
        border: {
          DEFAULT: '#302B25',
          light: '#4A4034',
        },
        text: {
          DEFAULT: '#E7E0D4',
          secondary: '#B3AA9E',
          muted: '#8E857A',
        },
        accent: {
          DEFAULT: '#B58F57',
          hover: '#C6A46D',
          muted: 'rgba(181,143,87,0.14)',
        },
      },
      fontFamily: {
        mono: ['"IBM Plex Mono"', 'ui-monospace', 'SFMono-Regular', 'monospace'],
        sans: ['-apple-system', 'BlinkMacSystemFont', '"Segoe UI"', '"PingFang SC"', '"Hiragino Sans GB"', '"Microsoft YaHei"', 'sans-serif'],
      },
      fontSize: {
        'display': ['1.5rem', { lineHeight: '1.3', fontWeight: '600', letterSpacing: '-0.02em' }],
        'title': ['1.125rem', { lineHeight: '1.4', fontWeight: '600' }],
        'subtitle': ['0.875rem', { lineHeight: '1.5', fontWeight: '500' }],
        'body': ['0.8125rem', { lineHeight: '1.6' }],
        'caption': ['0.75rem', { lineHeight: '1.5' }],
        'tiny': ['0.6875rem', { lineHeight: '1.4' }],
      },
    },
  },
  plugins: [],
}
