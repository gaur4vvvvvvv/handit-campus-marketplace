import React, { useState, useRef } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { Button } from '../../components/ui/Button'
import { Badge } from '../../components/ui/Badge'
import { useAuth } from '../../hooks/useAuth'
import { supabase, isSupabaseConfigured } from '../../lib/supabase'

export const VerifyPage: React.FC = () => {
  const navigate = useNavigate()
  const { user, profile, refreshProfile } = useAuth()
  const fileInputRef = useRef<HTMLInputElement>(null)

  const [selectedFile, setSelectedFile] = useState<File | null>(null)
  const [uploading, setUploading] = useState(false)
  const [errorMsg, setErrorMsg] = useState<string | null>(null)
  const [success, setSuccess] = useState(false)

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files[0]) {
      const file = e.target.files[0]
      // Max 10MB
      if (file.size > 10 * 1024 * 1024) {
        setErrorMsg('File size must be under 10MB.')
        return
      }
      setSelectedFile(file)
      setErrorMsg(null)
    }
  }

  const handleUploadAndComplete = async () => {
    if (!selectedFile) {
      setErrorMsg('Please select a student ID photo or document first.')
      return
    }

    if (!user) {
      setErrorMsg('Please sign in with your Google university account first.')
      return
    }

    if (!isSupabaseConfigured) {
      // Offline/Local preview fallback
      setSuccess(true)
      setTimeout(() => navigate('/profile'), 1500)
      return
    }

    setUploading(true)
    setErrorMsg(null)

    try {
      const fileExt = selectedFile.name.split('.').pop() || 'png'
      const cleanFileName = `${Date.now()}_id.${fileExt}`
      const storagePath = `${user.id}/${cleanFileName}`

      // Upload to private student-ids bucket
      const { error: uploadError } = await supabase.storage
        .from('student-ids')
        .upload(storagePath, selectedFile, {
          cacheControl: '3600',
          upsert: true,
        })

      if (uploadError) {
        throw new Error(`Upload error: ${uploadError.message}`)
      }

      // Update student profile record
      const { error: profileError } = await supabase
        .from('profiles')
        .update({
          student_id_storage_path: storagePath,
          student_id_submitted_at: new Date().toISOString(),
          student_verification_status: 'pending' as const,
        })
        .eq('id', user.id)

      if (profileError) {
        console.warn('Profile update notice:', profileError.message)
      }

      await refreshProfile()
      setSuccess(true)
      setTimeout(() => {
        navigate('/profile')
      }, 1500)
    } catch (err) {
      setErrorMsg((err as Error).message || 'Failed to upload student ID.')
    } finally {
      setUploading(false)
    }
  }

  return (
    <div className="w-full max-w-4xl bg-white rounded-3xl border border-brand-border shadow-card overflow-hidden">
      {/* Header Bar */}
      <div className="px-8 pt-8 pb-6 border-b border-[#F0EDED] flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-center gap-2">
          <Link to="/" className="flex items-center gap-2">
            <div className="w-8 h-8 rounded-lg bg-brand-teal text-white flex items-center justify-center font-heading font-extrabold text-sm">
              H
            </div>
            <span className="font-heading font-bold text-2xl tracking-tight text-brand-teal">Handit</span>
          </Link>
          <span className="text-brand-coral text-sm font-bold">✦</span>
        </div>

        <div className="flex items-center gap-3 bg-[#F9F7F5] px-4 py-2 rounded-full border border-brand-border">
          <div className="w-2 h-2 rounded-full bg-brand-teal"></div>
          <span className="font-heading text-xs font-semibold text-brand-dark">
            Step 2 of 2 · Student ID Verification
          </span>
        </div>
      </div>

      <div className="p-8 sm:p-10 flex flex-col gap-6">
        <div>
          <Badge variant="teal" size="sm" className="mb-2">
            Campus ID Verification
          </Badge>
          <h2 className="font-heading text-2xl font-bold text-brand-dark">
            Verify your student account
          </h2>
          <p className="font-sans text-xs sm:text-sm text-brand-muted mt-1 max-w-xl">
            To keep borrowing safe between students, Handit verifies college enrollment. Upload a photo of your college student ID card.
          </p>
        </div>

        {/* Not Logged In Warning */}
        {!user && (
          <div className="p-4 rounded-xl bg-amber-50 border border-amber-200 text-xs text-amber-800 flex items-center justify-between gap-3">
            <span>You are not signed in. Sign in first with your university Google account to save verification.</span>
            <Link to="/login">
              <Button variant="outline" size="sm" className="font-bold text-xs whitespace-nowrap">
                Sign In First
              </Button>
            </Link>
          </div>
        )}

        {/* Error Alert */}
        {errorMsg && (
          <div className="p-3.5 rounded-xl bg-red-50 border border-red-200 text-red-700 text-xs flex items-center gap-2">
            <span className="material-symbols-outlined text-base">error</span>
            <span>{errorMsg}</span>
          </div>
        )}

        {/* Success Alert */}
        {success && (
          <div className="p-4 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs flex items-center gap-2">
            <span className="material-symbols-outlined text-base text-emerald-600">task_alt</span>
            <span>Student ID successfully uploaded to private vault! Redirecting to profile...</span>
          </div>
        )}

        {/* Upload Dropzone UI */}
        <input
          ref={fileInputRef}
          type="file"
          accept="image/jpeg,image/png,image/webp,application/pdf"
          onChange={handleFileChange}
          className="hidden"
        />

        <div
          onClick={() => fileInputRef.current?.click()}
          className="border-2 border-dashed border-[#D5D0CB] hover:border-brand-teal bg-[#FAF8F5] rounded-2xl p-8 text-center transition-colors cursor-pointer"
        >
          <div className="w-12 h-12 rounded-full bg-brand-teal-soft text-brand-teal mx-auto flex items-center justify-center mb-3">
            <span className="material-symbols-outlined text-2xl">
              {selectedFile ? 'file_present' : 'cloud_upload'}
            </span>
          </div>
          <h4 className="font-heading font-bold text-sm text-brand-dark">
            {selectedFile ? selectedFile.name : 'Upload Student ID Card Photo'}
          </h4>
          <p className="font-sans text-xs text-brand-muted mt-1 max-w-sm mx-auto">
            {selectedFile
              ? `${(selectedFile.size / (1024 * 1024)).toFixed(2)} MB &bull; Click to change file`
              : 'PNG, JPG or PDF (max 10MB). Stored securely in a private Supabase Storage bucket. Never shared publicly.'}
          </p>
        </div>

        {/* Security Notice */}
        <div className="p-4 rounded-xl bg-brand-teal-soft border-l-4 border-brand-teal flex items-start gap-3 text-xs text-brand-teal leading-relaxed">
          <span className="material-symbols-outlined text-base shrink-0 mt-0.5">lock</span>
          <div>
            <p className="font-heading font-bold mb-0.5">Private Student ID Storage</p>
            <p className="text-brand-muted text-[11.5px]">
              No government IDs (Aadhaar/Passport/DL) are collected. Your student ID is encrypted in the private <code>student-ids</code> bucket and only visible to administrators for trust verification.
            </p>
          </div>
        </div>

        {/* Current status indicator if already submitted */}
        {profile?.student_id_storage_path && (
          <div className="p-3 bg-brand-cream rounded-xl border border-brand-border text-xs text-brand-muted flex items-center justify-between">
            <span className="flex items-center gap-1.5 font-semibold text-brand-dark">
              <span className="material-symbols-outlined text-emerald-600 text-sm">verified_user</span>
              Student ID file on record
            </span>
            <span className="font-mono text-[11px] text-brand-muted">Status: {profile.student_verification_status}</span>
          </div>
        )}

        <div className="flex flex-col sm:flex-row items-center justify-between gap-4 pt-4 border-t border-brand-border">
          <Link to="/register" className="font-heading text-xs text-brand-muted hover:text-brand-dark">
            ← Back to Step 1
          </Link>
          <Button
            variant="teal"
            size="md"
            onClick={handleUploadAndComplete}
            isLoading={uploading}
            disabled={uploading || success}
          >
            {uploading ? 'Encrypting & Uploading...' : 'Complete Onboarding →'}
          </Button>
        </div>
      </div>
    </div>
  )
}
