import type { Config } from 'tailwindcss';

export default {
  darkMode: ['class'],
  content: [
    './index.html',
    './src/**/*.{js,ts,jsx,tsx}',
  ],
  theme: {
    extend: {
      colors: {
        compass: {
          main: '#001e2b',        // MongoDB deep slate
          surface: '#1c2d38',     // Cards, sidebar
          input: '#0c1821',       // Inputs, editors
          hover: '#253746',       // Row/button hover
          active: '#2f4354',      // Active items
          border: '#3d4f58',      // Outlines
          subtle: '#21313c',      // Subtle dividers
          green: {
            DEFAULT: '#00ed64',   // MongoDB spring green
            hover: '#00c853',
            dark: '#00684a',
            subtle: 'rgba(0, 237, 100, 0.1)',
          },
          text: {
            primary: '#ffffff',
            body: '#e8edeb',
            muted: '#889397',
            subtle: '#5c6c75',
          },
          red: '#db3030',
          blue: '#0498ec',
          yellow: '#fef7db'
        }
      },
      fontFamily: {
        sans: ['"Euclid Circular A"', '-apple-system', 'BlinkMacSystemFont', '"Segoe UI"', 'Roboto', 'sans-serif'],
        mono: ['"Source Code Pro"', 'Menlo', 'Monaco', '"Courier New"', 'monospace']
      }
    },
  },
  plugins: [],
} satisfies Config;
