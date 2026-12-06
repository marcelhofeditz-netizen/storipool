import { Image } from 'react-native';

/** Zeichen der App: flache Chrom-Figur mit leuchtenden Augen (Design 12/2026), Datei assets/figur.png. */
export function Logo({ size = 40 }: { size?: number }) {
  return <Image source={require('../../assets/figur.png')} style={{ width: size, height: size }} resizeMode="contain" />;
}
