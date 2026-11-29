const BLUE = '#1475a2'
const RED = '#b3382c'
const INK = '#202020'

/** Terminal spacing shared with the vertical conductors on the sheet. */
export const CONTACT_OFFSET = 25

export function Elec2Switch({ x, y, differential = false, scale = 1 }: { x: number; y: number; differential?: boolean; scale?: number }) {
  if (differential) {
    return (
      <g transform={`translate(${x} ${y}) scale(${scale})`} fill="none" strokeWidth="2.2" strokeLinejoin="round">
        <path d="M-2 -21L-21 21" stroke={BLUE} />
        {/* Trip linkage and sensing loop, turned with the switch to fit the vertical feeder. */}
        <g stroke={RED}>
          <rect x="-51" y="-11" width="19" height="20" />
          <path d="M-51 -1H-32M-41 9V-54H-19M-32 -3H-10M-32 2H-12" />
          <ellipse cy="-54" rx="19" ry="9" />
          <circle cy={-CONTACT_OFFSET} r="4" fill="white" />
          <circle cy={CONTACT_OFFSET} r="4" fill="white" />
        </g>
      </g>
    )
  }

  return (
    <g transform={`translate(${x} ${y}) scale(${scale})`} fill="none" stroke={BLUE} strokeWidth="2.2" strokeLinejoin="round">
      <path d="M-2 -21L-22 20" />
      <g stroke={RED}>
        <path d="M-11 0L-29 -10M-6 -8L-15 -13L-11 -20L-20 -25L-24 -18L-33 -23" />
        <path d="M-38 -15L-30 -5L-26 -14Z" fill={RED} stroke="none" />
        <circle cy={-CONTACT_OFFSET} r="4" fill="white" />
        <circle cy={CONTACT_OFFSET} r="4" fill="white" />
      </g>
    </g>
  )
}

/** SPD shunt rotated around its connection to the feeder. */
export function Elec2Surge({ x, y }: { x: number; y: number }) {
  return (
    <g transform={`translate(${x} ${y}) rotate(180)`} fill="none" stroke={INK} strokeWidth="2.2" strokeLinejoin="round">
      <path d="M0 0H25M73 0H91M153 0H182V39M170 39H194M174 44H190M178 49H186" />
      <rect x="91" y="-9" width="62" height="18" />
      <path d="M65 -2L34 -19" stroke={BLUE} />
      <g stroke={RED}>
        <path d="M55 -8L63 -24L56 -28L61 -37L55 -41M50 -10L59 -31" />
        <path d="M60 -34L61 -24L53 -28Z" fill={RED} stroke="none" />
        <circle cx="29" r="4" fill="white" />
        <circle cx="69" r="4" fill="white" />
      </g>
      <circle r="4" fill={INK} stroke="none" />
    </g>
  )
}
