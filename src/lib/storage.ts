import { supabase } from './supabase'

export const MAX_PHOTO_SIZE_BYTES = 5 * 1024 * 1024 // 5 MB
export const ALLOWED_IMAGE_TYPES = ['image/jpeg', 'image/png', 'image/webp']

export interface UploadPhotoResult {
  urls: string[]
  errors: string[]
}

/**
 * Validates a single image file for size and MIME type.
 */
export function validateImageFile(file: File): { valid: boolean; error?: string } {
  if (!ALLOWED_IMAGE_TYPES.includes(file.type)) {
    return {
      valid: false,
      error: `Invalid file type "${file.type}". Allowed formats: JPEG, PNG, WebP.`,
    }
  }

  if (file.size > MAX_PHOTO_SIZE_BYTES) {
    const sizeMb = (file.size / (1024 * 1024)).toFixed(1)
    return {
      valid: false,
      error: `File "${file.name}" is ${sizeMb} MB. Maximum allowed size is 5 MB.`,
    }
  }

  return { valid: true }
}

/**
 * Uploads multiple listing photos to the public 'listing-photos' Supabase Storage bucket.
 * Files are isolated in the user's directory: listing-photos/{userId}/{timestamp}_{index}.ext
 */
export async function uploadListingPhotos(
  userId: string,
  files: File[]
): Promise<UploadPhotoResult> {
  const urls: string[] = []
  const errors: string[] = []

  for (let i = 0; i < files.length; i++) {
    const file = files[i]
    const validation = validateImageFile(file)
    if (!validation.valid) {
      errors.push(validation.error || `Invalid image: ${file.name}`)
      continue
    }

    try {
      const fileExt = file.name.split('.').pop()?.toLowerCase() || 'jpg'
      const cleanExt = ['jpg', 'jpeg', 'png', 'webp'].includes(fileExt) ? fileExt : 'jpg'
      const timestamp = Date.now()
      const storagePath = `${userId}/${timestamp}_photo_${i + 1}.${cleanExt}`

      const { error: uploadError } = await supabase.storage
        .from('listing-photos')
        .upload(storagePath, file, {
          cacheControl: '31536000', // 1 year cache for static assets
          upsert: false,
          contentType: file.type,
        })

      if (uploadError) {
        errors.push(`Failed to upload ${file.name}: ${uploadError.message}`)
        continue
      }

      const { data: publicUrlData } = supabase.storage
        .from('listing-photos')
        .getPublicUrl(storagePath)

      if (publicUrlData?.publicUrl) {
        urls.push(publicUrlData.publicUrl)
      } else {
        errors.push(`Could not generate public URL for ${file.name}`)
      }
    } catch (err) {
      errors.push(`Unexpected error uploading ${file.name}: ${(err as Error).message}`)
    }
  }

  return { urls, errors }
}
