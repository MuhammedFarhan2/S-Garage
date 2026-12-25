import { next } from '@vercel/functions'

export const config = {
  matcher: ['/panel-udfhbhsbvhdf', '/panel-udfhbhsbvhdf/:path*', '/admin.html'],
}

export default function middleware(request) {
  const authorization = request.headers.get('authorization')
  if (!authorization) return unauthorized()

  const [scheme, credentials] = authorization.split(' ')
  if (scheme?.toLowerCase() !== 'basic' || !credentials) return unauthorized()

  let decoded
  try {
    decoded = atob(credentials)
  } catch {
    return unauthorized()
  }

  const separator = decoded.indexOf(':')
  if (separator === -1) return unauthorized()

  const username = decoded.slice(0, separator)
  const password = decoded.slice(separator + 1)
  const expectedUsername = process.env.ADMIN_USERNAME
  const expectedPassword = process.env.ADMIN_PASSWORD

  if (!expectedUsername || !expectedPassword) return unauthorized()

  if (username === expectedUsername && password === expectedPassword) {
    return next()
  }

  return unauthorized()
}

function unauthorized() {
  return new Response('Authentication required', {
    status: 401,
    headers: {
      'WWW-Authenticate': 'Basic realm="Panel area", charset="UTF-8"',
      'Cache-Control': 'no-store',
    },
  })
}