/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,ts,jsx,tsx}'],
  theme: {
    extend: {
      colors: {
        ink: '#0F172A',
        slateBody: '#475569',
        slateMuted: '#94A3B8',
        sidebarBg: '#F9FAFB',
        borderLine: '#E5E7EB',
        emeraldOk: '#16A34A',
      },
      fontFamily: {
        sans: ['"PingFang SC"', '"Microsoft YaHei"', '"Segoe UI"', 'system-ui', '-apple-system', 'sans-serif'],
        mono: ['"Cascadia Mono"', '"Consolas"', '"SFMono-Regular"', 'ui-monospace', 'monospace'],
      },
    },
  },
  plugins: [],
};
