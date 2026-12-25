const crypto = require('crypto')

module.exports = async function handler(req, res) {
  if (req.method !== 'POST') return res.status(405).json({ error: 'Method not allowed' })

  const authHeader = req.headers.authorization || ''
  const token = authHeader.startsWith('Bearer ') ? authHeader.slice(7) : ''
  if (!token) return res.status(401).json({ error: 'Unauthorized' })

  const verifyResponse = await fetch(`https://securetoken.googleapis.com/v1/check?key=${process.env.FIREBASE_WEB_API_KEY}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: `id_token=${encodeURIComponent(token)}`,
  })

  if (!verifyResponse.ok) return res.status(401).json({ error: 'Unauthorized' })

  const claims = await verifyResponse.json()
  if (claims.email !== process.env.ADMIN_EMAIL) return res.status(403).json({ error: 'Forbidden' })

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