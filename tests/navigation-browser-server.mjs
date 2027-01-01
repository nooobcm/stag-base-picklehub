import { createServer } from 'vite'

// Hold the document load open so Chrome's --dump-dom can collect the checks
// using real animation frames instead of virtual time.
const server = await createServer({
  server: { host: '127.0.0.1', port: 5183, strictPort: true },
  plugins: [{
    name: 'navigation-check-delay',
    configureServer(vite) {
      vite.middlewares.use('/__navigation_check_wait', (_request, response) => {
        setTimeout(() => {
          response.setHeader('Content-Type', 'image/svg+xml')
          response.end('<svg xmlns="http://www.w3.org/2000/svg" width="1" height="1"/>')
        }, 35000)
      })
    },
  }],
})
await server.listen()
