/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,jsx}'],
  theme: { extend: { colors: { forest: '#263849', orange: '#ff9800', orangeLight: '#ffa424', blue: '#688db9', blueLight: '#789dca', cream: '#fffaf2' }, fontFamily: { sans: ['Inter', 'ui-sans-serif', 'system-ui'] } } },
  plugins: [],
}
