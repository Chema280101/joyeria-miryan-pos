/**
 * Image Optimizer Utility for Atelier POS Boutique
 * 
 * Compresses images client-side before storage or upload.
 * Reduces 5MB-10MB mobile phone photos taken by store staff
 * down to ~30-55 KB WebP without noticeable loss on POS screens or mobile catalogs.
 */

export interface CompressionOptions {
  maxDimension?: number      // Max width or height in pixels (default 600)
  quality?: number           // Compression quality 0.0 to 1.0 (default 0.78)
  format?: 'image/webp' | 'image/jpeg'
  cropSquare?: boolean       // Whether to crop 1:1 center square (ideal for product cards)
}

export interface CompressedImageResult {
  dataUrl: string
  blob: Blob
  file: File
  originalSizeKb: number
  compressedSizeKb: number
  savingsPercent: number
  width: number
  height: number
}

/**
 * Compresses and resizes an image file directly in the browser using HTML5 Canvas.
 */
export async function compressProductImage(
  file: File | Blob,
  options: CompressionOptions = {}
): Promise<CompressedImageResult> {
  const {
    maxDimension = 600,
    quality = 0.78,
    format = 'image/webp',
    cropSquare = false,
  } = options

  const originalSizeBytes = file.size
  const originalSizeKb = Math.round((originalSizeBytes / 1024) * 10) / 10

  return new Promise((resolve, reject) => {
    // 1. Create temporary object URL
    const objectUrl = URL.createObjectURL(file)
    const img = new Image()

    img.onload = () => {
      URL.revokeObjectURL(objectUrl)

      try {
        let srcX = 0
        let srcY = 0
        let srcWidth = img.naturalWidth || img.width
        let srcHeight = img.naturalHeight || img.height

        // Calculate target dimensions
        let targetWidth = srcWidth
        let targetHeight = srcHeight

        if (cropSquare) {
          // Center-crop to 1:1 square
          const minEdge = Math.min(srcWidth, srcHeight)
          srcX = (srcWidth - minEdge) / 2
          srcY = (srcHeight - minEdge) / 2
          srcWidth = minEdge
          srcHeight = minEdge

          targetWidth = Math.min(minEdge, maxDimension)
          targetHeight = targetWidth
        } else if (srcWidth > maxDimension || srcHeight > maxDimension) {
          // Maintain aspect ratio, bounding to maxDimension
          if (srcWidth > srcHeight) {
            targetWidth = maxDimension
            targetHeight = Math.round((srcHeight * maxDimension) / srcWidth)
          } else {
            targetHeight = maxDimension
            targetWidth = Math.round((srcWidth * maxDimension) / srcHeight)
          }
        }

        // 2. Render on offscreen Canvas
        const canvas = document.createElement('canvas')
        canvas.width = targetWidth
        canvas.height = targetHeight
        const ctx = canvas.getContext('2d', { alpha: false })

        if (!ctx) {
          throw new Error('No se pudo inicializar el contexto de imagen del navegador.')
        }

        // Fill background with white in case of transparent png or margins
        ctx.fillStyle = '#FFFFFF'
        ctx.fillRect(0, 0, targetWidth, targetHeight)

        // Draw image with high quality smoothing
        ctx.imageSmoothingEnabled = true
        ctx.imageSmoothingQuality = 'high'
        ctx.drawImage(
          img,
          srcX,
          srcY,
          srcWidth,
          srcHeight,
          0,
          0,
          targetWidth,
          targetHeight
        )

        // 3. Export to WebP (with fallback to JPEG if browser doesn't support WebP)
        let mimeType = format
        let dataUrl = canvas.toDataURL(mimeType, quality)

        // Some very old browsers return PNG if WebP unsupported
        if (!dataUrl.startsWith(`data:${mimeType}`)) {
          mimeType = 'image/jpeg'
          dataUrl = canvas.toDataURL(mimeType, quality)
        }

        canvas.toBlob(
          (blob) => {
            if (!blob) {
              // Fallback to dataUrl conversion if toBlob fails
              const byteString = atob(dataUrl.split(',')[1])
              const ab = new ArrayBuffer(byteString.length)
              const ia = new Uint8Array(ab)
              for (let i = 0; i < byteString.length; i++) {
                ia[i] = byteString.codePointAt(i) ?? 0
              }
              const fallbackBlob = new Blob([ab], { type: mimeType })
              finish(fallbackBlob)
            } else {
              finish(blob)
            }
          },
          mimeType,
          quality
        )

        function finish(finalBlob: Blob) {
          const compressedSizeBytes = finalBlob.size
          const compressedSizeKb = Math.round((compressedSizeBytes / 1024) * 10) / 10
          const savings = Math.max(0, originalSizeBytes - compressedSizeBytes)
          const savingsPercent = originalSizeBytes > 0
            ? Math.round((savings / originalSizeBytes) * 100)
            : 0

          const originalName = (file as File).name || 'product_photo.webp'
          const cleanName = originalName.replace(/\.[^/.]+$/, '') + '.webp'
          const compressedFile = new File([finalBlob], cleanName, {
            type: mimeType,
            lastModified: Date.now(),
          })

          resolve({
            dataUrl,
            blob: finalBlob,
            file: compressedFile,
            originalSizeKb,
            compressedSizeKb,
            savingsPercent,
            width: targetWidth,
            height: targetHeight,
          })
        }
      } catch (err) {
        reject(err)
      }
    }

    img.onerror = () => {
      URL.revokeObjectURL(objectUrl)
      reject(new Error('No se pudo leer la imagen seleccionada.'))
    }

    img.src = objectUrl
  })
}
