export default {
  content: [
    './index.html',
    './src/*.{ts,tsx}',
    './src/{analytics,components,i18n,services,types}/**/*.{ts,tsx}',
  ],
  theme: {
    extend: {
      colors: {
        lb: {
          bg: '#14181c',
          surface: '#1f262d',
          elevated: '#283038',
          border: '#2c3440',
          text: '#eef2f6',
          muted: '#99aabb',
          green: '#00e054',
          orange: '#ff8000',
          blue: '#40bcf4',
        },
      },
      fontFamily: {
        sans: ['Inter', 'system-ui', '-apple-system', 'BlinkMacSystemFont', 'Segoe UI', 'Roboto', 'sans-serif'],
      },
    },
  },
  plugins: [],
};
