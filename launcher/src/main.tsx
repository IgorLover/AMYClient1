import { ArrowRight, Box, CircleAlert, Gem, House, Image, Layers3, RefreshCw, Search, Upload, Users } from 'lucide-react';
import { useEffect, useRef, useState, type ChangeEvent } from 'react';
import { createRoot } from 'react-dom/client';
import { manifestUrl, readReleases, type Release } from './catalog';
import { Social } from './Social';
import './style.css';

type View = 'home' | 'versions' | 'branding' | 'social';
type CatalogStatus = 'loading' | 'ready' | 'error';

const dateFormat = new Intl.DateTimeFormat('pl-PL', { dateStyle: 'medium', timeZone: 'UTC' });
const navigation = [
  { id: 'home', label: 'Start', Icon: House },
  { id: 'versions', label: 'Wersje gry', Icon: Layers3 },
  { id: 'social', label: 'Znajomi', Icon: Users },
  { id: 'branding', label: 'Marka', Icon: Image },
] as const;

function stored(key: string) {
  try {
    return localStorage.getItem(key) ?? '';
  } catch {
    return '';
  }
}

function writeStored(key: string, value: string) {
  if (value) localStorage.setItem(key, value);
  else localStorage.removeItem(key);
}

function Brand({ src, className = '' }: { src: string; className?: string }) {
  const [failed, setFailed] = useState('');
  return src !== failed ? (
    <img className={className} src={src} alt="Logo AmyClient" onError={() => setFailed(src)} />
  ) : (
    <span className={`brand-mark ${className}`} aria-label="AmyClient">
      <Gem aria-hidden="true" />
    </span>
  );
}

function App() {
  const [view, setView] = useState<View>('home');
  const [releases, setReleases] = useState<Release[]>([]);
  const [status, setStatus] = useState<CatalogStatus>('loading');
  const [source, setSource] = useState('');
  const [error, setError] = useState('');
  const [query, setQuery] = useState('');
  const [favorite, setFavorite] = useState(() => stored('amyclient.favorite'));
  const [logo, setLogo] = useState(() => stored('amyclient.logo'));
  const [feedback, setFeedback] = useState('');
  const [logoFeedback, setLogoFeedback] = useState('');
  const request = useRef<AbortController | null>(null);
  const logoSrc = logo || '/branding/amyclient.png';

  async function loadCatalog() {
    request.current?.abort();
    const controller = new AbortController();
    request.current = controller;
    setStatus('loading');
    setError('');
    try {
      const response = await fetch(manifestUrl, {
        signal: AbortSignal.any([controller.signal, AbortSignal.timeout(8000)]),
      });
      if (!response.ok) throw new Error(`HTTP ${response.status}`);
      const entries = readReleases(await response.json());
      if (controller.signal.aborted) return;
      setReleases(entries);
      setSource('Oficjalny manifest Mojang');
      setStatus('ready');
    } catch {
      if (controller.signal.aborted) return;
      setStatus('error');
      setError('Nie udało się pobrać manifestu Mojang. Spróbuj ponownie albo wczytaj plik manifestu.');
    }
  }

  useEffect(() => {
    void loadCatalog();
    return () => request.current?.abort();
  }, []);

  async function importCatalog(event: ChangeEvent<HTMLInputElement>) {
    const file = event.currentTarget.files?.[0];
    event.currentTarget.value = '';
    if (!file) return;
    request.current?.abort();
    const controller = new AbortController();
    request.current = controller;
    setStatus('loading');
    setError('');
    try {
      if (file.size > 10 * 1024 * 1024) throw new Error('Plik manifestu przekracza 10 MB.');
      const entries = readReleases(JSON.parse(await file.text()));
      if (controller.signal.aborted) return;
      setReleases(entries);
      setSource('Manifest z pliku');
      setStatus('ready');
    } catch (failure) {
      if (controller.signal.aborted) return;
      setStatus('error');
      setError(failure instanceof SyntaxError ? 'Plik zawiera nieprawidłowy JSON.' : (failure as Error).message);
    }
  }

  async function importLogo(event: ChangeEvent<HTMLInputElement>) {
    const file = event.currentTarget.files?.[0];
    event.currentTarget.value = '';
    if (!file) return;
    if (!['image/png', 'image/webp', 'image/jpeg'].includes(file.type) || file.size > 2 * 1024 * 1024) {
      setLogoFeedback('Wybierz obraz PNG, WebP lub JPEG do 2 MB.');
      return;
    }
    const reader = new FileReader();
    reader.onerror = () => setLogoFeedback('Nie udało się odczytać obrazu.');
    reader.onload = async () => {
      const data = String(reader.result);
      try {
        const image = new window.Image();
        image.src = data;
        await image.decode();
      } catch {
        setLogoFeedback('Plik nie zawiera prawidłowego obrazu.');
        return;
      }
      saveLogo(data);
    };
    reader.readAsDataURL(file);
  }

  function saveLogo(value: string) {
    try {
      writeStored('amyclient.logo', value);
      setLogo(value);
      setLogoFeedback(value ? 'Logo zapisane.' : 'Przywrócono domyślny znak.');
    } catch {
      setLogoFeedback('Przeglądarka nie pozwoliła zapisać logo.');
    }
  }

  function selectVersion(id: string) {
    const value = favorite === id ? '' : id;
    try {
      writeStored('amyclient.favorite', value);
      setFavorite(value);
      setFeedback('');
    } catch {
      setFeedback('Przeglądarka nie pozwoliła zapisać wyboru.');
    }
  }

  const visible = releases.filter(release => release.id.includes(query.trim()));

  return (
    <div className="shell">
      <aside>
        <div className="identity"><Brand src={logoSrc} /><div><strong>AmyClient</strong><small>Minecraft Java Edition</small></div></div>
        <nav aria-label="Menu">
          {navigation.map(({ id, label, Icon }) => (
            <button key={id} aria-current={view === id ? 'page' : undefined} onClick={() => setView(id)}>
              <Icon size={18} aria-hidden="true" />{label}
            </button>
          ))}
        </nav>
        <div className="version">AmyClient 3.0</div>
      </aside>

      <main>
        {view === 'home' && <>
          <section className="hero">
            <div className="hero-copy">
              <h1>Amy<span>Client</span></h1>
              <p>Katalog wydań Minecraft Java Edition.</p>
              <button className="primary" onClick={() => setView('versions')}>Przeglądaj wersje <ArrowRight size={18} aria-hidden="true" /></button>
            </div>
            <Brand className="hero-logo" src={logoSrc} />
          </section>
          <div className="overview">
            <section className="panel"><Box size={20} aria-hidden="true" /><h2>Najnowsze wydanie</h2><p>{releases[0]?.id ?? (status === 'loading' ? 'Pobieranie…' : 'Brak danych katalogu')}</p></section>
            <section className="panel"><Layers3 size={20} aria-hidden="true" /><h2>Wybrana wersja</h2><p>{favorite || 'Wybierz w katalogu'}</p></section>
          </div>
        </>}

        {view === 'versions' && <>
          <h1>Wersje gry</h1>
          <div className="toolbar">
            <label className="search"><Search size={17} aria-hidden="true" /><input aria-label="Szukaj wersji" placeholder="Szukaj wersji" value={query} onChange={event => setQuery(event.target.value)} /></label>
            <button onClick={() => void loadCatalog()}><RefreshCw size={16} aria-hidden="true" /> Odśwież</button>
            <label className="button"><Upload size={16} aria-hidden="true" /> Wczytaj manifest<input type="file" accept=".json,application/json" onChange={event => void importCatalog(event)} /></label>
          </div>
          {status === 'loading' && <p role="status">Ładowanie katalogu…</p>}
          {error && <div className="error" role="alert"><CircleAlert size={18} aria-hidden="true" />{error}</div>}
          {feedback && <p role="alert">{feedback}</p>}
          {source && <p className="source">{source} · {releases.length} wydań</p>}
          {source && visible.length === 0 && <p>Brak wersji pasujących do wyszukiwania.</p>}
          {!!visible.length && <ul className="releases">{visible.map(release => (
            <li key={release.id}>
              <div><strong>{release.id}</strong><small>{dateFormat.format(new Date(release.releaseTime))}</small></div>
              <button aria-label={`Wybierz wersję ${release.id}`} aria-pressed={favorite === release.id} onClick={() => selectVersion(release.id)}>
                {favorite === release.id ? 'Wybrano' : 'Wybierz'}
              </button>
            </li>
          ))}</ul>}
        </>}

        {view === 'social' && <Social />}

        {view === 'branding' && <>
          <h1>Logo AmyClient</h1>
          <section className="panel branding">
            <Brand className="preview-logo" src={logoSrc} />
            <p>PNG, WebP lub JPEG do 2 MB.</p>
            <div className="toolbar">
              <label className="button primary"><Upload size={16} aria-hidden="true" /> Wczytaj logo<input type="file" accept="image/png,image/webp,image/jpeg" onChange={event => void importLogo(event)} /></label>
              {logo && <button onClick={() => saveLogo('')}>Przywróć domyślne</button>}
            </div>
            {logoFeedback && <p role="status">{logoFeedback}</p>}
          </section>
        </>}
      </main>
    </div>
  );
}

createRoot(document.getElementById('root')!).render(<App />);
