'use client'

import React from 'react'
import {
  ArrowRight,
  CheckCircle2,
  CreditCard,
  MapPin,
  MessageCircle,
  ShieldCheck,
  Sparkles,
  Star
} from 'lucide-react'
import { CatalogIllustration } from './CatalogIllustration'
import { BranchSiteState, DeviceViewport } from './types'
import { formatPEN, formatWhatsAppDisplay, getContrastTextColor, sortAndGroupCatalog } from './utils'

export interface ComputedSiteTheme {
  accentTextColor: string
  promoTextColor: string
  fontClass: string
  headingFontClass: string
  radiusClass: string
  spacingClass: string
  titleSizeClass: string
  cardGridClass: string
  visibleSections: BranchSiteState['sectionOrder']
}

export function computeSiteThemeTokens(
  site: BranchSiteState,
  compact = false,
  deviceView: DeviceViewport = 'desktop'
): ComputedSiteTheme {
  const d = site.design
  const accentTextColor = getContrastTextColor(d.accentColor)
  const promoTextColor = getContrastTextColor(site.promoBgColor || d.accentColor)

  const fontClass = 'font-sans'
  const headingFontClass =
    d.fontStyle === 'serif'
      ? 'font-serif tracking-tight'
      : d.fontStyle === 'display'
      ? 'font-display-heading tracking-tight'
      : d.fontStyle === 'rounded'
      ? 'font-sans tracking-normal'
      : 'font-sans tracking-tight'

  const radiusClass =
    d.cardRadius === 'sharp'
      ? 'rounded-none'
      : d.cardRadius === 'medium'
      ? 'rounded-lg'
      : d.cardRadius === 'pill'
      ? 'rounded-3xl'
      : 'rounded-2xl'

  const spacingClass = compact
    ? 'py-4 px-4'
    : d.sectionSpacing === 'compact'
    ? 'py-6 px-5 sm:px-8'
    : d.sectionSpacing === 'airy'
    ? 'py-10 sm:py-14 px-5 sm:px-10'
    : 'py-8 sm:py-10 px-5 sm:px-8'

  const titleSizeClass = compact
    ? 'text-lg leading-tight'
    : d.fontScale === 'large'
    ? 'text-3xl sm:text-5xl leading-[1.08]'
    : d.fontScale === 'compact'
    ? 'text-xl sm:text-2xl leading-tight'
    : 'text-2xl sm:text-4xl leading-[1.12]'

  const cardGridClass =
    compact || deviceView === 'mobile' || d.catalogLayout === 'list'
      ? 'grid-cols-1'
      : d.catalogLayout === 'grid-3'
      ? 'grid-cols-1 sm:grid-cols-3'
      : d.catalogLayout === 'showcase'
      ? 'grid-cols-1'
      : 'grid-cols-1 sm:grid-cols-2'

  const visibleSections = site.sectionOrder.filter((s) => !site.hiddenSections.includes(s))

  return {
    accentTextColor,
    promoTextColor,
    fontClass,
    headingFontClass,
    radiusClass,
    spacingClass,
    titleSizeClass,
    cardGridClass,
    visibleSections
  }
}

function HighlightVectorIcon({ index, color }: { index: number; color: string }) {
  const props = { className: 'w-4 h-4 shrink-0', strokeWidth: 1.85, style: { color } }
  if (index === 0) return <CheckCircle2 {...props} />
  if (index === 1) return <CreditCard {...props} />
  return <ShieldCheck {...props} />
}

interface SitePreviewCanvasProps {
  site: BranchSiteState
  compact?: boolean
  deviceView?: DeviceViewport
  maxItems?: number
  className?: string
}

/**
 * High-craft storefront renderer used for timeline hover previews and branch comparisons.
 */
export const SitePreviewCanvas: React.FC<SitePreviewCanvasProps> = ({
  site,
  compact = false,
  deviceView = 'desktop',
  maxItems,
  className = ''
}) => {
  const d = site.design
  const {
    accentTextColor,
    promoTextColor,
    fontClass,
    headingFontClass,
    radiusClass,
    spacingClass,
    titleSizeClass,
    cardGridClass,
    visibleSections
  } = computeSiteThemeTokens(site, compact, deviceView)

  const trimmedItems = typeof maxItems === 'number' ? site.items.slice(0, maxItems) : site.items
  const { groups } = sortAndGroupCatalog(trimmedItems, site.categories)

  return (
    <div
      className={`flex flex-col ${fontClass} ${className}`}
      style={{ backgroundColor: d.pageBg, color: d.textColor }}
    >
      {/* Promo strip */}
      {visibleSections.includes('promoBanner') && site.promoText?.trim() && (
        <div
          style={{
            backgroundColor: site.promoBgColor || d.accentColor,
            color: promoTextColor
          }}
          className="px-4 py-2 text-center text-[11px] font-medium tracking-wide"
        >
          {site.promoText}
        </div>
      )}

      {/* Editorial Storefront Navbar */}
      <div
        style={{
          backgroundColor: d.navbarBg,
          color: d.navbarTextColor,
          borderColor: d.borderColor
        }}
        className="px-5 sm:px-8 py-3.5 border-b flex items-center justify-between gap-3"
      >
        <div className="flex items-center gap-2.5 min-w-0">
          {site.logoDataUrl ? (
            /* eslint-disable-next-line @next/next/no-img-element */
            <img
              src={site.logoDataUrl}
              alt={site.businessName || 'Logo'}
              className="w-8 h-8 rounded-lg object-cover shrink-0 border"
              style={{ borderColor: d.borderColor }}
            />
          ) : (
            <div
              className="w-8 h-8 rounded-lg flex items-center justify-center text-xs font-extrabold shrink-0"
              style={{ backgroundColor: d.accentColor, color: accentTextColor }}
            >
              {(site.businessName || 'M').slice(0, 1).toUpperCase()}
            </div>
          )}
          <span className={`${headingFontClass} font-bold text-sm sm:text-base truncate`}>
            {site.businessName || 'Mi Negocio'}
          </span>
        </div>

        {!compact && deviceView === 'desktop' && (
          <div className="hidden sm:flex items-center gap-5 text-xs font-medium opacity-75">
            <span>Inicio</span>
            <span>{site.catalogTitle}</span>
            <span>Contacto</span>
          </div>
        )}

        <span
          style={{ backgroundColor: d.accentColor, color: accentTextColor }}
          className="inline-flex items-center gap-1.5 text-[11px] font-semibold px-3 py-1.5 rounded-full shrink-0 shadow-2xs"
        >
          <MessageCircle className="w-3 h-3" />
          WhatsApp
        </span>
      </div>

      {/* Modular Ordered Sections (excluding promoBanner rendered above navbar) */}
      {visibleSections
        .filter((s) => s !== 'promoBanner')
        .map((sectionKey) => {
          if (sectionKey === 'hero') {
            const dim = d.sectionDimensions
            const isBento = d.heroLayout === 'bento-hero' && !compact && deviceView === 'desktop'
            const isSplit = d.heroLayout === 'split-left' && !compact && deviceView === 'desktop'
            const isMinimal = d.heroLayout === 'minimal'
            const isCardHero = d.heroLayout === 'banner-card'
            const mediaPct = dim?.heroMediaWidthPct ?? 42
            const heroImgPx = dim?.heroImageHeightPx ?? (isBento ? 196 : 216)

            if (isBento) {
              return (
                <div
                  key="hero"
                  style={{
                    background: d.pageBg,
                    color: d.heroTextColor,
                    borderColor: d.borderColor,
                    minHeight: dim?.heroHeightPx ? `${dim.heroHeightPx}px` : undefined
                  }}
                  className={`${spacingClass} border-b ${
                    dim?.heroHeightPx ? 'flex flex-col justify-center' : ''
                  }`}
                >
                  <div
                    className="w-full max-w-5xl mx-auto grid gap-4 items-stretch"
                    style={{
                      gridTemplateColumns: `${100 - mediaPct}% minmax(0, ${mediaPct}%)`
                    }}
                  >
                    {/* Left Bento Primary Card */}
                    <div
                      style={{
                        background: d.heroBg,
                        color: d.heroTextColor,
                        borderColor: d.borderColor
                      }}
                      className={`${radiusClass} border p-6 sm:p-8 flex flex-col justify-between gap-4 shadow-xs text-left`}
                    >
                      <div className="space-y-3.5">
                        {site.heroBadge?.trim() && (
                          <span
                            className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-[11px] font-semibold tracking-wide border"
                            style={{
                              borderColor: `${d.accentColor}45`,
                              backgroundColor: `${d.accentColor}15`,
                              color: d.heroTextColor
                            }}
                          >
                            <Sparkles className="w-3 h-3" style={{ color: d.accentColor }} />
                            {site.heroBadge}
                          </span>
                        )}

                        <h1 className={`${titleSizeClass} ${headingFontClass} font-bold`}>
                          {site.heroTitle}
                        </h1>

                        <p className="text-xs sm:text-sm opacity-85 leading-relaxed max-w-xl">
                          {site.heroSubtitle}
                        </p>
                      </div>

                      <div className="space-y-3 pt-1">
                        <div className="flex flex-wrap items-center gap-2.5">
                          <span
                            style={{ backgroundColor: d.accentColor, color: accentTextColor }}
                            className="inline-flex items-center gap-1.5 px-5 py-2.5 rounded-full font-semibold text-xs shadow-sm"
                          >
                            {site.buttonText}
                            <ArrowRight className="w-3.5 h-3.5" />
                          </span>
                          {site.secondaryButtonText?.trim() && (
                            <span
                              className="px-4 py-2.5 rounded-full font-semibold text-xs border opacity-85"
                              style={{ borderColor: `${d.heroTextColor}40` }}
                            >
                              {site.secondaryButtonText}
                            </span>
                          )}
                        </div>
                        <div className="flex flex-wrap items-center gap-3 text-[11px] opacity-75 pt-1">
                          {(site.paymentMethods || []).slice(0, 2).map((pm) => (
                            <span key={pm} className="inline-flex items-center gap-1 font-medium">
                              <CheckCircle2 className="w-3 h-3" style={{ color: d.accentColor }} />
                              {pm}
                            </span>
                          ))}
                          {site.addressOrHours?.trim() && (
                            <span className="inline-flex items-center gap-1 truncate max-w-[220px]">
                              <MapPin className="w-3 h-3 shrink-0" style={{ color: d.accentColor }} />
                              {site.addressOrHours}
                            </span>
                          )}
                        </div>
                      </div>
                    </div>

                    {/* Right Bento Media + Metric Stack */}
                    <div className="flex flex-col gap-3 min-w-0">
                      <div
                        style={{
                          backgroundColor: d.surfaceBg,
                          borderColor: d.borderColor,
                          color: d.textColor,
                          height: `${heroImgPx}px`
                        }}
                        className={`${radiusClass} border overflow-hidden shadow-xs relative shrink-0`}
                      >
                        {site.heroImageDataUrl ? (
                          /* eslint-disable-next-line @next/next/no-img-element */
                          <img
                            src={site.heroImageDataUrl}
                            alt={site.businessName || 'Portada'}
                            referrerPolicy="no-referrer"
                            className="w-full h-full object-cover"
                          />
                        ) : (
                          <div className="w-full h-full p-4 flex flex-col justify-between bg-gradient-to-br from-black/[0.02] to-black/[0.06]">
                            <span
                              className="text-[10px] font-bold uppercase tracking-widest"
                              style={{ color: d.accentColor }}
                            >
                              Escaparate digital
                            </span>
                            <p className="text-xs font-medium opacity-75">
                              Imagen referencial de portada acorde a tu negocio.
                            </p>
                          </div>
                        )}
                      </div>

                      <div className="grid grid-cols-2 gap-3 flex-1">
                        <div
                          style={{ backgroundColor: d.surfaceBg, borderColor: d.borderColor, color: d.textColor }}
                          className={`${radiusClass} border p-3.5 flex flex-col justify-between text-left`}
                        >
                          <span className="text-[10px] font-bold uppercase tracking-wider opacity-60">
                            Catálogo
                          </span>
                          <span className="font-sans tabular-nums text-lg font-extrabold" style={{ color: d.accentColor }}>
                            {site.items.length} <span className="text-xs font-bold">{site.itemPlural}</span>
                          </span>
                        </div>
                        <div
                          style={{ backgroundColor: d.surfaceBg, borderColor: d.borderColor, color: d.textColor }}
                          className={`${radiusClass} border p-3.5 flex flex-col justify-between text-left`}
                        >
                          <span className="text-[10px] font-bold uppercase tracking-wider opacity-60">
                            Pedidos
                          </span>
                          <span className="text-xs font-bold leading-tight">
                            Directo por WhatsApp
                          </span>
                        </div>
                      </div>
                    </div>
                  </div>
                </div>
              )
            }

            return (
              <div
                key="hero"
                style={{
                  background: isCardHero ? d.pageBg : d.heroBg,
                  color: d.heroTextColor,
                  borderColor: d.borderColor,
                  minHeight: dim?.heroHeightPx ? `${dim.heroHeightPx}px` : undefined
                }}
                className={`${spacingClass} border-b ${
                  dim?.heroHeightPx ? 'flex flex-col justify-center' : ''
                }`}
              >
                <div
                  style={
                    isCardHero
                      ? { background: d.heroBg, color: d.heroTextColor, borderColor: d.borderColor }
                      : isSplit
                      ? {
                          gridTemplateColumns: `${100 - mediaPct}% minmax(0, ${mediaPct}%)`
                        }
                      : undefined
                  }
                  className={`w-full max-w-5xl mx-auto ${
                    isCardHero ? `${radiusClass} p-6 sm:p-8 border shadow-sm` : ''
                  } ${
                    isSplit
                      ? 'grid gap-7 items-center text-left'
                      : isMinimal
                      ? 'text-left max-w-3xl'
                      : 'text-center max-w-3xl'
                  }`}
                >
                  <div className="space-y-4">
                    {site.heroBadge?.trim() && (
                      <span
                        className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-[11px] font-semibold tracking-wide border"
                        style={{
                          borderColor: `${d.accentColor}45`,
                          backgroundColor: `${d.accentColor}15`,
                          color: d.heroTextColor
                        }}
                      >
                        <Sparkles className="w-3 h-3" style={{ color: d.accentColor }} />
                        {site.heroBadge}
                      </span>
                    )}

                    <h1 className={`${titleSizeClass} ${headingFontClass} font-bold`}>
                      {site.heroTitle}
                    </h1>

                    <p className="text-xs sm:text-sm opacity-85 leading-relaxed max-w-xl">
                      {site.heroSubtitle}
                    </p>

                    <div
                      className={`flex flex-wrap items-center gap-2.5 pt-1 ${
                        isSplit || isMinimal ? 'justify-start' : 'justify-center'
                      }`}
                    >
                      <span
                        style={{ backgroundColor: d.accentColor, color: accentTextColor }}
                        className="inline-flex items-center gap-1.5 px-5 py-2.5 rounded-full font-semibold text-xs shadow-sm"
                      >
                        {site.buttonText}
                        <ArrowRight className="w-3.5 h-3.5" />
                      </span>
                      {site.secondaryButtonText?.trim() && (
                        <span
                          className="px-4 py-2.5 rounded-full font-semibold text-xs border opacity-85"
                          style={{ borderColor: `${d.heroTextColor}40` }}
                        >
                          {site.secondaryButtonText}
                        </span>
                      )}
                    </div>
                  </div>

                  {(isSplit || site.heroImageDataUrl) && !compact && (
                    <div className={isSplit ? 'min-w-0' : 'mt-6'}>
                      {site.heroImageDataUrl ? (
                        /* eslint-disable-next-line @next/next/no-img-element */
                        <img
                          src={site.heroImageDataUrl}
                          alt="Portada"
                          referrerPolicy="no-referrer"
                          className={`w-full object-cover ${radiusClass} border shadow-md`}
                          style={{
                            borderColor: d.borderColor,
                            height: `${heroImgPx}px`
                          }}
                        />
                      ) : (
                        <div
                          style={{ backgroundColor: d.surfaceBg, borderColor: d.borderColor, color: d.textColor }}
                          className={`${radiusClass} border p-5 shadow-sm space-y-3 text-left`}
                        >
                          <div className="flex items-center justify-between border-b pb-2.5" style={{ borderColor: d.borderColor }}>
                            <span className="text-xs font-bold uppercase tracking-wider" style={{ color: d.accentColor }}>
                              Escaparate activo
                            </span>
                            <span className="text-[11px] font-semibold opacity-70">
                              {site.items.length} {site.itemPlural}
                            </span>
                          </div>
                          <div className="space-y-2">
                            {(site.paymentMethods || []).slice(0, 3).map((pm) => (
                              <div key={pm} className="flex items-center gap-2 text-xs font-medium">
                                <CheckCircle2 className="w-3.5 h-3.5 shrink-0" style={{ color: d.accentColor }} />
                                <span>Pagos con {pm}</span>
                              </div>
                            ))}
                            {site.addressOrHours?.trim() && (
                              <div className="flex items-center gap-2 text-xs opacity-80 pt-1">
                                <MapPin className="w-3.5 h-3.5 shrink-0" style={{ color: d.accentColor }} />
                                <span className="truncate">{site.addressOrHours}</span>
                              </div>
                            )}
                          </div>
                        </div>
                      )}
                    </div>
                  )}
                </div>
              </div>
            )
          }

          if (sectionKey === 'highlights') {
            if (!site.highlights.length) return null
            return (
              <div
                key="highlights"
                style={{
                  borderColor: d.borderColor,
                  minHeight: d.sectionDimensions?.highlightsHeightPx
                    ? `${d.sectionDimensions.highlightsHeightPx}px`
                    : undefined
                }}
                className="px-5 sm:px-8 py-5 border-b"
              >
                <div className="max-w-5xl mx-auto grid grid-cols-1 sm:grid-cols-3 gap-3">
                  {site.highlights.slice(0, 3).map((hl, idx) => (
                    <div
                      key={hl.id}
                      style={{ backgroundColor: d.surfaceBg, borderColor: d.borderColor }}
                      className={`p-4 border ${radiusClass} flex items-start gap-3 text-left`}
                    >
                      <div
                        className="w-8 h-8 rounded-lg flex items-center justify-center shrink-0"
                        style={{ backgroundColor: `${d.accentColor}16` }}
                      >
                        <HighlightVectorIcon index={idx} color={d.accentColor} />
                      </div>
                      <div className="min-w-0">
                        <span className="block text-[10px] font-bold uppercase tracking-wider opacity-50 mb-0.5">
                          0{idx + 1}
                        </span>
                        <span className="block text-xs font-bold">{hl.title}</span>
                        <span
                          className="block text-[11px] leading-snug mt-0.5 line-clamp-2"
                          style={{ color: d.mutedTextColor }}
                        >
                          {hl.detail}
                        </span>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )
          }

          if (sectionKey === 'catalog') {
            return (
              <div
                key="catalog"
                style={{
                  minHeight: d.sectionDimensions?.catalogHeightPx
                    ? `${d.sectionDimensions.catalogHeightPx}px`
                    : undefined
                }}
                className="px-5 sm:px-8 py-7 space-y-5"
              >
                <div className="max-w-5xl mx-auto space-y-4">
                  <div className="flex items-end justify-between gap-3 border-b pb-3" style={{ borderColor: d.borderColor }}>
                    <div>
                      <span
                        className="text-[10px] font-bold uppercase tracking-widest block"
                        style={{ color: d.accentColor }}
                      >
                        Catálogo oficial
                      </span>
                      <h3 className={`${headingFontClass} font-bold text-lg sm:text-xl mt-0.5`}>
                        {site.catalogTitle}
                      </h3>
                    </div>
                    <span
                      className="text-[11px] font-semibold px-2.5 py-1 rounded-full border"
                      style={{
                        backgroundColor: d.surfaceBg,
                        borderColor: d.borderColor,
                        color: d.mutedTextColor
                      }}
                    >
                      {site.items.length} {site.itemPlural}
                    </span>
                  </div>

                  {site.items.length === 0 ? (
                    <div
                      style={{ backgroundColor: d.surfaceBg, borderColor: d.borderColor }}
                      className={`p-6 ${radiusClass} border border-dashed text-center`}
                    >
                      <p className="text-xs font-semibold opacity-75">
                        Aquí se mostrarán tus {site.itemPlural} con foto, precio claro y botón directo a WhatsApp.
                      </p>
                    </div>
                  ) : (
                    <div className="space-y-5">
                      {groups.slice(0, compact ? 2 : groups.length).map((group) => (
                        <div key={group.category} className="space-y-2.5">
                          <span
                            className="block text-[11px] font-bold uppercase tracking-wider"
                            style={{ color: d.accentColor }}
                          >
                            {group.category}
                          </span>
                          <div className={`grid gap-3 ${cardGridClass}`}>
                            {group.items.slice(0, compact ? 4 : group.items.length).map((item) => (
                              <div
                                key={item.id}
                                style={{
                                  backgroundColor:
                                    d.cardStyle === 'minimal' ? 'transparent' : d.surfaceBg,
                                  borderColor:
                                    d.cardStyle === 'soft' ? 'transparent' : d.borderColor
                                }}
                                className={`border ${radiusClass} p-3 flex items-center gap-3 text-left ${
                                  d.cardStyle === 'elevated' || d.cardElevation ? 'shadow-xs' : ''
                                }`}
                              >
                                <CatalogIllustration
                                  image={item.image}
                                  alt={item.name}
                                  className="w-14 h-14 shrink-0 rounded-xl overflow-hidden"
                                />
                                <div className="flex-1 min-w-0 space-y-0.5">
                                  <div className="flex items-center justify-between gap-2">
                                    <span className="text-xs font-bold truncate">
                                      {item.name}
                                    </span>
                                    <span
                                      className="text-xs font-extrabold shrink-0"
                                      style={{ color: d.accentColor }}
                                    >
                                      {formatPEN(item.price)}
                                    </span>
                                  </div>
                                  {item.isFeatured && (
                                    <span
                                      className="inline-flex items-center gap-1 text-[10px] font-bold px-1.5 py-0.5 rounded"
                                      style={{
                                        backgroundColor: `${d.accentColor}1c`,
                                        color: d.accentColor
                                      }}
                                    >
                                      <Star className="w-2.5 h-2.5 fill-current" />
                                      {item.badge || site.featuredBadge}
                                    </span>
                                  )}
                                  <p
                                    className="text-[11px] line-clamp-2 leading-snug"
                                    style={{ color: d.mutedTextColor }}
                                  >
                                    {item.description}
                                  </p>
                                </div>
                              </div>
                            ))}
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            )
          }

          if (sectionKey === 'story' && !compact) {
            return (
              <div key="story" className="px-5 sm:px-8 pb-6">
                <div
                  style={{
                    backgroundColor: d.surfaceBg,
                    borderColor: d.borderColor,
                    minHeight: d.sectionDimensions?.storyHeightPx
                      ? `${d.sectionDimensions.storyHeightPx}px`
                      : undefined
                  }}
                  className={`max-w-5xl mx-auto p-5 border ${radiusClass} flex flex-col sm:flex-row gap-4 items-center text-left`}
                >
                  {site.storyImageDataUrl && (
                    /* eslint-disable-next-line @next/next/no-img-element */
                    <img
                      src={site.storyImageDataUrl}
                      alt={site.storyTitle}
                      referrerPolicy="no-referrer"
                      className={`w-24 h-24 object-cover ${radiusClass} shrink-0 border`}
                      style={{ borderColor: d.borderColor }}
                    />
                  )}
                  <div className="space-y-1 flex-1">
                    <span
                      className="text-[10px] font-bold uppercase tracking-widest block"
                      style={{ color: d.accentColor }}
                    >
                      Nuestra esencia
                    </span>
                    <h4 className={`${headingFontClass} text-base font-bold`}>
                      {site.storyTitle}
                    </h4>
                    <p className="text-xs leading-relaxed" style={{ color: d.mutedTextColor }}>
                      {site.storyText}
                    </p>
                  </div>
                </div>
              </div>
            )
          }

          if (sectionKey === 'testimonials' && !compact && site.testimonials.length > 0) {
            return (
              <div key="testimonials" className="px-5 sm:px-8 pb-6">
                <div className="max-w-5xl mx-auto space-y-2.5">
                  <h4 className="text-[11px] font-bold uppercase tracking-widest opacity-70">
                    Opiniones de clientes
                  </h4>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    {site.testimonials.slice(0, 2).map((t) => (
                      <div
                        key={t.id}
                        style={{ backgroundColor: d.surfaceBg, borderColor: d.borderColor }}
                        className={`p-4 border ${radiusClass} space-y-2`}
                      >
                        <div className="flex gap-0.5 text-amber-500">
                          {[0, 1, 2, 3, 4].map((n) => (
                            <Star key={n} className="w-3 h-3 fill-current" />
                          ))}
                        </div>
                        <p className="text-xs leading-relaxed">&ldquo;{t.quote}&rdquo;</p>
                        <span className="block text-[11px] font-bold" style={{ color: d.accentColor }}>
                          {t.author}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            )
          }

          if (sectionKey === 'contact') {
            return (
              <div key="contact" className="px-5 sm:px-8 pb-7">
                <div
                  style={{ backgroundColor: d.surfaceBg, borderColor: d.borderColor }}
                  className={`max-w-5xl mx-auto p-5 border ${radiusClass} flex flex-wrap items-center justify-between gap-4 text-left shadow-xs`}
                >
                  <div className="space-y-1 min-w-0">
                    <span className="text-sm font-bold block">{site.contactTitle}</span>
                    <span className="text-xs font-medium opacity-85 block">
                      {formatWhatsAppDisplay(site.whatsappNumber)}
                    </span>
                    {site.addressOrHours?.trim() && (
                      <span
                        className="text-xs flex items-center gap-1.5"
                        style={{ color: d.mutedTextColor }}
                      >
                        <MapPin className="w-3.5 h-3.5 shrink-0" />
                        {site.addressOrHours}
                      </span>
                    )}
                    {site.paymentMethods.length > 0 && (
                      <div className="flex flex-wrap gap-1.5 pt-1">
                        {site.paymentMethods.map((pm) => (
                          <span
                            key={pm}
                            className="text-[10px] font-semibold px-2 py-0.5 rounded-full border"
                            style={{ borderColor: d.borderColor, color: d.mutedTextColor }}
                          >
                            {pm}
                          </span>
                        ))}
                      </div>
                    )}
                  </div>
                  <span
                    style={{ backgroundColor: d.accentColor, color: accentTextColor }}
                    className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full text-xs font-semibold shrink-0 shadow-xs"
                  >
                    <MessageCircle className="w-3.5 h-3.5" />
                    Escribir ahora
                  </span>
                </div>
              </div>
            )
          }

          return null
        })}

      {/* Editorial Mini Footer */}
      {!compact && (
        <div
          style={{ borderColor: d.borderColor, color: d.mutedTextColor }}
          className="px-5 sm:px-8 py-4 border-t text-center text-[11px]"
        >
          {site.businessName || 'Mi Negocio'} · Catálogo y pedidos directos por WhatsApp
        </div>
      )}
    </div>
  )
}
