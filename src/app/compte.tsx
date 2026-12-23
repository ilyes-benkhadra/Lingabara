import { useLocalSearchParams, useRouter } from 'expo-router';
import { useState } from 'react';
import { Pressable, View } from 'react-native';
import { play } from '../audio/sounds';
import { useL } from '../i18n';
import { getState } from '../state/store';
import { PASSWORD_MIN, PSEUDO } from '../sync/api';
import { message } from '../sync/messages';
import { recover, signIn, signUp } from '../sync/sync';
import { Icon } from '../ui/Icon';
import { Btn, Choice, Field, IconBtn, Link, Panel, Screen } from '../ui/kit';
import { T } from '../ui/Text';
import { C } from '../ui/theme';

type Mode = 'entrer' | 'creer' | 'code';

export default function AccountScreen() {
  const L = useL();
  const router = useRouter();
  const params = useLocalSearchParams<{ mode?: string }>();
  const [mode, setMode] = useState<Mode>(params.mode === 'creer' ? 'creer' : 'entrer');
  const [pseudo, setPseudo] = useState('');
  const [password, setPassword] = useState('');
  const [secret, setSecret] = useState('');
  const [age, setAge] = useState<'' | 'oui' | 'non'>('');
  const [parent, setParent] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [code, setCode] = useState<string | null>(null);
  const [noted, setNoted] = useState(false);

  const done = () => router.replace(getState().lang ? '/profil' : '/bienvenue');
  const id = pseudo.trim().toLowerCase();
  const pseudoOk = PSEUDO.test(id);
  const young = age === 'non';
  const ready = pseudoOk && password.length >= PASSWORD_MIN && (mode === 'entrer' || (mode === 'code' ? secret.trim().length >= 16 : age !== '' && (!young || parent)));

  const submit = async () => {
    if (!ready || busy) return;
    setBusy(true);
    setError(null);
    try {
      if (mode === 'entrer') { await signIn(id, password); play('step'); done(); return; }
      const c = mode === 'creer'
        ? await signUp({ pseudo: id, password, under15: young, parentOk: parent })
        : await recover({ pseudo: id, code: secret, password });
      play('step');
      setCode(c);
    } catch (e) { setError(message(e, L)); } finally { setBusy(false); }
  };

  if (code) {
    return (
      <Screen footer={<Btn testID="code-note" kind="next" label={L('Continuer', 'Continue')} disabled={!noted} onPress={done} />}>
        <T look="title">{L('Note ce code de secours', 'Write down this recovery code')}</T>
        <T look="lead">{L(
          "C'est le seul moyen de retrouver ton compte si tu oublies ton mot de passe, puisqu'on ne te demande pas d'adresse e-mail. Il ne sera plus jamais affiché.",
          'It is the only way back into your account if you forget your password, since we do not ask for an email. It will never be shown again.')}</T>
        <Panel color={C.yuzuSoft} edge={C.yuzu}><T look="title" center selectable testID="code">{code}</T></Panel>
        <T>{L('Écris-le sur papier ou fais une capture d\'écran.', 'Write it on paper or take a screenshot.')}</T>
        <Tick on={noted} label={L("C'est noté", 'I wrote it down')} onPress={() => setNoted(!noted)} testID="noter" />
      </Screen>
    );
  }

  const title = { entrer: L('Retrouver mon compte', 'Sign in'), creer: L('Créer un compte', 'Create an account'), code: L('Mot de passe oublié', 'Forgotten password') }[mode];
  return (
    <Screen header={<IconBtn icon="back" label={L('Retour', 'Back')} onPress={() => (router.canGoBack() ? router.back() : done())} />}
      footer={<Btn testID="valider-compte" kind="next" disabled={!ready || busy} onPress={submit}
        label={busy ? L('Un instant…', 'One moment…') : { entrer: L('Me connecter', 'Sign in'), creer: L('Créer mon compte', 'Create my account'), code: L('Changer le mot de passe', 'Change my password') }[mode]} />}>
      <T look="title">{title}</T>
      {mode === 'creer' && <T>{L('Pour retrouver ta progression sur un autre téléphone et ajouter des amis.', 'To find your progress on another phone and add friends.')}</T>}

      <Field testID="pseudo" label={L('Pseudo', 'Nickname')} value={pseudo} onChangeText={setPseudo} autoCapitalize="none" autoCorrect={false} autoComplete="username" maxLength={20}
        error={pseudo && !pseudoOk && pseudo.length >= 3 ? L('Lettres sans accent, chiffres, tiret ou tiret bas, sans espace.', 'Letters without accents, digits, dash or underscore, no spaces.') : undefined}
        help={mode === 'creer' ? L("Pas ton vrai nom : tes amis te chercheront avec ce pseudo.", 'Not your real name: friends will look you up with this nickname.') : undefined} />
      {mode === 'code' && <Field testID="secours" label={L('Code de secours', 'Recovery code')} value={secret} onChangeText={setSecret} autoCapitalize="characters" autoCorrect={false} placeholder="XXXX-XXXX-XXXX-XXXX" />}
      <Field testID="mot-de-passe" label={mode === 'code' ? L('Nouveau mot de passe', 'New password') : L('Mot de passe', 'Password')} value={password} onChangeText={setPassword} secureTextEntry autoCapitalize="none"
        autoComplete={mode === 'entrer' ? 'current-password' : 'new-password'} onSubmitEditing={submit}
        help={mode === 'entrer' ? undefined : L(`${PASSWORD_MIN} caractères ou plus. Trois mots au hasard font un bon mot de passe.`, `${PASSWORD_MIN} characters or more. Three random words make a good password.`)} />

      {mode === 'creer' && (
        <View style={{ gap: 10 }}>
          <T look="label" color={C.ink}>{L('As-tu 15 ans ou plus ?', 'Are you 15 or older?')}</T>
          <Choice options={[{ v: 'oui', label: L('Oui', 'Yes') }, { v: 'non', label: L('Non', 'No') }]} value={age} onChange={(v) => { setAge(v as 'oui' | 'non'); setParent(false); }} />
          {young && (
            <Panel color={C.mist}>
              <T>{L(
                "Demande à un parent de lire ceci avec toi. Le compte garde un pseudo, la progression et la liste d'amis. Pas de nom, pas d'e-mail, pas de photo, pas de messagerie. Les amis acceptés voient les langues, le niveau et la régularité. Le compte se supprime à tout moment depuis le profil.",
                'Ask a parent to read this with you. The account stores a nickname, your progress and your friends list. No name, no email, no photo, no messaging. Accepted friends see languages, level and streak. The account can be deleted at any time from the profile.')}</T>
              <Tick testID="accord-parent" on={parent} label={L("Je suis son parent ou responsable, et je suis d'accord", 'I am their parent or guardian, and I agree')} onPress={() => setParent(!parent)} />
            </Panel>
          )}
        </View>
      )}
      {error && <Panel color={C.coral}><T color={C.coralInk} accessibilityLiveRegion="assertive" testID="erreur-compte">{error}</T></Panel>}

      <View>
        {mode !== 'creer' && <Link label={L('Créer un compte', 'Create an account')} onPress={() => { setMode('creer'); setError(null); }} />}
        {mode !== 'entrer' && <Link label={L("J'ai déjà un compte", 'I already have an account')} onPress={() => { setMode('entrer'); setError(null); }} />}
        {mode === 'entrer' && <Link label={L('Mot de passe oublié', 'Forgotten password')} onPress={() => { setMode('code'); setError(null); }} />}
        <Link label={L('Ce que l\'app garde sur toi', 'What the app stores about you')} onPress={() => router.push('/confidentialite')} />
      </View>
    </Screen>
  );
}

function Tick({ on, label, onPress, testID }: { on: boolean; label: string; onPress: () => void; testID?: string }) {
  return (
    <Pressable testID={testID} accessibilityRole="checkbox" accessibilityState={{ checked: on }} onPress={() => { play('tap'); onPress(); }} style={{ flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 52 }}>
      <View style={{ width: 32, height: 32, borderRadius: 10, borderWidth: 2, borderColor: on ? C.leafEdge : C.blueEdge, backgroundColor: on ? C.leaf : C.white, alignItems: 'center', justifyContent: 'center' }}>
        {on && <Icon name="check" size={20} color={C.leafInk} />}
      </View>
      <T style={{ flex: 1 }}>{label}</T>
    </Pressable>
  );
}
