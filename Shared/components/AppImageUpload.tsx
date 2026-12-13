import React, { useState, useRef, useEffect, useCallback } from 'react';
import {
  DeleteOutlined,
  LinkOutlined,
  UploadOutlined,
  CloseOutlined,
  CheckCircleFilled,
  CheckOutlined,
  PlusCircleOutlined,
  PictureOutlined,
} from '@ant-design/icons';

export interface AppImageUploadProps {
  type?: 'single' | 'multiple';
  value?: string;
  values?: string[];
  onChange?: (url: string) => void;
  onChangeMultiple?: (urls: string[]) => void;
  onUpload?: (file: File) => Promise<string | void> | void;
  loading?: boolean;
  disabled?: boolean;
  placeholder?: string;
  fallbackInitial?: string;
  className?: string;
  label?: string;
  accept?: string;
  maxSizeMB?: number;
}

interface FileMeta {
  name: string;
  sizeText: string;
  ext: string;
}

const isValidImageUrl = (text: string) =>
  text.startsWith('http://') ||
  text.startsWith('https://') ||
  text.startsWith('data:image/') ||
  text.startsWith('blob:');

const formatBytes = (bytes: number): string => {
  if (!bytes || bytes <= 0) return '';
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${Math.round(bytes / 1024)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
};

const getMetaFromUrl = (url: string, metaMap: Record<string, FileMeta>): FileMeta => {
  if (metaMap[url]) return metaMap[url];
  try {
    const clean = url.split('?')[0].split('#')[0];
    const parts = clean.split('/');
    const last = decodeURIComponent(parts[parts.length - 1] || 'image.png');
    const extMatch = last.match(/\.([a-zA-Z0-9]+)$/);
    const ext = extMatch ? extMatch[1].toUpperCase() : 'IMG';
    return {
      name: last.length > 32 ? `${last.slice(0, 28)}...` : last,
      sizeText: 'Image URL',
      ext,
    };
  } catch {
    return { name: 'uploaded-image.png', sizeText: 'Image URL', ext: 'IMG' };
  }
};

const SingleImagePlusIcon: React.FC<{ className?: string }> = ({ className = 'w-5 h-5' }) => (
  <svg
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth={1.8}
    strokeLinecap="round"
    strokeLinejoin="round"
    className={className}
  >
    <path d="M21 12v7a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h7" />
    <line x1="16" y1="5" x2="22" y2="5" />
    <line x1="19" y1="2" x2="19" y2="8" />
    <circle cx="9" cy="9" r="2" />
    <path d="m21 15-3.086-3.086a2 2 0 0 0-2.828 0L6 21" />
  </svg>
);

const MultiImagePlusIcon: React.FC<{ className?: string }> = ({ className = 'w-5 h-5' }) => (
  <svg
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth={1.8}
    strokeLinecap="round"
    strokeLinejoin="round"
    className={className}
  >
    <rect x="6" y="6" width="14" height="14" rx="2" />
    <path d="M4 16c-1.1 0-2-.9-2-2V4c0-1.1.9-2 2-2h10c1.1 0 2 .9 2 2" />
    <circle cx="11" cy="11" r="1.5" />
    <path d="m20 16-3.5-3.5a1.5 1.5 0 0 0-2.1 0L9 18" />
  </svg>
);

export const AppImageUpload: React.FC<AppImageUploadProps> = ({
  type = 'single',
  value = '',
  values = [],
  onChange,
  onChangeMultiple,
  onUpload,
  loading: externalLoading = false,
  disabled = false,
  fallbackInitial,
  className = '',
  label,
  accept = 'image/*',
  maxSizeMB = 10,
}) => {
  const [internalLoading, setInternalLoading] = useState(false);
  const [isDragOver, setIsDragOver] = useState(false);
  const [showUrlInput, setShowUrlInput] = useState(false);
  const [urlInput, setUrlInput] = useState('');
  const [metaMap, setMetaMap] = useState<Record<string, FileMeta>>({});
  const fileInputRef = useRef<HTMLInputElement>(null);
  const containerRef = useRef<HTMLDivElement>(null);
  const urlFieldRef = useRef<HTMLInputElement>(null);

  const isLoading = externalLoading || internalLoading;

  const applyImageUrl = useCallback(
    (url: string) => {
      const trimmed = url.trim();
      if (!trimmed || !isValidImageUrl(trimmed)) return;
      if (type === 'multiple') {
        if (!values.includes(trimmed)) {
          onChangeMultiple?.([...values, trimmed]);
        }
      } else {
        onChange?.(trimmed);
      }
      setUrlInput('');
      setShowUrlInput(false);
    },
    [type, values, onChange, onChangeMultiple]
  );

  // Process selected/dropped/pasted file(s)
  const processFiles = useCallback(
    async (fileList: FileList | File[]) => {
      if (disabled || isLoading) return;
      const files = Array.from(fileList).filter((f) => f.type.startsWith('image/'));
      if (files.length === 0) return;

      for (const file of files) {
        if (maxSizeMB && file.size > maxSizeMB * 1024 * 1024) {
          alert(`File "${file.name}" exceeds maximum size limit of ${maxSizeMB}MB`);
          return;
        }
      }

      setInternalLoading(true);
      try {
        if (type === 'multiple') {
          const uploadedUrls: string[] = [];
          const newMetas: Record<string, FileMeta> = {};
          for (const file of files) {
            let finalUrl = '';
            if (onUpload) {
              const resultUrl = await onUpload(file);
              if (typeof resultUrl === 'string' && resultUrl.trim()) {
                finalUrl = resultUrl.trim();
              }
            } else {
              finalUrl = URL.createObjectURL(file);
            }
            if (finalUrl) {
              uploadedUrls.push(finalUrl);
              const ext = (file.name.split('.').pop() || 'IMG').toUpperCase();
              newMetas[finalUrl] = {
                name: file.name,
                sizeText: formatBytes(file.size),
                ext,
              };
            }
          }
          if (uploadedUrls.length > 0) {
            setMetaMap((prev) => ({ ...prev, ...newMetas }));
            onChangeMultiple?.([...values, ...uploadedUrls]);
          }
        } else {
          const file = files[0];
          let finalUrl = '';
          if (onUpload) {
            const resultUrl = await onUpload(file);
            if (typeof resultUrl === 'string' && resultUrl.trim()) {
              finalUrl = resultUrl.trim();
            }
          } else {
            finalUrl = URL.createObjectURL(file);
          }
          if (finalUrl) {
            const ext = (file.name.split('.').pop() || 'IMG').toUpperCase();
            setMetaMap((prev) => ({
              ...prev,
              [finalUrl]: {
                name: file.name,
                sizeText: formatBytes(file.size),
                ext,
              },
            }));
            onChange?.(finalUrl);
          }
        }
      } catch (err) {
        console.error('Image processing error:', err);
      } finally {
        setInternalLoading(false);
      }
    },
    [disabled, isLoading, maxSizeMB, onUpload, onChange, onChangeMultiple, type, values]
  );

  const processFile = useCallback(
    async (file: File) => {
      await processFiles([file]);
    },
    [processFiles]
  );

  // Paste Handler (Ctrl+V) for clipboard images & URLs
  const handlePaste = useCallback(
    (e: React.ClipboardEvent | ClipboardEvent) => {
      if (disabled || isLoading) return;

      const clipboardData =
        (e as React.ClipboardEvent).clipboardData || (e as ClipboardEvent).clipboardData;
      if (!clipboardData) return;

      const items = clipboardData.items;
      if (items && items.length > 0) {
        for (let i = 0; i < items.length; i++) {
          const item = items[i];
          if (item.type.indexOf('image') !== -1) {
            const file = item.getAsFile();
            if (file) {
              e.preventDefault();
              processFile(file);
              return;
            }
          }
        }
      }

      if (clipboardData.files && clipboardData.files.length > 0) {
        const file = clipboardData.files[0];
        if (file && file.type.startsWith('image/')) {
          e.preventDefault();
          processFile(file);
          return;
        }
      }

      const text = clipboardData.getData('text').trim();
      if (text && isValidImageUrl(text)) {
        e.preventDefault();
        applyImageUrl(text);
      }
    },
    [disabled, isLoading, applyImageUrl, processFile]
  );

  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;

    const onNativePaste = (e: ClipboardEvent) => {
      if (document.activeElement && el.contains(document.activeElement)) {
        handlePaste(e);
      }
    };

    window.addEventListener('paste', onNativePaste);
    return () => {
      window.removeEventListener('paste', onNativePaste);
    };
  }, [handlePaste]);

  useEffect(() => {
    if (showUrlInput) {
      urlFieldRef.current?.focus();
    }
  }, [showUrlInput]);

  const handleDragOver = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    if (!disabled && !isLoading) {
      setIsDragOver(true);
    }
  };

  const handleDragLeave = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDragOver(false);
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDragOver(false);
    if (disabled || isLoading) return;

    if (e.dataTransfer.files && e.dataTransfer.files.length > 0) {
      processFiles(e.dataTransfer.files);
    } else {
      const droppedText = e.dataTransfer.getData('text').trim();
      if (isValidImageUrl(droppedText)) {
        applyImageUrl(droppedText);
      }
    }
  };

  const hasImage = Boolean(value && value.trim());
  const singleMeta = hasImage ? getMetaFromUrl(value, metaMap) : null;

  const renderInlineUrlBar = () =>
    showUrlInput && (
      <div className="mt-3 w-full max-w-sm mx-auto flex items-center gap-1.5">
        <input
          ref={urlFieldRef}
          type="text"
          disabled={disabled}
          value={urlInput}
          onChange={(e) => setUrlInput(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter') {
              e.preventDefault();
              applyImageUrl(urlInput);
            } else if (e.key === 'Escape') {
              setShowUrlInput(false);
            }
          }}
          placeholder="https://example.com/image.png"
          className="flex-1 h-8 px-3 text-xs bg-slate-50 border border-slate-200 rounded-full text-slate-800 placeholder:text-slate-400 focus:outline-none focus:bg-white focus:border-[#0096C7] focus:ring-2 focus:ring-[#0096C7]/15 transition-all"
        />
        <button
          type="button"
          disabled={!isValidImageUrl(urlInput.trim())}
          onClick={() => applyImageUrl(urlInput)}
          className="h-8 px-3.5 rounded-full bg-[#0096C7] hover:bg-[#0083ae] disabled:opacity-40 text-white text-xs font-semibold cursor-pointer transition-colors shrink-0"
        >
          Add
        </button>
        <button
          type="button"
          onClick={() => {
            setShowUrlInput(false);
            setUrlInput('');
          }}
          className="w-8 h-8 rounded-full bg-slate-100 hover:bg-slate-200 text-slate-500 inline-flex items-center justify-center cursor-pointer transition-colors shrink-0"
          title="Close"
        >
          <CloseOutlined className="text-[10px]" />
        </button>
      </div>
    );

  const renderEmptyDropzone = () => (
    <div
      className={`w-full rounded-2xl border border-dashed bg-white px-5 py-7 flex flex-col items-center justify-center text-center transition-all select-none ${
        isDragOver
          ? 'border-[#0096C7] bg-sky-50/40 ring-2 ring-[#0096C7]/20'
          : 'border-slate-200 hover:border-slate-300'
      }`}
    >
      <div className="w-12 h-12 rounded-full bg-sky-50 text-[#0096C7] flex items-center justify-center mb-3">
        {type === 'multiple' ? (
          <MultiImagePlusIcon className="w-5 h-5" />
        ) : (
          <SingleImagePlusIcon className="w-5 h-5" />
        )}
      </div>

      {isLoading ? (
        <div className="space-y-2 py-1">
          <p className="text-sm font-bold text-slate-900">Uploading photo...</p>
          <div className="w-36 h-1.5 bg-slate-100 rounded-full overflow-hidden mx-auto">
            <div className="h-full bg-[#0096C7] rounded-full animate-pulse w-3/4" />
          </div>
        </div>
      ) : (
        <>
          <h4 className="text-sm font-bold text-slate-900 leading-snug">
            {type === 'multiple' ? 'Upload photos' : 'Upload a photo'}
          </h4>
          <p className="text-xs text-slate-500 mt-1 max-w-xs">
            Drag &amp; drop, press Ctrl+V to paste, or choose below.
          </p>

          <div className="flex flex-wrap items-center justify-center gap-2.5 mt-4">
            <button
              type="button"
              disabled={disabled}
              onClick={() => fileInputRef.current?.click()}
              className="h-8 px-4 rounded-full bg-[#0096C7] hover:bg-[#0083ae] active:bg-[#007096] disabled:opacity-50 text-white text-xs font-semibold inline-flex items-center gap-1.5 shadow-xs transition-colors cursor-pointer"
            >
              <UploadOutlined className="text-xs" />
              <span>{type === 'multiple' ? 'Add files' : 'Add file'}</span>
            </button>

            <button
              type="button"
              disabled={disabled}
              onClick={() => setShowUrlInput((prev) => !prev)}
              className={`h-8 px-4 rounded-full text-xs font-semibold inline-flex items-center gap-1.5 transition-colors cursor-pointer ${
                showUrlInput
                  ? 'bg-slate-200 text-slate-900'
                  : 'bg-slate-100 hover:bg-slate-200 text-slate-700'
              }`}
            >
              <LinkOutlined className="text-xs" />
              <span>Add a URL</span>
            </button>
          </div>

          {renderInlineUrlBar()}
        </>
      )}
    </div>
  );

  return (
    <div
      ref={containerRef}
      tabIndex={0}
      onPaste={handlePaste}
      onDragOver={handleDragOver}
      onDragLeave={handleDragLeave}
      onDrop={handleDrop}
      className={`app-image-upload space-y-2 outline-none ${className}`}
    >
      {label && (
        <label className="block text-xs font-bold text-slate-700">
          {label}
        </label>
      )}

      {/* Hidden File Picker */}
      <input
        ref={fileInputRef}
        type="file"
        accept={accept}
        multiple={type === 'multiple'}
        disabled={disabled || isLoading}
        onChange={(e) => {
          if (e.target.files && e.target.files.length > 0) {
            processFiles(e.target.files);
          }
          e.target.value = '';
        }}
        className="hidden"
      />

      {type === 'multiple' ? (
        values.length > 0 ? (
          /* Multiple Files - After Upload */
          <div className="w-full rounded-2xl border border-slate-200 bg-white p-4 shadow-xs">
            <div className="flex items-center justify-between mb-3">
              <div className="flex items-center gap-2 text-xs font-bold text-slate-900">
                <PictureOutlined className="text-slate-600" />
                <span>Uploaded Files ({values.length})</span>
              </div>
              <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-emerald-50 text-emerald-700 text-[11px] font-semibold">
                <CheckOutlined className="text-[10px]" />
                <span>
                  {values.length} {values.length === 1 ? 'file' : 'files'}
                </span>
              </span>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-5 gap-2.5 max-h-[270px] overflow-y-auto pr-1">
              {values.map((imgUrl, idx) => {
                const meta = getMetaFromUrl(imgUrl, metaMap);
                return (
                  <div key={`${imgUrl}-${idx}`} className="group">
                    <div className="relative aspect-square rounded-xl bg-slate-100 border border-slate-100 overflow-hidden">
                      <img
                        src={imgUrl}
                        alt={meta.name}
                        className="w-full h-full object-cover"
                      />
                      <button
                        type="button"
                        disabled={disabled}
                        onClick={() => onChangeMultiple?.(values.filter((_, i) => i !== idx))}
                        className="absolute top-1.5 right-1.5 w-5 h-5 rounded-full bg-white hover:bg-rose-50 text-slate-600 hover:text-rose-500 shadow-sm flex items-center justify-center transition-colors cursor-pointer"
                        title="Remove image"
                      >
                        <CloseOutlined className="text-[9px]" />
                      </button>
                    </div>
                    <div className="mt-1.5 px-0.5">
                      <div className="text-xs font-bold text-slate-800 truncate">{meta.name}</div>
                      <div className="text-[11px] text-slate-400">
                        {meta.sizeText !== 'Image URL' ? meta.sizeText : meta.ext}
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>

            {isLoading && (
              <div className="mt-3 flex items-center gap-2 text-xs font-semibold text-[#0096C7]">
                <span>Uploading more files...</span>
                <div className="flex-1 h-1.5 bg-slate-100 rounded-full overflow-hidden">
                  <div className="h-full bg-[#0096C7] rounded-full animate-pulse w-2/3" />
                </div>
              </div>
            )}

            {renderInlineUrlBar()}

            <div className="border-t border-slate-100 mt-3 pt-2.5 flex items-center justify-between">
              <div className="flex items-center gap-3">
                <button
                  type="button"
                  disabled={disabled || isLoading}
                  onClick={() => fileInputRef.current?.click()}
                  className="text-[#0096C7] hover:text-[#0083ae] disabled:opacity-50 text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer transition-colors"
                >
                  <PlusCircleOutlined />
                  <span>Add more files</span>
                </button>
                <button
                  type="button"
                  disabled={disabled || isLoading}
                  onClick={() => setShowUrlInput((prev) => !prev)}
                  className="text-slate-500 hover:text-slate-700 disabled:opacity-50 text-xs font-semibold inline-flex items-center gap-1 cursor-pointer transition-colors"
                >
                  <LinkOutlined />
                  <span>Add a URL</span>
                </button>
              </div>

              <button
                type="button"
                disabled={disabled || isLoading}
                onClick={() => onChangeMultiple?.([])}
                className="text-rose-500 hover:text-rose-600 disabled:opacity-50 text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer transition-colors"
              >
                <DeleteOutlined />
                <span>Clear all</span>
              </button>
            </div>
          </div>
        ) : (
          renderEmptyDropzone()
        )
      ) : hasImage && !isLoading ? (
        /* Single File - After Upload */
        <div className="w-full rounded-2xl border border-slate-200 bg-white p-4 shadow-xs">
          <div className="flex items-center gap-4">
            <div className="relative w-24 h-24 rounded-xl bg-slate-100 border border-slate-100 overflow-hidden shrink-0">
              <img
                src={value}
                alt={singleMeta?.name || 'Uploaded preview'}
                className="w-full h-full object-cover"
                onError={(e) => {
                  const target = e.target as HTMLImageElement;
                  if (fallbackInitial) {
                    target.src = `data:image/svg+xml;utf8,<svg xmlns="http://www.w3.org/2000/svg" width="96" height="96" viewBox="0 0 96 96"><rect width="96" height="96" rx="16" fill="%230096C7"/><text x="48" y="60" font-size="44" font-family="sans-serif" font-weight="900" fill="white" text-anchor="middle">${fallbackInitial.toUpperCase()}</text></svg>`;
                  }
                }}
              />
              <button
                type="button"
                disabled={disabled}
                onClick={() => onChange?.('')}
                className="absolute top-1.5 right-1.5 w-5 h-5 rounded-full bg-white hover:bg-rose-50 text-slate-600 hover:text-rose-500 shadow-sm flex items-center justify-center transition-colors cursor-pointer"
                title="Remove image"
              >
                <CloseOutlined className="text-[9px]" />
              </button>
            </div>

            <div className="flex-1 min-w-0 space-y-2">
              <div>
                <div className="text-sm font-bold text-slate-900 truncate">
                  {singleMeta?.name}
                </div>
                <div className="text-xs text-slate-500">
                  {singleMeta?.sizeText} • {singleMeta?.ext}
                </div>
              </div>

              <div className="bg-emerald-50 text-emerald-700 text-xs font-medium px-3 py-1.5 rounded-lg inline-flex items-center gap-1.5 w-full">
                <CheckCircleFilled className="text-emerald-500 shrink-0" />
                <span>File uploaded successfully</span>
              </div>
            </div>
          </div>

          <div className="border-t border-slate-100 mt-3 pt-2.5 flex items-center justify-end">
            <button
              type="button"
              disabled={disabled}
              onClick={() => onChange?.('')}
              className="text-rose-500 hover:text-rose-600 disabled:opacity-50 text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer transition-colors"
            >
              <DeleteOutlined />
              <span>Remove</span>
            </button>
          </div>
        </div>
      ) : (
        renderEmptyDropzone()
      )}
    </div>
  );
};

export default AppImageUpload;
