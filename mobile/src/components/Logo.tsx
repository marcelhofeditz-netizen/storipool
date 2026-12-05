import Svg, { Circle, Path, Rect } from 'react-native-svg';

/** Selfpublishbot-Zeichen: das Buch mit Augen, schwarz auf weiß (wie das Favicon der Website). */
export function Logo({ size = 40 }: { size?: number }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 32 32">
      <Rect width="32" height="32" rx="6" fill="#FFFFFF" />
      <Rect x="8" y="6" width="16" height="21" rx="2" fill="none" stroke="#0A0A0A" strokeWidth="2" />
      <Path d="M12 6v21" stroke="#0A0A0A" strokeWidth="2" />
      <Circle cx="17" cy="14" r="1.6" fill="#0A0A0A" />
      <Circle cx="21" cy="14" r="1.6" fill="#0A0A0A" />
      <Path d="M16.5 19q2.5 2 5 0" stroke="#0A0A0A" strokeWidth="1.6" fill="none" />
    </Svg>
  );
}
