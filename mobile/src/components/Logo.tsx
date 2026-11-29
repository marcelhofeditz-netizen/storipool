import Svg, { Circle, Path, Rect } from 'react-native-svg';

/** Selfpublishbot-Zeichen: das Zauberbuch mit Bernsteinaugen (wie das Favicon der Website). */
export function Logo({ size = 40 }: { size?: number }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 32 32">
      <Rect width="32" height="32" rx="6" fill="#15131F" />
      <Rect x="8" y="6" width="16" height="21" rx="2" fill="none" stroke="#F2B544" strokeWidth="2" />
      <Path d="M12 6v21" stroke="#F2B544" strokeWidth="2" />
      <Circle cx="17" cy="14" r="1.6" fill="#F2B544" />
      <Circle cx="21" cy="14" r="1.6" fill="#F2B544" />
      <Path d="M16.5 19q2.5 2 5 0" stroke="#F2B544" strokeWidth="1.6" fill="none" />
    </Svg>
  );
}
