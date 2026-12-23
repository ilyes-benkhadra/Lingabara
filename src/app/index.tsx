import { Redirect } from 'expo-router';
import { useApp } from '../state/store';

export default function Index() {
  const started = useApp((s) => !!s.lang);
  return <Redirect href={started ? '/parcours' : '/bienvenue'} />;
}
