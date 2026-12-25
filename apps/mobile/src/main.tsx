import { useCallback, useEffect, useMemo, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import {
  DAY_LABELS_TR,
  getTurkishDayOfWeek,
  LEGAL_DOCUMENTS,
  SPECIAL_DAYS,
  THEME_LIST,
  createDefaultSnapshot,
  generateId,
  type BoardSnapshot,
  type ThemeId,
} from '@silvia/shared';
import './style.css';

type Tab = 'Ekranlar' | 'Duyurular' | 'Yemek' | 'Görünüm' | 'Bilgi';

interface RemoteDevice {
  device_id: string;
  name: string;
  status: string;
  version?: number;
  resolution?: string;
  active_theme?: string;
  last_seen?: string;
}

interface RemoteCommand {
  id: string | number;
  command: string;
  target_device_id?: string | null;
  status: string;
  result?: string;
  created_at?: string;
}

const KEY_CFG = 'silvia-mobile-supabase-cfg';
const KEY_DRAFT = 'silvia-mobile-draft';

interface SavedCfg {
  url: string;
  anonKey: string;
  schoolId: string;
}

function loadCfg(): SavedCfg {
  try {
    const raw = localStorage.getItem(KEY_CFG);
    if (raw) {
      const p = JSON.parse(raw) as Partial<SavedCfg>;
      return { url: p.url ?? '', anonKey: p.anonKey ?? '', schoolId: p.schoolId || 'dfl-main' };
    }
  } catch {}
  return { url: '', anonKey: '', schoolId: 'dfl-main' };
}

function loadDraft(): BoardSnapshot {
  try {
    const s = localStorage.getItem(KEY_DRAFT);
    return s ? (JSON.parse(s) as BoardSnapshot) : createDefaultSnapshot();
  } catch {
    return createDefaultSnapshot();
  }
}

function App() {
  const [cfg, setCfg] = useState<SavedCfg>(loadCfg);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [authError, setAuthError] = useState('');
  const [authBusy, setAuthBusy] = useState(false);
  const [signedIn, setSignedIn] = useState(false);
  const [client, setClient] = useState<SupabaseClient | null>(null);

  const [tab, setTab] = useState<Tab>('Ekranlar');
  const [snapshot, setSnapshot] = useState<BoardSnapshot>(loadDraft);
  const [devices, setDevices] = useState<RemoteDevice[]>([]);
  const [commands, setCommands] = useState<RemoteCommand[]>([]);
  const [notice, setNotice] = useState('');

  const [annTitle, setAnnTitle] = useState('');
  const [annBody, setAnnBody] = useState('');
  const [testMsg, setTestMsg] = useState('');
  const todayDay = useMemo(() => getTurkishDayOfWeek(), []);
  const [lunchText, setLunchText] = useState('');
  const [lunchCal, setLunchCal] = useState('800');

  const notify = (msg: string) => {
    setNotice(msg);
    setTimeout(() => setNotice((p) => (p === msg ? '' : p)), 3000);
  };

  // İlk açılışta kayıtlı Supabase bağlantısıyla oturumu kontrol et
  useEffect(() => {
    if (!cfg.url || !cfg.anonKey) return;
    try {
      const sb = createClient(cfg.url, cfg.anonKey, { auth: { persistSession: true, autoRefreshToken: true } });
      setClient(sb);
      void sb.auth.getSession().then(({ data }) => {
        if (data.session) setSignedIn(true);
      });
    } catch {}
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const fetchAll = useCallback(async (sb: SupabaseClient, schoolId: string) => {
    const [stRes, devRes, cmdRes] = await Promise.all([
      sb.from('silvia_state').select('*').eq('school_id', schoolId).maybeSingle(),
      sb.from('silvia_devices').select('*').eq('school_id', schoolId).order('name'),
      sb.from('silvia_commands').select('*').eq('school_id', schoolId).order('created_at', { ascending: false }).limit(8),
    ]);
    if (stRes.data?.payload) {
      const snap = stRes.data.payload as BoardSnapshot;
      setSnapshot(snap);
      localStorage.setItem(KEY_DRAFT, JSON.stringify(snap));
      const todayMenu = snap.content.dormMenus.find((m) => m.dayOfWeek === todayDay);
      if (todayMenu) {
        setLunchText((todayMenu.lunch ?? []).join(', '));
        setLunchCal(String(todayMenu.lunchCalories ?? ''));
      }
    }
    if (devRes.data) setDevices(devRes.data as RemoteDevice[]);
    if (cmdRes.data) setCommands(cmdRes.data as RemoteCommand[]);
  }, [todayDay]);

  useEffect(() => {
    if (!client || !signedIn) return;
    void fetchAll(client, cfg.schoolId);

    const ch = client
      .channel(`mobile-${cfg.schoolId}`)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'silvia_devices', filter: `school_id=eq.${cfg.schoolId}` }, () => {
        void client.from('silvia_devices').select('*').eq('school_id', cfg.schoolId).order('name').then((r) => {
          if (r.data) setDevices(r.data as RemoteDevice[]);
        });
      })
      .on('postgres_changes', { event: '*', schema: 'public', table: 'silvia_commands', filter: `school_id=eq.${cfg.schoolId}` }, () => {
        void client.from('silvia_commands').select('*').eq('school_id', cfg.schoolId).order('created_at', { ascending: false }).limit(8).then((r) => {
          if (r.data) setCommands(r.data as RemoteCommand[]);
        });
      })
      .on('postgres_changes', { event: '*', schema: 'public', table: 'silvia_state', filter: `school_id=eq.${cfg.schoolId}` }, (p) => {
        const next = (p.new as { payload?: BoardSnapshot })?.payload;
        if (next) {
          setSnapshot(next);
          localStorage.setItem(KEY_DRAFT, JSON.stringify(next));
        }
      })
      .subscribe();

    return () => {
      void client.removeChannel(ch);
    };
  }, [client, signedIn, cfg.schoolId, fetchAll]);

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthError('');
    setAuthBusy(true);
    try {
      const clean: SavedCfg = { url: cfg.url.trim(), anonKey: cfg.anonKey.trim(), schoolId: (cfg.schoolId || 'dfl-main').trim() };
      localStorage.setItem(KEY_CFG, JSON.stringify(clean));
      setCfg(clean);
      const sb = createClient(clean.url, clean.anonKey, { auth: { persistSession: true, autoRefreshToken: true } });
      const { error } = await sb.auth.signInWithPassword({ email: email.trim(), password });
      if (error) {
        setAuthError(error.message);
        return;
      }
      setClient(sb);
      setSignedIn(true);
    } catch (err) {
      setAuthError((err as Error).message);
    } finally {
      setAuthBusy(false);
    }
  };

  const handleLogout = async () => {
    if (client) await client.auth.signOut();
    setSignedIn(false);
  };

  const publishSnapshot = async (next: BoardSnapshot, label: string) => {
    const bumped: BoardSnapshot = { ...next, version: (snapshot.version || 1) + 1, updatedAt: new Date().toISOString() };
    setSnapshot(bumped);
    localStorage.setItem(KEY_DRAFT, JSON.stringify(bumped));
    if (!client) return;
    const { error } = await client.from('silvia_state').upsert(
      { school_id: cfg.schoolId, version: bumped.version, payload: bumped, updated_at: bumped.updatedAt },
      { onConflict: 'school_id' }
    );
    if (error) notify(`Hata: ${error.message}`);
    else notify(`${label} (v${bumped.version})`);
  };

  const sendCommand = async (command: string, targetDeviceId: string | null = null, payload: Record<string, unknown> = {}) => {
    if (!client) return;
    const { error } = await client.from('silvia_commands').insert({
      school_id: cfg.schoolId,
      target_device_id: targetDeviceId,
      command,
      payload,
      status: 'pending',
    });
    if (error) notify(`Komut hatası: ${error.message}`);
    else notify('Komut gönderildi');
  };

  if (!signedIn) {
    return (
      <div className="app">
        <header><div className="eyebrow">SILVIA STUDIO</div><h1>Uzaktan Yönetim</h1><p>Dörtyol Fen Lisesi · Supabase Girişi</p></header>
        <main>
          <section>
            <h2>Bağlantı ve Giriş</h2>
            <form onSubmit={handleLogin} style={{ display: 'grid', gap: 10 }}>
              <input placeholder="Supabase URL (https://...supabase.co)" value={cfg.url} onChange={(e) => setCfg({ ...cfg, url: e.target.value })} required />
              <input placeholder="Anon Key" type="password" value={cfg.anonKey} onChange={(e) => setCfg({ ...cfg, anonKey: e.target.value })} required />
              <input placeholder="Okul Kodu (dfl-main)" value={cfg.schoolId} onChange={(e) => setCfg({ ...cfg, schoolId: e.target.value })} />
              <input placeholder="Yönetici E-posta" type="email" value={email} onChange={(e) => setEmail(e.target.value)} required />
              <input placeholder="Şifre" type="password" value={password} onChange={(e) => setPassword(e.target.value)} required />
              {authError && <p style={{ color: '#b91c1c', fontSize: 13 }}>{authError}</p>}
              <button type="submit" disabled={authBusy}>{authBusy ? 'Giriş yapılıyor…' : 'Giriş Yap'}</button>
            </form>
          </section>
        </main>
      </div>
    );
  }

  return (
    <div className="app">
      <header>
        <div className="eyebrow">SILVIA STUDIO · {cfg.schoolId}</div>
        <h1>{tab}</h1>
        <p>Dörtyol Fen Lisesi · v{snapshot.version}{notice ? ` · ${notice}` : ''}</p>
      </header>
      <main>
        {tab === 'Ekranlar' && (
          <>
            <section>
              <h2>Hızlı Komutlar (Tüm Ekranlar)</h2>
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
                <button onClick={() => void sendCommand('ekran_yenile')}>Yenile</button>
                <button onClick={() => void sendCommand('ekran_karart')}>Karart</button>
                <button onClick={() => void sendCommand('ekran_ac')}>Aç</button>
              </div>
              <div style={{ display: 'flex', gap: 8, marginTop: 8 }}>
                <input placeholder="Test mesajı..." value={testMsg} onChange={(e) => setTestMsg(e.target.value)} />
                <button disabled={!testMsg.trim()} onClick={() => { void sendCommand('test_mesaji', null, { message: testMsg.trim() }); setTestMsg(''); }}>Gönder</button>
              </div>
            </section>
            <section>
              <h2>Bağlı Ekranlar ({devices.length})</h2>
              {devices.length === 0 ? <p>Kayıtlı ekran yok.</p> : devices.map((d) => (
                <div key={d.device_id} style={{ padding: '8px 0', borderBottom: '1px solid #e2e8f0' }}>
                  <strong>{d.name}</strong> · <span>{d.status === 'online' ? 'Çevrimiçi' : 'Çevrimdışı'}</span>
                  <div style={{ fontSize: 12, opacity: 0.75 }}>{d.resolution || '—'} · v{d.version ?? '?'} · {d.active_theme || '—'}</div>
                </div>
              ))}
            </section>
            <section>
              <h2>Son Komutlar</h2>
              {commands.length === 0 ? <p>Henüz komut yok.</p> : commands.map((c) => (
                <div key={String(c.id)} style={{ fontSize: 12, padding: '6px 0', borderBottom: '1px solid #e2e8f0' }}>
                  <strong>{c.command}</strong> · {c.status === 'pending' ? 'Bekliyor' : c.status === 'applied' ? 'Uygulandı' : 'Hata'} {c.result ? `(${c.result})` : ''}
                </div>
              ))}
            </section>
          </>
        )}

        {tab === 'Duyurular' && (
          <>
            <section>
              <h2>Yeni Duyuru Yayınla</h2>
              <input placeholder="Başlık" value={annTitle} onChange={(e) => setAnnTitle(e.target.value)} />
              <textarea placeholder="Duyuru metni" value={annBody} onChange={(e) => setAnnBody(e.target.value)} />
              <button
                disabled={!annTitle.trim() || !annBody.trim()}
                onClick={() => {
                  const next: BoardSnapshot = {
                    ...snapshot,
                    content: {
                      ...snapshot.content,
                      announcements: [
                        { id: generateId('ann'), title: annTitle.trim(), body: annBody.trim(), priority: 'normal', category: 'Genel', date: new Date().toISOString().slice(0, 10), active: true },
                        ...snapshot.content.announcements,
                      ],
                    },
                  };
                  setAnnTitle('');
                  setAnnBody('');
                  void publishSnapshot(next, 'Duyuru yayınlandı');
                }}
              >
                Yayınla
              </button>
            </section>
            {snapshot.content.announcements.map((a) => (
              <section key={a.id}>
                <h2>{a.title}</h2>
                <p>{a.body}</p>
                <button
                  className="quiet"
                  onClick={() => {
                    const next: BoardSnapshot = {
                      ...snapshot,
                      content: { ...snapshot.content, announcements: snapshot.content.announcements.filter((x) => x.id !== a.id) },
                    };
                    void publishSnapshot(next, 'Duyuru silindi');
                  }}
                >
                  Sil ve Yayınla
                </button>
              </section>
            ))}
          </>
        )}

        {tab === 'Yemek' && (
          <section>
            <h2>Öğle Yemeği ({DAY_LABELS_TR[todayDay]})</h2>
            <textarea placeholder="Virgülle ayırın (ör. Mercimek Çorbası, Tavuk Sote, Pilav)" value={lunchText} onChange={(e) => setLunchText(e.target.value)} />
            <input placeholder="Kalori (kcal)" type="number" value={lunchCal} onChange={(e) => setLunchCal(e.target.value)} />
            <button
              onClick={() => {
                const items = lunchText.split(/[,|]/).map((s) => s.trim()).filter(Boolean);
                const exists = snapshot.content.dormMenus.find((m) => m.dayOfWeek === todayDay);
                const updated = {
                  id: exists?.id ?? `menu-${todayDay}`,
                  date: exists?.date ?? new Date().toISOString().slice(0, 10),
                  dayOfWeek: todayDay,
                  lunch: items,
                  lunchCalories: Number(lunchCal) || undefined,
                };
                const menus = exists
                  ? snapshot.content.dormMenus.map((m) => (m.dayOfWeek === todayDay ? updated : m))
                  : [...snapshot.content.dormMenus, updated];
                void publishSnapshot({ ...snapshot, content: { ...snapshot.content, dormMenus: menus } }, 'Yemek menüsü yayınlandı');
              }}
            >
              Güncelle ve Yayınla
            </button>
          </section>
        )}

        {tab === 'Görünüm' && (
          <>
            <section>
              <h2>Tema Seçimi</h2>
              <div className="themes">
                {THEME_LIST.map((t) => (
                  <button
                    key={t.id}
                    style={{ background: t.palette.bg, color: t.palette.textPrimary, borderColor: t.palette.accent }}
                    onClick={() => void publishSnapshot({ ...snapshot, appearance: { ...snapshot.appearance, themeId: t.id as ThemeId } }, 'Tema değiştirildi')}
                  >
                    {t.name}{snapshot.appearance.themeId === t.id ? ' ✓' : ''}
                  </button>
                ))}
              </div>
            </section>
            <section>
              <h2>Bayram Modu</h2>
              <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                {(['off', 'auto', 'manual'] as const).map((m) => (
                  <button
                    key={m}
                    onClick={() =>
                      void publishSnapshot(
                        {
                          ...snapshot,
                          appearance: {
                            ...snapshot.appearance,
                            specialDay: {
                              ...(snapshot.appearance.specialDay ?? { selectedId: SPECIAL_DAYS[0].id, enabledIds: [], presentation: 'banner', custom: [] }),
                              mode: m,
                            },
                          },
                        },
                        'Bayram modu güncellendi'
                      )
                    }
                  >
                    {m === 'off' ? 'Kapalı' : m === 'auto' ? 'Otomatik' : 'Manuel'}{snapshot.appearance.specialDay?.mode === m ? ' ✓' : ''}
                  </button>
                ))}
              </div>
              <select
                style={{ marginTop: 8, width: '100%' }}
                value={snapshot.appearance.specialDay?.selectedId ?? SPECIAL_DAYS[0].id}
                onChange={(e) =>
                  void publishSnapshot(
                    {
                      ...snapshot,
                      appearance: {
                        ...snapshot.appearance,
                        specialDay: {
                          ...(snapshot.appearance.specialDay ?? { mode: 'manual', enabledIds: [], presentation: 'banner', custom: [] }),
                          selectedId: e.target.value,
                        },
                      },
                    },
                    'Özel gün seçildi'
                  )
                }
              >
                {SPECIAL_DAYS.map((d) => <option key={d.id} value={d.id}>{d.title}</option>)}
              </select>
            </section>
          </>
        )}

        {tab === 'Bilgi' && (
          <>
            <section>
              <h2>Oturum</h2>
              <button className="quiet" onClick={() => void handleLogout()}>Çıkış Yap</button>
            </section>
            <section>
              <h2>Yasal Bilgiler</h2>
              {LEGAL_DOCUMENTS.map((d) => (
                <details key={d.title}><summary>{d.title}</summary><p style={{ whiteSpace: 'pre-wrap' }}>{d.text}</p></details>
              ))}
            </section>
          </>
        )}
      </main>
      <nav>
        {(['Ekranlar', 'Duyurular', 'Yemek', 'Görünüm', 'Bilgi'] as Tab[]).map((t) => (
          <button key={t} className={tab === t ? 'selected' : ''} onClick={() => setTab(t)}>{t}</button>
        ))}
      </nav>
    </div>
  );
}

createRoot(document.getElementById('root')!).render(<App />);
