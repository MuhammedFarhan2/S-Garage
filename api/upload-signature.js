const crypto = require('crypto')

module.exports = async function handler(req, res) {
  if (req.method !== 'POST') return res.status(405).json({ error: 'Method not allowed' })

  const requiredEnv = [
  'FIREBASE_WEB_API_KEY',
  'ADMIN_EMAIL',
  'CLOUDINARY_CLOUD_NAME',
  'CLOUDINARY_API_KEY',
  'CLOUDINARY_API_SECRET',
  'CLOUDINARY_UPLOAD_PRESET',
]
  const missingEnv = requiredEnv.filter((key) => !process.env[key])
  if (missingEnv.length) {
    return res.status(500).json({ error: `Server misconfigured: missing ${missingEnv.join(', ')}` })
  }

  const authHeader = req.headers.authorization || ''
  const token = authHeader.startsWith('Bearer ') ? authHeader.slice(7) : ''
  if (!token) return res.status(401).json({ error: 'Unauthorized: please log in again.' })

const verifyResponse = await fetch(
    `https://identitytoolkit.googleapis.com/v1/accounts:lookup?key=${process.env.FIREBASE_WEB_API_KEY}`,
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ idToken: token }),
    },
  )

  if (!verifyResponse.ok) {
    let detail = {}
    try {
      detail = await verifyResponse.json()
    } catch {}
    console.error('Firebase token verification failed', verifyResponse.status, detail)
    return res.status(401).json({
      error: 'Unauthorized: Firebase token verification failed. Check FIREBASE_WEB_API_KEY and session.',
      firebaseStatus: verifyResponse.status,
      firebaseBody: detail,
    })
  }

  const data = await verifyResponse.json()
  const user = data.users?.[0]
  if (!user || user.email !== process.env.ADMIN_EMAIL) {
    return res.status(403).json({ error: 'Forbidden: this account is not the configured admin.' })
  }

  const claims = await verifyResponse.json()
  if (claims.email !== process.env.ADMIN_EMAIL) {
    return res.status(403).json({ error: 'Forbidden: this account is not the configured admin.' })
  }

  const timestamp = Math.floor(Date.now() / 1000)
  const preset = process.env.CLOUDINARY_UPLOAD_PRESET || 'sgarage'
  const params = { timestamp, upload_preset: preset }
  const toSign = Object.keys(params)
    .sort()
    .map((key) => `${key}=${params[key]}`)
    .join('&')
  const signature = crypto.createHash('sha1').update(toSign + process.env.CLOUDINARY_API_SECRET).digest('hex')

  return res.status(200).json({
    signature,
    timestamp,
    api_key: process.env.CLOUDINARY_API_KEY,
    cloud_name: process.env.CLOUDINARY_CLOUD_NAME,
  })
}