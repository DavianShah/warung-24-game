interface Props {
  active: boolean
}

/** Center dot + tick marks; Warung Green when something interactable is targeted. */
export default function Crosshair({ active }: Props) {
  const color = active ? '#2ecc71' : 'rgba(247,239,216,0.85)'
  return (
    <div className="pointer-events-none absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2">
      <svg width="34" height="34" viewBox="0 0 26 26" aria-hidden="true" style={{ filter: 'drop-shadow(0 1px 2px rgba(0,0,0,0.9))' }}>
        <circle cx="13" cy="13" r="1.6" fill={color} />
        <g stroke={color} strokeWidth="2" strokeLinecap="round">
          <line x1="13" y1="3" x2="13" y2="7" />
          <line x1="13" y1="19" x2="13" y2="23" />
          <line x1="3" y1="13" x2="7" y2="13" />
          <line x1="19" y1="13" x2="23" y2="13" />
        </g>
      </svg>
    </div>
  )
}
