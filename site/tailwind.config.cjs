// Tailwind 3 + Flowbite 2 (the Pro admin dashboard's pairing); primary is Tailwind blue,
// as in the Pro theme.
const colors = require('tailwindcss/colors');

module.exports = {
  darkMode: 'class',
  content: ['./src/**/*.mjs', './node_modules/flowbite/**/*.js'],
  theme: {
    extend: {
      colors: { primary: colors.blue },
      fontFamily: {
        sans: ['Inter', 'ui-sans-serif', 'system-ui', '-apple-system', 'Segoe UI', 'Roboto', 'sans-serif'],
        body: ['Inter', 'ui-sans-serif', 'system-ui', '-apple-system', 'Segoe UI', 'Roboto', 'sans-serif'],
      },
    },
  },
  plugins: [require('flowbite/plugin')],
};
