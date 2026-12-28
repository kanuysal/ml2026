import type { MouseEventHandler } from 'react';

export interface AtelierButtonProps {
  label: string;
  href?: string;
  external?: boolean;
  onClick?: MouseEventHandler<HTMLButtonElement | HTMLAnchorElement>;
  variant?: 'dark' | 'light';
  glyph?: string;
  compact?: boolean;
  className?: string;
  dataSpotlightTrigger?: boolean;
  dataSpotlightLocale?: string;
  ariaExpanded?: boolean;
  disabled?: boolean;
  type?: 'button' | 'submit';
}

export function AtelierButton({
  label,
  href,
  external,
  onClick,
  variant = 'dark',
  glyph = '+',
  compact = false,
  className = '',
  dataSpotlightTrigger,
  dataSpotlightLocale,
  ariaExpanded,
  disabled,
  type = 'button',
}: AtelierButtonProps) {
  const gapStyle = compact ? { gap: '12px', paddingInline: '12px' } : undefined;
  const classes = `ml-btn ${variant === 'light' ? 'ml-btn--light' : ''} ${className}`;

  const content = (
    <>
      <span>{label}</span>
      <span className="ml-btn__glyph" aria-hidden="true">
        {glyph}
      </span>
      <span className="ml-btn__face" aria-hidden="true">
        <span className="ml-btn__rider" style={gapStyle}>
          <span>{label}</span>
          <span className="ml-btn__glyph">{glyph}</span>
        </span>
      </span>
      <span className="ml-btn__border" aria-hidden="true" />
    </>
  );

  if (href) {
    return (
      <a
        href={href}
        target={external ? '_blank' : undefined}
        rel={external ? 'noreferrer' : undefined}
        onClick={onClick}
        className={classes}
        style={gapStyle}
      >
        {content}
      </a>
    );
  }

  return (
    <button
      type={type}
      disabled={disabled}
      onClick={onClick}
      aria-expanded={ariaExpanded}
      data-spotlight-trigger={dataSpotlightTrigger ? '' : undefined}
      data-spotlight-locale={dataSpotlightLocale}
      className={classes}
      style={gapStyle}
    >
      {content}
    </button>
  );
}
