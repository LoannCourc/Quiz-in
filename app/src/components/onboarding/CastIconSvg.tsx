import Svg, { Path } from 'react-native-svg';

// Icône « cast » de Material Icons (Google, licence Apache 2.0), séparée en deux : l'écran avec son point, et les deux
// arcs qui clignotent. Chargé seulement par CastIcon (module natif).
const FRAME = 'M21 3H3c-1.1 0-2 .9-2 2v3h2V5h18v14h-7v2h7c1.1 0 2-.9 2-2V5c0-1.1-.9-2-2-2zM1 18v3h3c0-1.66-1.34-3-3-3z';
const ARCS = 'M1 14v2c2.76 0 5 2.24 5 5h2c0-3.87-3.13-7-7-7zm0-4v2c4.97 0 9 4.03 9 9h2c0-6.08-4.93-11-11-11z';

export function CastIconSvg({ size, color, part }: { size: number; color: string; part: 'frame' | 'arcs' }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill={color}>
      <Path d={part === 'frame' ? FRAME : ARCS} />
    </Svg>
  );
}
