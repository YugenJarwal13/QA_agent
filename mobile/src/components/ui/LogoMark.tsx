import Svg, { Path, Rect } from 'react-native-svg';

/** Vector version of the app icon: viewfinder corners framing a check mark. */
export function LogoMark({ size = 40, tile = true }: { size?: number; tile?: boolean }) {
  const corner = '#8191FF';
  return (
    <Svg width={size} height={size} viewBox="0 0 100 100" accessibilityLabel="QA Agent">
      {tile ? <Rect x={0} y={0} width={100} height={100} rx={24} fill="#151A26" /> : null}
      <Path
        d="M20 31.5V20h11.5M68.5 20H80v11.5M80 68.5V80H68.5M31.5 80H20V68.5"
        stroke={corner}
        strokeWidth={5.2}
        strokeLinecap="round"
        strokeLinejoin="round"
        fill="none"
      />
      <Path
        d="M36.5 50.5l10 9.5 18.5-19.5"
        stroke="#FFFFFF"
        strokeWidth={6.6}
        strokeLinecap="round"
        strokeLinejoin="round"
        fill="none"
      />
    </Svg>
  );
}
