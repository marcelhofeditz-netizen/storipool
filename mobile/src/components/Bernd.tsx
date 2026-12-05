import { Image, type ImageStyle, type StyleProp } from 'react-native';

// Bernd, der Bücherwurm (Runway-Bild von der Website, freigestellt)
const BILD = require('../../assets/bernd.png');

export function Bernd({ breite = 220, style }: { breite?: number; style?: StyleProp<ImageStyle> }) {
  return <Image source={BILD} style={[{ width: breite, height: breite * (395 / 720) }, style]} resizeMode="contain" accessibilityLabel="Bernd, der Bücherwurm" />;
}
