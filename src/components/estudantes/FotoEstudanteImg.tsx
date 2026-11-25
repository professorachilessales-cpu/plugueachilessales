'use client';

import React, { useState, useEffect, useMemo } from 'react';
import { UserX } from 'lucide-react';

interface FotoEstudanteImgProps {
  src?: string | null;
  alt: string;
  className?: string;
  lazy?: boolean;
  emptyLabel?: string;
}

/**
 * Extrai o ID de arquivo do Google Drive a partir de diferentes formatos de URL.
 */
export function extractGoogleDriveFileId(url: string): string | null {
  if (!url) return null;
  const patterns = [
    /lh3\.googleusercontent\.com\/d\/([a-zA-Z0-9_-]+)/i,
    /drive\.google\.com\/file\/d\/([a-zA-Z0-9_-]+)/i,
    /drive\.google\.com\/open\?[^#]*id=([a-zA-Z0-9_-]+)/i,
    /drive\.google\.com\/uc\?[^#]*id=([a-zA-Z0-9_-]+)/i,
    /drive\.google\.com\/thumbnail\?[^#]*id=([a-zA-Z0-9_-]+)/i,
  ];
  for (const regex of patterns) {
    const match = url.match(regex);
    if (match && match[1]) return match[1];
  }
  return null;
}

/**
 * Gera lista ordenada de URLs candidatas para exibir a foto com fallback automático.
 */
export function buildImageCandidates(rawUrl?: string | null): string[] {
  const url = (rawUrl || '').trim();
  if (!url) return [];

  // Ignora URLs simuladas de desenvolvimento que nunca existem na rede
  if (url.includes('mock_drive_')) return [];

  // Data URLs ou blobs locais não precisam de fallback de rede
  if (url.startsWith('data:') || url.startsWith('blob:')) {
    return [url];
  }

  const driveId = extractGoogleDriveFileId(url);
  if (!driveId) {
    return [url];
  }

  const candidates = [
    // Se já for lh3 ou thumbnail, tenta ela primeiro; se for /file/d/.../view, normaliza para lh3
    url.includes('drive.google.com/file/d/') || url.includes('drive.google.com/open?')
      ? `https://lh3.googleusercontent.com/d/${driveId}`
      : url,
    `https://drive.google.com/thumbnail?id=${driveId}&sz=w600`,
    `https://drive.google.com/uc?export=view&id=${driveId}`,
  ];

  return Array.from(new Set(candidates));
}

export function FotoEstudanteImg({
  src,
  alt,
  className = 'h-full w-full object-cover',
  lazy = true,
  emptyLabel = 'Foto pendente',
}: FotoEstudanteImgProps) {
  const candidates = useMemo(() => buildImageCandidates(src), [src]);
  const [attemptIndex, setAttemptIndex] = useState(0);

  useEffect(() => {
    setAttemptIndex(0);
  }, [src]);

  const currentSrc = candidates[attemptIndex];

  if (!currentSrc) {
    return (
      <div className="flex h-full w-full flex-col items-center justify-center bg-slate-100 text-slate-400 dark:bg-slate-800/80">
        <UserX className="h-10 w-10 stroke-[1.5]" />
        <span className="mt-1.5 text-xs font-medium text-slate-500 dark:text-slate-400">
          {src && src.trim() !== '' && !src.includes('mock_drive_') ? 'Foto indisponível' : emptyLabel}
        </span>
      </div>
    );
  }

  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img
      src={currentSrc}
      alt={alt}
      loading={lazy ? 'lazy' : undefined}
      decoding="async"
      referrerPolicy="no-referrer"
      className={className}
      onError={() => {
        setAttemptIndex((prev) => prev + 1);
      }}
    />
  );
}
