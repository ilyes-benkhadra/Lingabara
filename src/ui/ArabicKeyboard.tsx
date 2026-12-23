import { useState } from 'react';
import { Platform, View } from 'react-native';
import { Link, Notice } from './kit';
import { T } from './Text';

const IPHONE = [
  'Ouvre Réglages, Général, Clavier, puis Claviers.',
  'Touche « Ajouter un clavier » et choisis Arabe.',
  'Reviens ici. Garde le doigt sur le globe, en bas du clavier, et choisis العربية.',
];
const ANDROID = [
  'Touche une case où tu écris, puis la roue dentée au-dessus du clavier.',
  'Ouvre Langues, touche « Ajouter un clavier » et choisis Arabe.',
  "Reviens ici. Garde le doigt sur la barre d'espace et choisis العربية.",
];

/** L'arabe s'écrit avec le clavier du téléphone, qu'il faut souvent ajouter une fois dans les réglages. */
export function ArabicKeyboard() {
  const [open, setOpen] = useState(false);
  const steps = Platform.OS === 'ios' ? IPHONE : ANDROID;
  return (
    <>
      <Link label="Pas de clavier arabe ?" onPress={() => setOpen(true)} />
      <Notice open={open} title="Ajouter le clavier arabe" close="J'ai compris" onClose={() => setOpen(false)}>
        {steps.map((x, i) => (
          <View key={x} style={{ flexDirection: 'row', gap: 10 }}>
            <T look="h2" style={{ minWidth: 14 }}>{String(i + 1)}</T>
            <T style={{ flex: 1 }}>{x}</T>
          </View>
        ))}
        {Platform.OS !== 'ios' && <T look="small">{"Les noms changent un peu selon la marque. Si tu ne trouves pas, cherche « langues du clavier » dans les réglages du téléphone."}</T>}
        <T look="small">{"Garde le doigt sur ا pour écrire أ ou إ ou آ. L'app accepte aussi un simple ا."}</T>
      </Notice>
    </>
  );
}
