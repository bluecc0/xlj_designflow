import React, { useEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { Loader2, Sparkles, X } from 'lucide-react'
import type { CanvasImage } from '../types'
import { isolateDialogInput } from '../utils/dialogIsolation'
import {
  INSPIRATION_CATEGORIES,
  publishCanvasImagesToInspiration,
} from '../services/inspirationService'

interface PublishInspirationModalProps {
  images: CanvasImage[]
  onClose: () => void
  onPublished?: (count: number) => void
}

export function PublishInspirationModal({
  images,
  onClose,
  onPublished,
}: PublishInspirationModalProps) {
  const [items, setItems] = useState<CanvasImage[]>(() => images)
  const [category, setCategory] = useState<string>('share_card')
  const [tagsText, setTagsText] = useState<string>('')
  const [submitting, setSubmitting] = useState(false)
  const [progress, setProgress] = useState<{ current: number; total: number } | null>(null)
  const [errorMsg, setErrorMsg] = useState<string | null>(null)

  const dialogRef = useRef<HTMLDivElement>(null)
  const onCloseRef = useRef(onClose)
  const submittingRef = useRef(submitting)
  onCloseRef.current = onClose
  submittingRef.current = submitting

  useEffect(() => {
    if (!dialogRef.current) return
    return isolateDialogInput(dialogRef.current, () => {
      if (!submittingRef.current) onCloseRef.current()
    })
  }, [])

  const isBatch = items.length > 1

  const handleRemoveItem = (id: string) => {
    if (submitting || items.length <= 1) return
    setItems((prev) => prev.filter((im) => im.id !== id))
  }

  const handleSubmit = async () => {
    if (submitting || items.length === 0) return
    setSubmitting(true)
    setErrorMsg(null)
    setProgress({ current: 1, total: items.length })

    const tags = tagsText
      .split(/[,，、\s]+/)
      .map((t) => t.trim().replace(/^#/, ''))
      .filter(Boolean)

    try {
      const result = await publishCanvasImagesToInspiration(
        items,
        { category, tags },
        (current, total) => setProgress({ current, total }),
      )

      if (result.published > 0) {
        onPublished?.(result.published)
        try {
          window.parent.postMessage(
            { type: 'designflow:inspiration-published', count: result.published },
            '*',
          )
        } catch {}
      }

      if (result.failed.length === 0) {
        if (result.published > 0 && result.alreadyPublished > 0) {
          window.dfToast?.(
            `已发布 ${result.published} 张到灵感，${result.alreadyPublished} 张此前已发布`,
            { tone: 'ok' },
          )
        } else if (result.published > 0) {
          window.dfToast?.(
            result.published === 1
              ? '已发布到灵感'
              : `已批量发布 ${result.published} 张图片到灵感`,
            { tone: 'ok' },
          )
        } else if (result.alreadyPublished > 0) {
          window.dfToast?.(
            result.alreadyPublished === 1
              ? '这张图片此前已发布到灵感'
              : `选中的 ${result.alreadyPublished} 张图片此前均已发布到灵感`,
            { tone: 'info' },
          )
        }
        onClose()
        return
      }

      const okCount = result.published + result.alreadyPublished
      const firstErr = result.failed[0]?.error || '未知错误'
      if (okCount > 0) {
        window.dfToast?.(
          `成功 ${okCount} 张，${result.failed.length} 张发布失败：${firstErr}`,
          { tone: 'warn' },
        )
        onClose()
      } else {
        setErrorMsg(`发布失败：${firstErr}`)
        setSubmitting(false)
        setProgress(null)
      }
    } catch (err: any) {
      setErrorMsg(`发布失败：${err?.message || '未知错误'}`)
      setSubmitting(false)
      setProgress(null)
    }
  }

  return createPortal(
    <div
      style={overlayStyle}
      onMouseDown={(e) => {
        if (e.target === e.currentTarget && !submitting) onClose()
      }}
    >
      <div
        ref={dialogRef}
        tabIndex={-1}
        role="dialog"
        aria-modal="true"
        aria-label={isBatch ? `批量发布到灵感 (${items.length} 张)` : '发布到灵感'}
        style={dialogStyle}
      >
        {/* 头部 */}
        <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
          <div style={iconBadgeStyle}>
            <Sparkles size={15} strokeWidth={2} />
          </div>
          <div style={{ flex: 1, minWidth: 0 }}>
            <div style={{ fontSize: 14, fontWeight: 700, color: '#0f172a' }}>
              {isBatch ? `批量发布到灵感（${items.length} 张）` : '发布到灵感'}
            </div>
            <div style={{ fontSize: 11, color: '#64748b', marginTop: 2 }}>
              选择分类，标签可选，方便后续在灵感广场检索。
            </div>
          </div>
          <button
            type="button"
            disabled={submitting}
            onClick={onClose}
            aria-label="关闭"
            style={closeBtnStyle}
          >
            <X size={15} />
          </button>
        </div>

        {/* 选中图片预览 */}
        <div style={previewStripStyle}>
          {items.map((im) => (
            <div key={im.id} style={thumbWrapStyle} title={im.name || '画布图片'}>
              <img src={im.url} alt={im.name || '画布图片'} style={thumbImgStyle} />
              {items.length > 1 && !submitting && (
                <button
                  type="button"
                  onClick={() => handleRemoveItem(im.id)}
                  title="移出本次发布"
                  aria-label="移出本次发布"
                  style={thumbRemoveStyle}
                >
                  <X size={10} strokeWidth={2.5} />
                </button>
              )}
            </div>
          ))}
        </div>

        {/* 分类选择 */}
        <div>
          <div style={{ fontSize: 11, color: '#64748b', marginBottom: 7 }}>分类</div>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
            {INSPIRATION_CATEGORIES.map((cat) => {
              const active = category === cat.id
              return (
                <button
                  key={cat.id}
                  type="button"
                  disabled={submitting}
                  onClick={() => setCategory(cat.id)}
                  style={{
                    height: 28,
                    padding: '0 10px',
                    borderRadius: 999,
                    border: `1px solid ${active ? '#0f172a' : '#e2e8f0'}`,
                    backgroundColor: active ? '#0f172a' : '#f8fafc',
                    color: active ? '#ffffff' : '#334155',
                    fontSize: 11,
                    fontWeight: active ? 600 : 400,
                    fontFamily: 'inherit',
                    cursor: submitting ? 'default' : 'pointer',
                    transition: 'all 120ms ease',
                  }}
                >
                  {cat.label}
                </button>
              )
            })}
          </div>
        </div>

        {/* 标签输入 */}
        <label style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
          <span style={{ fontSize: 11, color: '#64748b' }}>标签（可选，逗号或空格分隔）</span>
          <input
            value={tagsText}
            disabled={submitting}
            placeholder="例如：鞋类, 小红书, 夏季活动"
            onChange={(e) => setTagsText(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter' && !e.nativeEvent.isComposing) {
                e.preventDefault()
                void handleSubmit()
              }
            }}
            style={inputStyle}
          />
        </label>

        {errorMsg && (
          <div style={errorBoxStyle}>{errorMsg}</div>
        )}

        {/* 底部操作 */}
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'flex-end', gap: 8, marginTop: 2 }}>
          {submitting && progress && items.length > 1 && (
            <span style={{ fontSize: 11, color: '#64748b', marginRight: 'auto' }}>
              正在发布 {progress.current} / {progress.total}…
            </span>
          )}
          <button
            type="button"
            disabled={submitting}
            onClick={onClose}
            style={cancelBtnStyle}
          >
            取消
          </button>
          <button
            type="button"
            disabled={submitting || items.length === 0}
            onClick={() => void handleSubmit()}
            style={{
              ...confirmBtnStyle,
              opacity: submitting || items.length === 0 ? 0.7 : 1,
              cursor: submitting || items.length === 0 ? 'default' : 'pointer',
            }}
          >
            {submitting && <Loader2 size={13} className="animate-spin" style={{ marginRight: 4 }} />}
            {submitting
              ? (items.length > 1 && progress ? `发布中 (${progress.current}/${progress.total})` : '发布中…')
              : (isBatch ? `确认发布 (${items.length} 张)` : '确认发布')}
          </button>
        </div>
      </div>
    </div>,
    document.body,
  )
}

const overlayStyle: React.CSSProperties = {
  position: 'fixed',
  inset: 0,
  zIndex: 10050,
  backgroundColor: 'rgba(15, 23, 42, 0.32)',
  backdropFilter: 'blur(3px)',
  display: 'grid',
  placeItems: 'center',
  padding: 16,
}

const dialogStyle: React.CSSProperties = {
  width: 416,
  maxWidth: 'calc(100vw - 32px)',
  borderRadius: 14,
  backgroundColor: '#ffffff',
  border: '1px solid #e2e8f0',
  boxShadow: '0 22px 60px rgba(15, 23, 42, 0.22)',
  padding: 16,
  display: 'flex',
  flexDirection: 'column',
  gap: 12,
  outline: 'none',
}

const iconBadgeStyle: React.CSSProperties = {
  width: 30,
  height: 30,
  borderRadius: 9,
  backgroundColor: '#eef2ff',
  color: '#4338ca',
  display: 'grid',
  placeItems: 'center',
  flexShrink: 0,
}

const closeBtnStyle: React.CSSProperties = {
  width: 28,
  height: 28,
  borderRadius: 7,
  border: 'none',
  backgroundColor: 'transparent',
  color: '#64748b',
  display: 'grid',
  placeItems: 'center',
  cursor: 'pointer',
}

const previewStripStyle: React.CSSProperties = {
  display: 'flex',
  gap: 8,
  overflowX: 'auto',
  padding: '6px 2px',
  borderRadius: 10,
  backgroundColor: '#f8fafc',
  border: '1px solid #f1f5f9',
  paddingLeft: 8,
  paddingRight: 8,
}

const thumbWrapStyle: React.CSSProperties = {
  position: 'relative',
  width: 58,
  height: 58,
  borderRadius: 8,
  overflow: 'hidden',
  flexShrink: 0,
  border: '1px solid #e2e8f0',
  backgroundColor: '#ffffff',
}

const thumbImgStyle: React.CSSProperties = {
  width: '100%',
  height: '100%',
  objectFit: 'cover',
  display: 'block',
}

const thumbRemoveStyle: React.CSSProperties = {
  position: 'absolute',
  top: 3,
  right: 3,
  width: 16,
  height: 16,
  borderRadius: 999,
  border: 'none',
  backgroundColor: 'rgba(15, 23, 42, 0.68)',
  color: '#ffffff',
  display: 'grid',
  placeItems: 'center',
  cursor: 'pointer',
  padding: 0,
}

const inputStyle: React.CSSProperties = {
  height: 34,
  borderRadius: 9,
  border: '1px solid #e2e8f0',
  backgroundColor: '#f8fafc',
  color: '#0f172a',
  outline: 'none',
  padding: '0 10px',
  fontSize: 12,
  fontFamily: 'inherit',
}

const errorBoxStyle: React.CSSProperties = {
  fontSize: 12,
  color: '#dc2626',
  backgroundColor: '#fef2f2',
  border: '1px solid #fecaca',
  borderRadius: 8,
  padding: '7px 10px',
}

const cancelBtnStyle: React.CSSProperties = {
  height: 32,
  padding: '0 13px',
  borderRadius: 8,
  border: '1px solid #e2e8f0',
  backgroundColor: '#ffffff',
  color: '#475569',
  fontSize: 12,
  fontFamily: 'inherit',
  cursor: 'pointer',
}

const confirmBtnStyle: React.CSSProperties = {
  height: 32,
  padding: '0 15px',
  borderRadius: 8,
  border: '1px solid #0f172a',
  backgroundColor: '#0f172a',
  color: '#ffffff',
  fontSize: 12,
  fontWeight: 600,
  fontFamily: 'inherit',
  display: 'inline-flex',
  alignItems: 'center',
  justifyContent: 'center',
}
