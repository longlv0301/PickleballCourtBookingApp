import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

// https://vite.dev/config/
export default defineConfig({
  devtools: {
    // Remove this `apply` property to enable devtools for build as well
    apply: 'serve',
  },
  plugins: [react()],
  build: {
    rolldownOptions: {
      output: {
        codeSplitting: {
          groups: [
            {
              name: 'react-vendor',
              test: /node_modules[\\/](react|react-dom|react-router|react-router-dom|scheduler)[\\/]/,
            },
            {
              name: 'ui-vendor',
              test: /node_modules[\\/](bootstrap|react-bootstrap|@restart|@popperjs|lucide-react|react-toastify)[\\/]/,
            },
            {
              name: 'form-vendor',
              test: /node_modules[\\/](formik|yup|react-datepicker|date-fns|axios)[\\/]/,
            },
            {
              name: 'charts-vendor',
              test: /node_modules[\\/](recharts|d3-|victory-vendor|lodash)[\\/]/,
            },
            {
              name: 'konva-vendor',
              test: /node_modules[\\/](konva|react-konva)[\\/]/,
            },
          ],
        },
      },
    },
  },
})
