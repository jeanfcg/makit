'use client'

import React from 'react'
import { MapPin, ShieldCheck, Star } from 'lucide-react'
import { CatalogIllustration } from './CatalogIllustration'
import { BranchSiteState, DeviceViewport } from './types'
import { formatPEN, formatWhatsAppDisplay, getContrastTextColor, sortAndGroupCatalog } from './utils'

export interface ComputedSiteTheme {
  accentTextColor: string
  promoTextColor: string
  fontClass: string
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

  const fontClass =
    d.fontStyle === 'serif'
      ? 'font-serif'
      : d.fontStyle === 'display'
      ? 'font-sans tracking-tight'
      : d.fontStyle === 'rounded'
      ? 'font-sans tracking-normal'
      : 'font-sans'

  const radiusClass =
    d.cardRadius === 'sharp'
      ? 'rounded-none'
      : d.cardRadius === 'medium'
      ? 'rounded-lg'
      : d.cardRadius === 'pill'
      ? 'rounded-3xl'
      : 'rounded-2xl'

  const spacingClass = compact
    ? 'py-3.5 px-3.5'
    : d.sectionSpacing === 'compact'
    ? 'py-4 px-4'
    : d.sectionSpacing === 'airy'
    ? 'py-9 px-5 sm:px-7'
    : 'py-6 px-4 sm:px-6'

  const titleSizeClass = compact
    ? 'text-base'
    : d.fontScale === 'large'
    ? 'text-2xl sm:text-3xl'
    : d.fontScale === 'compact'
    ? 'text-lg sm:text-xl'
    : 'text-xl sm:text-2xl'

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
    radiusClass,
    spacingClass,
    titleSizeClass,
    cardGridClass,
    visibleSections
  }
}

interface SitePreviewCanvasProps {
  site: BranchSiteState
  compact?: boolean
  deviceView?: DeviceViewport
  maxItems?: number
  className?: string
}

/**
 * Pure presentational renderer for a BranchSiteState snapshot.
 * Used both for interactive hover timeline previews and lightweight read-only views.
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
      {/* Navbar */}
      <div
        style={{
          backgroundColor: d.navbarBg,
          color: d.navbarTextColor,
          borderColor: d.borderColor
        }}
        className="px-4 py-2.5 border-b flex items-center justify-between gap-2"
      >
        <div className="flex items-center gap-2 min-w-0">
          {site.logoDataUrl ? (
            /* eslint-disable-next-line @next/next/no-img-element */
            <img
              src={site.logoDataUrl}
              alt={site.businessName || 'Logo'}
              className="w-6 h-6 rounded-md object-cover shrink-0 border"
              style={{ borderColor: d.borderColor }}
            />
          ) : (
            <div
              className="w-6 h-6 rounded-md flex items-center justify-center text-[11px] font-black shrink-0"
              style={{ backgroundColor: d.accentColor, color: accentTextColor }}
            >
              {(site.businessName || 'M').slice(0, 1).toUpperCase()}
            </div>
          )}
          <span className="font-extrabold text-xs truncate">
            {site.businessName || 'Mi Negocio'}
          </span>
        </div>
        <span
          className="text-[10px] font-semibold opacity-75 shrink-0"
          style={{ color: d.navbarTextColor }}
        >
          {site.catalogTitle}
        </span>
      </div>

      {/* Ordered sections */}
      {visibleSections.map((sectionKey) => {
        if (sectionKey === 'promoBanner') {
          if (!site.promoText?.trim()) return null
          return (
            <div
              key="promoBanner"
              style={{
                backgroundColor: site.promoBgColor || d.accentColor,
                color: promoTextColor
              }}
              className="px-4 py-1.5 text-center text-[11px] font-bold"
            >
              {site.promoText}
            </div>
          )
        }

        if (sectionKey === 'hero') {
          const isSplit = d.heroLayout === 'split-left' && !compact && deviceView === 'desktop'
          const isMinimal = d.heroLayout === 'minimal'
          const isCardHero = d.heroLayout === 'banner-card'

          return (
            <div
              key="hero"
              style={{
                background: isCardHero ? d.pageBg : d.heroBg,
                color: d.heroTextColor,
                borderColor: d.borderColor
              }}
              className={`${spacingClass} border-b`}
            >
              <div
                style={
                  isCardHero
                    ? { background: d.heroBg, color: d.heroTextColor, borderColor: d.borderColor }
                    : undefined
                }
                className={`${isCardHero ? `${radiusClass} p-4 border shadow-2xs` : ''} ${
                  isSplit
                    ? 'grid grid-cols-12 gap-4 items-center text-left'
                    : isMinimal
                    ? 'text-left'
                    : 'text-center'
                }`}
              >
                <div className={isSplit ? 'col-span-7 space-y-2' : 'space-y-2'}>
                  {site.heroBadge?.trim() && (
                    <span
                      className="inline-block px-2.5 py-0.5 rounded-full text-[10px] font-bold border"
                      style={{
                        borderColor: d.accentColor,
                        backgroundColor: `${d.accentColor}1f`,
                        color: d.heroTextColor
                      }}
                    >
                      {site.heroBadge}
                    </span>
                  )}
                  <h2 className={`${titleSizeClass} font-extrabold leading-tight`}>
                    {site.heroTitle}
                  </h2>
                  <p className="text-xs opacity-90 leading-snug line-clamp-3">
                    {site.heroSubtitle}
                  </p>
                  <div
                    className={`flex flex-wrap items-center gap-2 pt-1 ${
                      isSplit || isMinimal ? 'justify-start' : 'justify-center'
                    }`}
                  >
                    <span
                      style={{ backgroundColor: d.accentColor, color: accentTextColor }}
                      className="px-4 py-1.5 rounded-full font-extrabold text-[11px] shadow-2xs"
                    >
                      {site.buttonText}
                    </span>
                    {site.secondaryButtonText?.trim() && (
                      <span
                        className="px-3 py-1.5 rounded-full font-bold text-[11px] border opacity-90"
                        style={{ borderColor: d.heroTextColor }}
                      >
                        {site.secondaryButtonText}
                      </span>
                    )}
                  </div>
                </div>
                {site.heroImageDataUrl && (
                  <div className={isSplit ? 'col-span-5' : 'mt-2.5'}>
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={site.heroImageDataUrl}
                      alt="Portada"
                      className={`w-full ${compact ? 'h-24' : 'h-36'} object-cover ${radiusClass} border`}
                      style={{ borderColor: d.borderColor }}
                    />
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
              style={{ borderColor: d.borderColor }}
              className="px-4 py-3 border-b grid grid-cols-3 gap-2"
            >
              {site.highlights.slice(0, 3).map((hl) => (
                <div
                  key={hl.id}
                  style={{ backgroundColor: d.surfaceBg, borderColor: d.borderColor }}
                  className={`p-2 border ${radiusClass} text-left`}
                >
                  <div className="flex items-center gap-1">
                    <ShieldCheck className="w-3 h-3 shrink-0" style={{ color: d.accentColor }} />
                    <span className="text-[10px] font-bold truncate">{hl.title}</span>
                  </div>
                </div>
              ))}
            </div>
          )
        }

        if (sectionKey === 'catalog') {
          return (
            <div key="catalog" className="px-4 py-3.5 space-y-2.5">
              <div className="flex items-center justify-between gap-2">
                <h3 className="font-extrabold text-xs">{site.catalogTitle}</h3>
                <span
                  className="text-[10px] font-bold px-2 py-0.5 rounded-full border"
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
                  className={`p-3.5 ${radiusClass} border border-dashed text-center`}
                >
                  <p className="text-[11px] font-semibold opacity-75">
                    Catálogo listo para agregar {site.itemPlural}
                  </p>
                </div>
              ) : (
                <div className="space-y-2.5">
                  {groups.slice(0, compact ? 2 : groups.length).map((group) => (
                    <div key={group.category} className="space-y-1.5">
                      <span
                        className="block text-[10px] font-extrabold uppercase tracking-wider"
                        style={{ color: d.accentColor }}
                      >
                        {group.category}
                      </span>
                      <div className={`grid gap-2 ${cardGridClass}`}>
                        {group.items.slice(0, compact ? 3 : group.items.length).map((item) => (
                          <div
                            key={item.id}
                            style={{
                              backgroundColor:
                                d.cardStyle === 'minimal' ? 'transparent' : d.surfaceBg,
                              borderColor:
                                d.cardStyle === 'soft' ? 'transparent' : d.borderColor
                            }}
                            className={`border ${radiusClass} p-2 flex items-center gap-2 text-left`}
                          >
                            <CatalogIllustration
                              image={item.image}
                              alt={item.name}
                              className="w-10 h-10 shrink-0 rounded-lg overflow-hidden"
                            />
                            <div className="flex-1 min-w-0">
                              <div className="flex items-center justify-between gap-1">
                                <span className="text-[11px] font-bold truncate">
                                  {item.name}
                                </span>
                                {item.isFeatured && (
                                  <Star className="w-3 h-3 shrink-0 fill-amber-400 text-amber-500" />
                                )}
                              </div>
                              <p
                                className="text-[10px] truncate"
                                style={{ color: d.mutedTextColor }}
                              >
                                {item.description}
                              </p>
                            </div>
                            <span
                              className="text-[11px] font-black shrink-0"
                              style={{ color: d.accentColor }}
                            >
                              {formatPEN(item.price)}
                            </span>
                          </div>
                        ))}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )
        }

        if (sectionKey === 'story' && !compact) {
          return (
            <div
              key="story"
              style={{ backgroundColor: d.surfaceBg, borderColor: d.borderColor }}
              className={`mx-4 mb-3 p-3 border ${radiusClass} text-left`}
            >
              <h4 className="text-xs font-extrabold">{site.storyTitle}</h4>
              <p className="text-[11px] mt-0.5 line-clamp-2" style={{ color: d.mutedTextColor }}>
                {site.storyText}
              </p>
            </div>
          )
        }

        if (sectionKey === 'testimonials' && !compact && site.testimonials.length > 0) {
          return (
            <div
              key="testimonials"
              style={{ borderColor: d.borderColor }}
              className={`mx-4 mb-3 p-3 border ${radiusClass} space-y-1.5`}
            >
              <h4 className="text-[10px] font-extrabold uppercase tracking-wider opacity-75">
                Opiniones
              </h4>
              <div className="grid grid-cols-2 gap-2">
                {site.testimonials.slice(0, 2).map((t) => (
                  <div
                    key={t.id}
                    style={{ backgroundColor: d.surfaceBg, borderColor: d.borderColor }}
                    className={`p-2 border ${radiusClass}`}
                  >
                    <p className="text-[10px] italic line-clamp-2">&ldquo;{t.quote}&rdquo;</p>
                    <span
                      className="block text-[9px] font-bold mt-0.5"
                      style={{ color: d.accentColor }}
                    >
                      — {t.author}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          )
        }

        if (sectionKey === 'contact') {
          return (
            <div
              key="contact"
              style={{ backgroundColor: d.surfaceBg, borderColor: d.borderColor }}
              className={`mx-4 mb-3 p-2.5 border ${radiusClass} flex items-center justify-between gap-2 text-left`}
            >
              <div className="text-[11px] min-w-0">
                <span className="font-extrabold block truncate">{site.contactTitle}</span>
                <span className="text-[10px] opacity-85 block truncate">
                  {formatWhatsAppDisplay(site.whatsappNumber)}
                </span>
                {site.addressOrHours?.trim() && (
                  <span
                    className="text-[10px] flex items-center gap-1 truncate"
                    style={{ color: d.mutedTextColor }}
                  >
                    <MapPin className="w-2.5 h-2.5 shrink-0" />
                    {site.addressOrHours}
                  </span>
                )}
              </div>
              <span
                style={{ backgroundColor: d.accentColor, color: accentTextColor }}
                className="px-2.5 py-1 rounded-full text-[10px] font-bold shrink-0"
              >
                WhatsApp
              </span>
            </div>
          )
        }

        return null
      })}
    </div>
  )
}
