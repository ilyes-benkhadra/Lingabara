import { useFocusEffect, useRouter } from 'expo-router';
import { useCallback, useState } from 'react';
import { ActivityIndicator, View } from 'react-native';
import { play } from '../../audio/sounds';
import { summarize, type Summary } from '../../engine/progress';
import { LANG_NAMES, levelName, minutes, useBase, useL } from '../../i18n';
import { now, useApp } from '../../state/store';
import * as api from '../../sync/api';
import { message } from '../../sync/messages';
import { useAccount } from '../../sync/sync';
import { Icon } from '../../ui/Icon';
import { Btn, Confirm, Field, Link, Panel, Screen } from '../../ui/kit';
import { Moka } from '../../ui/Moka';
import { T } from '../../ui/Text';
import { C } from '../../ui/theme';

export default function Friends() {
  const L = useL();
  const router = useRouter();
  const { pseudo } = useAccount();
  const state = useApp((s) => s);
  const [list, setList] = useState<api.Friend[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [name, setName] = useState('');
  const [sent, setSent] = useState<{ ok: boolean; text: string } | null>(null);
  const [busy, setBusy] = useState(false);
  const [leaving, setLeaving] = useState<api.Friend | null>(null);

  const load = useCallback(async () => {
    try { setList(await api.listFriends()); setError(null); } catch (e) { setError(message(e, L)); }
  }, [L]);
  useFocusEffect(useCallback(() => {
    if (!pseudo) { setList(null); return; }
    let on = true;
    api.listFriends().then((f) => { if (on) { setList(f); setError(null); } }, (e) => { if (on) setError(message(e, L)); });
    return () => { on = false; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pseudo]));

  if (!pseudo) {
    return (
      <Screen edges={['top']} center>
        <View style={{ alignItems: 'center' }}><Moka pose="assis" width={190} /></View>
        <T look="title" center>{L('Apprendre à plusieurs', 'Learn together')}</T>
        <T look="lead" center>{L(
          'Avec un compte, tu vois la progression de tes amis et ils voient la tienne. Un pseudo suffit : pas de nom, pas d\'adresse e-mail.',
          'With an account you can see how your friends are doing, and they can see you. A nickname is enough: no name, no email.')}</T>
        <Btn testID="creer-compte" kind="next" label={L('Créer un compte', 'Create an account')} onPress={() => router.push('/compte?mode=creer')} />
        <Btn kind="plain" label={L("J'ai déjà un compte", 'I already have an account')} onPress={() => router.push('/compte')} />
      </Screen>
    );
  }

  const act = async (f: () => Promise<unknown>) => { setBusy(true); try { await f(); await load(); } catch (e) { setError(message(e, L)); } finally { setBusy(false); } };
  const ask = async () => {
    const p = name.trim().toLowerCase();
    setBusy(true);
    try {
      if (!api.PSEUDO.test(p)) throw new api.Failure('introuvable');
      const r = await api.askFriend(p) as string;
      if (r === 'introuvable' || r === 'toi_meme') throw new api.Failure(r);
      setSent({ ok: true, text: r === 'acceptee' ? L(`${p} est maintenant dans tes amis.`, `${p} is now your friend.`) : r === 'deja_ami' ? L(`${p} est déjà dans tes amis.`, `${p} is already your friend.`)
        : r === 'deja_envoyee' ? L(`Ta demande à ${p} attend une réponse.`, `Your request to ${p} is waiting for an answer.`) : L(`Demande envoyée à ${p}.`, `Request sent to ${p}.`) });
      play('step');
      setName('');
      await load();
    } catch (e) { setSent({ ok: false, text: message(e, L) }); } finally { setBusy(false); }
  };

  const incoming = list?.filter((f) => f.state === 'recue') ?? [];
  const friends = list?.filter((f) => f.state === 'ami') ?? [];
  const waiting = list?.filter((f) => f.state === 'envoyee') ?? [];
  return (
    <Screen edges={['top']}>
      <T look="title" accessibilityRole="header">{L('Amis', 'Friends')}</T>

      {incoming.map((f) => (
        <Panel key={f.id} color={C.yuzuSoft} edge={C.yuzu}>
          <T look="h2">{L(`${f.pseudo} veut être ton ami`, `${f.pseudo} wants to be friends`)}</T>
          <T look="small" color={C.ink}>{L('Accepte seulement si tu sais qui c\'est. Cette personne verra tes langues, ton niveau et ta régularité.', 'Only accept if you know who this is. They will see your languages, your level and your streak.')}</T>
          <View style={{ flexDirection: 'row', gap: 10 }}>
            <Btn testID={`refuser-${f.pseudo}`} style={{ flex: 1 }} kind="plain" disabled={busy} label={L('Refuser', 'Decline')} onPress={() => act(() => api.answerFriend(f.id, false))} />
            <Btn testID={`accepter-${f.pseudo}`} style={{ flex: 1 }} disabled={busy} label={L('Accepter', 'Accept')} onPress={() => { play('step'); act(() => api.answerFriend(f.id, true)); }} />
          </View>
        </Panel>
      ))}

      <View style={{ gap: 12 }}>
        <Field testID="pseudo-ami" label={L("Ajouter quelqu'un par son pseudo", 'Add someone by nickname')} value={name} onChangeText={(t) => { setName(t); setSent(null); }} autoCapitalize="none" autoCorrect={false}
          placeholder={L('son pseudo exact', 'their exact nickname')} onSubmitEditing={ask} error={sent && !sent.ok ? sent.text : undefined} help={sent?.ok ? sent.text : undefined} />
        <Btn testID="envoyer-demande" label={L('Envoyer la demande', 'Send the request')} disabled={!name.trim() || busy} onPress={ask} />
      </View>

      {error && <Panel color={C.coral}><T color={C.coralInk}>{error}</T><Link label={L('Réessayer', 'Try again')} color={C.coralInk} onPress={load} /></Panel>}
      {!list && !error && <ActivityIndicator color={C.deep} />}

      {friends.map((f) => (
        <Person key={f.id} name={f.pseudo} summary={f.summary} testID={`ami-${f.pseudo}`}>
          <Link label={L('Retirer', 'Remove')} color={C.soft} onPress={() => setLeaving(f)} />
        </Person>
      ))}
      {list && !friends.length && !incoming.length && <T color={C.soft}>{L(`Personne pour l'instant. Ton pseudo est ${pseudo} : donne-le à tes amis.`, `Nobody yet. Your nickname is ${pseudo}: share it with your friends.`)}</T>}

      <Person name={L(`${pseudo} (toi)`, `${pseudo} (you)`)} summary={summarize(state, now())} me />

      {waiting.length > 0 && (
        <View style={{ gap: 4 }}>
          <T look="h2">{L('Demandes envoyées', 'Requests sent')}</T>
          {waiting.map((f) => (
            <View key={f.id} style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
              <T style={{ flex: 1 }}>{f.pseudo}</T>
              <Link label={L('Annuler', 'Cancel')} color={C.soft} onPress={() => act(() => api.removeFriend(f.id))} />
            </View>
          ))}
        </View>
      )}
      <Confirm open={!!leaving} danger title={L(`Retirer ${leaving?.pseudo} ?`, `Remove ${leaving?.pseudo}?`)} text={L('Vous ne verrez plus vos progressions. Aucun message ne lui est envoyé.', 'You will no longer see each other\'s progress. They are not notified.')}
        yes={L('Retirer', 'Remove')} no={L('Garder', 'Keep')} onNo={() => setLeaving(null)} onYes={() => { const f = leaving!; setLeaving(null); act(() => api.removeFriend(f.id)); }} />
    </Screen>
  );
}

function Person({ name, summary, me, children, testID }: { name: string; summary: Summary | null; me?: boolean; children?: React.ReactNode; testID?: string }) {
  const L = useL();
  const base = useBase();
  return (
    <Panel color={me ? C.mist : C.white}>
      <View testID={testID} style={{ gap: 10 }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
          <T look="h2" style={{ flex: 1 }}>{name}</T>
          <Icon name="flame" size={24} fill={summary?.streak ? C.yuzu : C.white} />
          <T look="label" color={C.ink} accessibilityLabel={L(`${summary?.streak ?? 0} jour${(summary?.streak ?? 0) > 1 ? 's' : ''} d'affilée`, `${summary?.streak ?? 0} day${summary?.streak === 1 ? '' : 's'} in a row`)}>{String(summary?.streak ?? 0)}</T>
        </View>
        {summary?.courses.length ? summary.courses.map((c) => (
          <View key={c.lang} style={{ flexDirection: 'row', justifyContent: 'space-between', gap: 10, flexWrap: 'wrap' }}>
            <T>{`${LANG_NAMES[c.lang][base]}, ${levelName(c.level, base)}`}</T>
            <T color={C.soft}>{L(`${c.lessons} leçon${c.lessons > 1 ? 's' : ''}, ${c.words} mot${c.words > 1 ? 's' : ''}`, `${c.lessons} lesson${c.lessons === 1 ? '' : 's'}, ${c.words} word${c.words === 1 ? '' : 's'}`)}</T>
          </View>
        )) : <T color={C.soft}>{L("N'a pas encore commencé", 'Has not started yet')}</T>}
        {!!summary?.week && <T look="small">{L(`${minutes(summary.week, base)} ces sept derniers jours`, `${minutes(summary.week, base)} in the last seven days`)}</T>}
        {children}
      </View>
    </Panel>
  );
}
