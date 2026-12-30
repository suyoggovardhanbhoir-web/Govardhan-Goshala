import React, { useEffect, useState } from 'react';
import { ASSETS } from '../lib/defaults';
import { Product } from '../lib/types';
import { sanitizeSafeImageUrl } from '../lib/urlSafety';

interface Props {
  product: Product;
  alt: string;
  className?: string;
}

function resolveDefaultProductImage(product: Product): string {
  const id = (product.id || '').toLowerCase();
  const name = (product.nameEn || '').toLowerCase();
  if (id.includes('paneer') || product.category === 'PANEER' || name.includes('paneer')) {
    return ASSETS.freshPaneer;
  }
  if (id.includes('taak') || id.includes('buttermilk') || product.category === 'BUTTERMILK' || name.includes('taak') || name.includes('buttermilk')) {
    return ASSETS.masalaTaak;
  }
  if (id.includes('butter') || id.includes('loni') || product.category === 'BUTTER' || name.includes('butter') || name.includes('loni')) {
    return ASSETS.whiteButter;
  }
  if (id.includes('ghee') || product.category === 'GHEE') {
    return ASSETS.cowGhee;
  }
  if (id.includes('curd') || id.includes('dahi') || product.category === 'CURD') {
    return ASSETS.freshCurd;
  }
  if (id.includes('a2') || name.includes('a2')) {
    return ASSETS.a2Milk;
  }
  if (product.category === 'MILK') {
    return ASSETS.girMilk;
  }
  return '';
}

export const ProductVisual: React.FC<Props> = ({ product, alt, className = '' }) => {
  const safeCustomUrl = sanitizeSafeImageUrl(product.imageUrl);
  const fallbackAsset = resolveDefaultProductImage(product);
  const primarySrc = safeCustomUrl || fallbackAsset;
  const [imgSrc, setImgSrc] = useState(primarySrc);
  const [imgError, setImgError] = useState(false);

  useEffect(() => {
    setImgSrc(primarySrc);
    setImgError(false);
  }, [primarySrc]);

  if (imgSrc && !imgError) {
    return (
      <img
        src={imgSrc}
        alt={alt}
        referrerPolicy="no-referrer"
        loading="lazy"
        onError={() => {
          if (fallbackAsset && imgSrc !== fallbackAsset) {
            setImgSrc(fallbackAsset);
          } else {
            setImgError(true);
          }
        }}
        className={`w-full h-full object-cover transition-transform duration-300 ease-out group-hover:scale-[1.03] ${className}`}
      />
    );
  }

  // Editorial minimalist SVG fallback for custom categories without photography
  const palette: Record<string, { bg: string; stroke: string; accent: string; label: string }> = {
    BUTTERMILK: { bg: '#EFECE6', stroke: '#1D352B', accent: '#9E7828', label: 'Taak · 500 ml' },
    PANEER: { bg: '#F2F0EB', stroke: '#1D352B', accent: '#6B7C6E', label: 'A2 Paneer · 250 g' },
    BUTTER: { bg: '#F4EFE4', stroke: '#6E5520', accent: '#9E7828', label: 'Desi Loni · 250 g' },
    MILK: { bg: '#EFECE6', stroke: '#1D352B', accent: '#9E7828', label: 'Gir Milk' },
    GHEE: { bg: '#F3ECE0', stroke: '#6E5520', accent: '#B8892E', label: 'Shuddh Deshi Ghee' },
    CURD: { bg: '#EFECE6', stroke: '#1D352B', accent: '#8A7356', label: 'Matka Dahi' }
  };
  const theme = palette[product.category] || palette.MILK;

  return (
    <div
      className={`w-full h-full flex flex-col items-center justify-center p-6 ${className}`}
      style={{ backgroundColor: theme.bg }}
      aria-label={alt}
    >
      <svg viewBox="0 0 180 120" className="w-36 h-24 mb-2" fill="none" stroke={theme.stroke} strokeWidth="1.5">
        {product.category === 'BUTTERMILK' && (
          <>
            <path d="M62 24h56l-8 76a12 12 0 0 1-12 10H82a12 12 0 0 1-12-10L62 24Z" fill="#FFFFFF" />
            <path d="M66 50c12-6 36 6 48 0l-5 48H71l-5-48Z" fill="#F8F6F1" stroke="none" />
            <path d="M64 46h52" stroke={theme.accent} strokeDasharray="3 3" />
            <circle cx="80" cy="64" r="2" fill={theme.accent} stroke="none" />
            <circle cx="100" cy="74" r="1.8" fill={theme.accent} stroke="none" />
            <circle cx="88" cy="84" r="1.5" fill={theme.stroke} stroke="none" />
          </>
        )}
        {product.category === 'PANEER' && (
          <>
            <rect x="44" y="48" width="92" height="44" rx="4" fill="#FFFFFF" />
            <path d="M44 48l22-18h92l-22 18" fill="#FAF9F6" />
            <path d="M136 48l22-18v44l-22 18" fill="#EAE6DC" />
            <line x1="76" y1="48" x2="76" y2="92" stroke={theme.accent} strokeOpacity="0.45" />
            <line x1="108" y1="48" x2="108" y2="92" stroke={theme.accent} strokeOpacity="0.45" />
          </>
        )}
        {product.category === 'BUTTER' && (
          <>
            <path d="M42 74h96c0 16-20 28-48 28s-48-12-48-28Z" fill="#FFFFFF" />
            <ellipse cx="90" cy="74" rx="48" ry="12" fill="#FAF5E6" />
            <path d="M60 66c0-18 14-30 30-30s30 12 30 30c-10 7-50 7-60 0Z" fill="#FFFBF0" />
            <path d="M74 52c4-6 12-10 18-8" stroke={theme.accent} strokeLinecap="round" />
          </>
        )}
        {!['BUTTERMILK', 'PANEER', 'BUTTER'].includes(product.category) && (
          <>
            <rect x="68" y="20" width="44" height="82" rx="10" fill="#FFFFFF" />
            <rect x="76" y="12" width="28" height="8" rx="2" fill={theme.accent} stroke="none" />
          </>
        )}
      </svg>
      <span className="text-xs font-mono tracking-tight text-[#4A544E]">{theme.label}</span>
    </div>
  );
};
