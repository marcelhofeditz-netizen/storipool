// Weg-Leiste des Selfpublishbots in der App (Stand vom Server; Beträge nur in der Web-App).
import { router } from 'expo-router';
import { wegLaden } from '../lib/api';
import { WegLeiste } from './WegLeiste';

const ZIEL: Record<string, string> = { chat: '/', buecher: '/buecher', werkstatt: '/werkstatt' };

export function MeinWeg({ hier }: { hier?: string }) {
  return (
    <WegLeiste laden={wegLaden} hier={hier} akzent="#E05BD0"
      gehe={(st) => { if (st.tab && ZIEL[st.tab]) router.push(ZIEL[st.tab] as never); else if (st.frage) router.push({ pathname: '/', params: { frage: st.frage } } as never); }} />
  );
}
