const crypto = require('crypto')
const busboy = require('busboy')

function parseMultipart(req) {
  return new Promise((resolve, reject) => {
    let bb
    try {
      bb = busboy({ headers: req.headers })
      req.pipe(bb)
    } catch (error) {
      reject(error)
      return
    }

    let fileBuffer = null
    let fileName = ''
    let mimeType = ''
    let fileCount = 0

    bb.on('file', (fieldname, file, info) => {
      if (fieldname !== 'file') {
        file.resume()
        return
      }

      const chunks = []
      file.on('data', (chunk) => chunks.push(chunk))
      file.on('end', () => {
        fileBuffer = Buffer.concat(chunks)
        fileName = info.filename
        mimeType = info.mimeType
        fileCount++
      })
    })

    bb.on('error', reject)
    bb.on('close', () => {
      if (fileCount === 0) reject(new Error('No file provided'))
      else resolve({ fileBuffer, fileName, mimeType })
    })
  })
}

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

  let upload
  try {
    upload = await parseMultipart(req)
  } catch (error) {
    return res.status(400).json({ error: 'Invalid upload payload' })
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

  const timestamp = Math.floor(Date.now() / 1000)
  const preset = process.env.CLOUDINARY_UPLOAD_PRESET || 'sgarage'
  const params = { timestamp, upload_preset: preset }
  const toSign = Object.keys(params)
    .sort()
    .map((key) => `${key}=${params[key]}`)
    .join('&')
  const signature = crypto.createHash('sha1').update(toSign + process.env.CLOUDINARY_API_SECRET).digest('hex')

  const form = new FormData()
  form.append('file', new Blob([upload.fileBuffer], { type: upload.mimeType || 'application/octet-stream' }), upload.fileName || 'photo')
  form.append('api_key', process.env.CLOUDINARY_API_KEY)
  form.append('timestamp', String(timestamp))
  form.append('signature', signature)
  form.append('upload_preset', preset)

  const response = await fetch(`https://api.cloudinary.com/v1_1/${process.env.CLOUDINARY_CLOUD_NAME}/image/upload`, {
    method: 'POST',
    body: form,
  })

  if (!response.ok) {
    let message = `Cloudinary upload failed (HTTP ${response.status})`
    try {
      const text = await response.text()
      if (text) {
        try {
          const data = JSON.parse(text)
          message = data?.error?.message || text
        } catch {
          message = text
        }
      }
    } catch {}
    console.error('Cloudinary upload failed', response.status, message)
    return res.status(502).json({ error: message })
  }

  const result = await response.json()
  return res.status(200).json({ url: result.secure_url, publicId: result.public_id })
}