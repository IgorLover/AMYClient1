import { useCallback, useEffect, useRef, useState, type FormEvent } from 'react';

type Profile = { code: string; name: string };
type Friend = Profile & { status: 'friend' | 'incoming' | 'outgoing' };
type Invitation = { sender: string; name: string; label: string; address: string; expires: number };
type SocialState = { profile: Profile | null; friends: Friend[]; invitations: Invitation[]; blocked: Profile[] };

async function call<T>(path = '', body?: object): Promise<T> {
  const response = await fetch(`/api/social${path}`, {
    method: body ? 'POST' : 'GET',
    headers: body ? { 'Content-Type': 'application/json', 'X-AmyClient': 'social' } : undefined,
    body: body ? JSON.stringify(body) : undefined,
    signal: AbortSignal.timeout(8_000),
  });
  if (!response.ok) {
    const error = await response.json().catch(() => null);
    throw new Error(error?.message || 'Usługa znajomych jest chwilowo niedostępna. Spróbuj ponownie.');
  }
  if (response.status === 204) return undefined as T;
  return response.json();
}

export function Social() {
  const [data, setData] = useState<SocialState>();
  const [error, setError] = useState('');
  const [note, setNote] = useState('');
  const [pending, setPending] = useState(false);
  const [inviteFriend, setInviteFriend] = useState<Friend>();
  const refreshId = useRef(0);

  const refresh = useCallback(async () => {
    const id = ++refreshId.current;
    try {
      const next = await call<SocialState>();
      if (id === refreshId.current) setData(next);
    } catch {
      if (id === refreshId.current) setError('Brak połączenia z usługą znajomych.');
    }
  }, []);

  useEffect(() => {
    void refresh();
    const interval = window.setInterval(() => {
      if (document.visibilityState === 'visible') void refresh();
    }, 15_000);
    return () => {
      ++refreshId.current;
      window.clearInterval(interval);
    };
  }, [refresh]);

  async function mutate(path: string, body: object, message: string) {
    setPending(true);
    setError('');
    setNote('');
    try {
      await call(path, body);
      await refresh();
      setNote(message);
      return true;
    } catch (failure) {
      setError(failure instanceof Error ? failure.message : 'Spróbuj ponownie.');
      return false;
    } finally {
      setPending(false);
    }
  }

  async function submit(event: FormEvent<HTMLFormElement>, path: string, fixed: object, message: string) {
    event.preventDefault();
    const form = event.currentTarget;
    const values = Object.fromEntries(new FormData(form));
    if (await mutate(path, { ...values, ...fixed }, message)) {
      form.reset();
      if (path === '/action' && 'action' in fixed && fixed.action === 'invite') setInviteFriend(undefined);
    }
  }

  async function copy(value: string, message: string) {
    setError('');
    setNote('');
    try {
      await navigator.clipboard.writeText(value);
      setNote(message);
    } catch {
      setError('Automatyczne kopiowanie niedostępne. Zaznacz i skopiuj tekst ręcznie.');
    }
  }

  return <>
    <div className="social-heading">
      <h1>Znajomi</h1>
      <button disabled={pending} onClick={() => { setError(''); void refresh(); }}>Odśwież</button>
    </div>
    {error && <p className="error" role="alert">{error}</p>}
    {note && <p role="status">{note}</p>}
    {!data && !error && <p role="status">Ładowanie znajomych…</p>}
    {data && !data.profile && <section className="panel">
      <h2>Utwórz profil znajomych</h2>
      <p>Wybierz pseudonim. Profil będzie zapisany w tej przeglądarce.</p>
      <form className="social-form" onSubmit={event => void submit(event, '/profile', {}, 'Profil utworzony.')}>
        <label>Pseudonim<input name="name" required minLength={3} maxLength={24} /></label>
        <button className="primary" disabled={pending}>Utwórz profil</button>
      </form>
    </section>}
    {data?.profile && <>
      <div className="overview social-overview">
        <section className="panel">
          <h2>Twój kod znajomego</h2>
          <p>Udostępnij kod osobie, którą chcesz dodać.</p>
          <div className="social-actions">
            <code>{data.profile.code}</code>
            <button onClick={() => void copy(data.profile!.code, 'Kod skopiowany.')}>Kopiuj kod</button>
          </div>
        </section>
        <section className="panel">
          <h2>Dodaj znajomego</h2>
          <form className="social-form" onSubmit={event => void submit(event, '/action', { action: 'request' }, 'Prośba wysłana.')}>
            <label>Kod znajomego<input name="target" required pattern="[a-f0-9]{16}" autoComplete="off" spellCheck={false} /></label>
            <button className="primary" disabled={pending}>Wyślij prośbę</button>
          </form>
        </section>
      </div>
      <section className="social-list">
        <h2>Lista znajomych i prośby</h2>
        {!data.friends.length && <p>Brak znajomych i próśb.</p>}
        <ul className="releases">
          {data.friends.map(friend => <li key={friend.code}>
            <div><strong>{friend.name}</strong><small>{friend.status === 'incoming' ? 'Przychodząca prośba' : friend.status === 'outgoing' ? 'Oczekuje na akceptację' : 'Znajomy'}</small></div>
            <div className="social-actions">
              {friend.status === 'incoming' && <button disabled={pending} onClick={() => void mutate('/action', { action: 'accept', target: friend.code }, 'Znajomy dodany.')}>Akceptuj</button>}
              {friend.status === 'friend' && <button onClick={() => setInviteFriend(friend)}>Zaproś do świata</button>}
              <button disabled={pending} onClick={() => {
                if (inviteFriend?.code === friend.code) setInviteFriend(undefined);
                void mutate('/action', { action: 'remove', target: friend.code }, 'Pozycja usunięta.');
              }}>{friend.status === 'incoming' ? 'Odrzuć' : friend.status === 'outgoing' ? 'Anuluj' : 'Usuń'}</button>
              <button disabled={pending} onClick={() => {
                if (inviteFriend?.code === friend.code) setInviteFriend(undefined);
                void mutate('/action', { action: 'block', target: friend.code }, 'Gracz zablokowany.');
              }}>Zablokuj</button>
            </div>
          </li>)}
        </ul>
      </section>
      {!!data.blocked.length && <section className="social-list">
        <h2>Zablokowani gracze</h2>
        <ul className="releases">{data.blocked.map(player => <li key={player.code}>
          <strong>{player.name}</strong>
          <button disabled={pending} onClick={() => void mutate('/action', { action: 'unblock', target: player.code }, 'Gracz odblokowany.')}>Odblokuj</button>
        </li>)}</ul>
      </section>}
      {inviteFriend && <section className="panel">
        <h2>Zaproś gracza {inviteFriend.name}</h2>
        <p>Podaj domenę internetowego serwera Minecraft Java, na którym działa Twój świat.</p>
        <form className="social-form" onSubmit={event => void submit(event, '/action', { action: 'invite', target: inviteFriend.code }, 'Zaproszenie wysłane na 30 minut.')}>
          <label>Nazwa świata<input name="label" required maxLength={48} /></label>
          <label>Adres serwera<input name="address" required maxLength={259} placeholder="play.twoj-serwer.pl" autoComplete="off" spellCheck={false} /></label>
          <button className="primary" disabled={pending}>Wyślij zaproszenie</button>
          <button type="button" onClick={() => setInviteFriend(undefined)}>Zamknij</button>
        </form>
      </section>}
      <section className="social-list">
        <h2>Zaproszenia do gry</h2>
        {!data.invitations.length && <p>Brak aktywnych zaproszeń.</p>}
        <ul className="releases">
          {data.invitations.map(invite => <li key={invite.sender}>
            <div><strong>{invite.label}</strong><small>Od {invite.name} · {invite.address}</small></div>
            <div className="social-actions">
              <button onClick={() => void copy(invite.address, 'Adres skopiowany. Wklej go w Minecraft w trybie wieloosobowym.')}>Kopiuj adres gry</button>
              <button disabled={pending} onClick={() => void mutate('/action', { action: 'dismiss', target: invite.sender }, 'Zaproszenie odrzucone.')}>Odrzuć</button>
            </div>
          </li>)}
        </ul>
      </section>
    </>}
  </>;
}
