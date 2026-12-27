import React, { useEffect, useRef, useState } from 'react';
import { createRoot } from 'react-dom/client';
import Icon from './icons';
import { api } from './api';
import { deadlineInfo } from './deadline';
import { localDateTime, endOfDay, deadlinePreset, importanceChoices } from './task-form';
import './style.css';

const TIMES = [5, 10, 15, 20, 30, 45, 60];
const COMPLETE_LABEL = '完了した';
const TITLE_LIMIT = 50;
const durationLabel = task => task.duration_over_60 ? '60分以上' : `${task.minutes}分`;
const due = value => new Intl.DateTimeFormat('ja-JP', {
  month: 'numeric', day: 'numeric', weekday: 'short', hour: '2-digit', minute: '2-digit',
}).format(new Date(value));
const navigate = path => { window.location.hash = `/${path}`; };
const getRoute = () => window.location.hash.replace(/^#\/?/, '') || 'home';
const importanceLabel = value => value >= 4 ? '高め' : value <= 2 ? '低め' : 'ふつう';
const weightLabel = value => value <= 2 ? '軽め' : value === 3 ? 'ふつう' : '重め';

function recommendationTitle(title) {
  const characters = Array.from(title);
  return characters.length > TITLE_LIMIT ? `${characters.slice(0, TITLE_LIMIT - 1).join('')}…` : title;
}

function savedConditions() {
  try {
    const value = JSON.parse(localStorage.getItem('hitoeki-conditions'));
    if (value && TIMES.includes(value.minutes) && ['standing', 'sitting'].includes(value.posture)) {
      return { minutes: value.minutes, posture: value.posture, device: 'phone' };
    }
  } catch { /* A blocked storage area must not prevent using the app. */ }
  return { minutes: 15, posture: 'standing', device: 'phone' };
}

function Btn({ children, kind = 'primary', className = '', ...props }) {
  return <button className={`btn ${kind} ${className}`} {...props}>{children}</button>;
}

function FirstVisitGuide({ onDismiss }) {
  const dialog = useRef(null);
  const [dismissed, setDismissed] = useState(() => {
    try { return localStorage.getItem('imakore-guide-seen') === '1'; } catch { return false; }
  });
  useEffect(() => {
    if (dismissed) return;
    const element = dialog.current;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    element.showModal();
    return () => {
      element.close();
      document.body.style.overflow = previousOverflow;
    };
  }, [dismissed]);
  function finish() {
    try { localStorage.setItem('imakore-guide-seen', '1'); } catch { /* Keep the app usable when storage is blocked. */ }
    setDismissed(true);
    onDismiss();
  }
  if (dismissed) return null;
  return <dialog ref={dialog} className="first-guide" aria-labelledby="guide-title" aria-describedby="guide-description" onCancel={event => { event.preventDefault(); finish(); }}>
    <div className="guide-content">
      <h2 id="guide-title">イマコレの使い方</h2>
      <div className="guide-symbol" aria-hidden="true"><Icon name="train" size={58}/></div>
      <p id="guide-description">移動中の「何しよう」を、<br/>今できるひとつに。</p>
      <ol className="guide-steps">
        <li><span aria-hidden="true">1</span><div><h3>＋で、やることを追加</h3><p>やることと締切を入れればOK。</p></div></li>
        <li><span aria-hidden="true">2</span><div><h3>姿勢と、使える時間を選ぶ</h3><p>今できるタスクを自動で選びます。</p></div></li>
        <li><span aria-hidden="true">3</span><div><h3>「これを始める」で着手</h3><p>終わったら「{COMPLETE_LABEL}」を押します。</p></div></li>
      </ol>
    </div>
    <button className="guide-dismiss" autoFocus onClick={finish}>はじめる</button>
  </dialog>;
}

function Deadline({ task, prominent = false }) {
  const [clock, setClock] = useState(Date.now);
  useEffect(() => {
    const timer = setInterval(() => setClock(Date.now()), 60000);
    return () => clearInterval(timer);
  }, []);
  const info = deadlineInfo(task.due_at, task.status, clock);
  if (prominent) {
    return <div className={`deadline-focus ${info.tone}`}>
      <div><Icon name="clock" size={19}/><strong>{info.label}</strong></div>
      <time dateTime={task.due_at}>締切 {due(task.due_at)}</time>
    </div>;
  }
  return <time className={`deadline ${info.tone}`} dateTime={task.due_at}>
    {info.tone === 'overdue' ? '期限超過 · ' : '締切 '}{due(task.due_at)}
  </time>;
}

function StatusBadge({ status }) {
  const label = { todo: '未着手', in_progress: '取り組み中', completed: '完了' }[status] || '未着手';
  return <span className={`status-badge status-${status || 'todo'}`}>{label}</span>;
}

function TaskFacts({ task, compact = false }) {
  return <div className={`task-facts ${compact ? 'compact' : ''}`}>
    <span><Icon name="clock" size={17}/>{compact ? durationLabel(task) : `目安 ${durationLabel(task)}`}</span>
    <span className={task.importance >= 4 ? 'important' : ''}>
      {task.importance >= 4 && <Icon name="flag" size={16}/>}重要度 {importanceLabel(task.importance)}
    </span>
    {task.device === 'pc' && <span><Icon name="laptop" size={17}/>PCが必要</span>}
  </div>;
}

function App() {
  const [route, setRoute] = useState(getRoute);
  const [tasks, setTasks] = useState([]);
  const [loading, setLoading] = useState(true);
  const [loaded, setLoaded] = useState(false);
  const [revision, setRevision] = useState(0);
  const [minute, setMinute] = useState(0);
  const [busy, setBusy] = useState(false);
  const mutationInFlight = useRef(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [conditions, setConditions] = useState(savedConditions);
  const [excluded, setExcluded] = useState([]);
  const [maxWeight, setMaxWeight] = useState(5);
  const [suggestion, setSuggestion] = useState({ key: '', status: 'loading', task: null });
  const [finished, setFinished] = useState(null);
  const [filter, setFilter] = useState('open');
  const [sort, setSort] = useState('priority');
  const heading = useRef(null);
  const conditionsRegion = useRef(null);

  const rawPage = route.split('/')[0];
  const page = rawPage === 'recommend' ? 'home' : rawPage;
  const id = Number(route.split('/')[1]);
  const selected = tasks.find(task => task.id === id);
  const showHeader = page !== 'success' && !(page === 'task' && selected?.status === 'in_progress');
  const active = tasks.filter(task => task.status !== 'completed');
  const suggestionKey = JSON.stringify([conditions, excluded, maxWeight, revision, minute]);
  const recommendation = suggestion.key === suggestionKey && suggestion.status === 'ready' ? suggestion.task : null;
  const finding = suggestion.key !== suggestionKey || suggestion.status === 'loading';

  async function reload(initialBoot) {
    const [boot, list] = initialBoot
      ? [initialBoot, await api.tasks()]
      : await Promise.all([api.bootstrap(), api.tasks()]);
    setTasks(list.data);
    setRevision(value => value + 1);
  }
  async function initialize() {
    setLoading(true);
    setError('');
    try {
      const boot = await api.bootstrap();
      await reload(boot);
      setLoaded(true);
    } catch (failure) {
      setError(failure.message);
    } finally {
      setLoading(false);
    }
  }
  useEffect(() => {
    initialize();
    const change = () => setRoute(getRoute());
    window.addEventListener('hashchange', change);
    const timer = setInterval(() => setMinute(value => value + 1), 60000);
    return () => { window.removeEventListener('hashchange', change); clearInterval(timer); };
  }, []);
  useEffect(() => {
    window.scrollTo(0, 0);
    setError('');
  }, [route]);
  useEffect(() => {
    heading.current?.focus({ preventScroll: true });
  }, [route, showHeader, loading]);
  useEffect(() => {
    try { localStorage.setItem('hitoeki-conditions', JSON.stringify(conditions)); } catch { /* Optional convenience. */ }
  }, [conditions]);
  useEffect(() => {
    if (!notice) return;
    const timer = setTimeout(() => setNotice(''), 3500);
    return () => clearTimeout(timer);
  }, [notice]);

  // A condition change immediately invalidates the old card. Late responses cannot
  // replace a newer result or leave an infeasible task's start button enabled.
  useEffect(() => {
    if (page !== 'home' || !loaded || loading || !active.length) return;
    let cancelled = false;
    const key = suggestionKey;
    setSuggestion({ key, status: 'loading', task: null });
    api.recommend(conditions, excluded, maxWeight).then(result => {
      if (!cancelled) setSuggestion({ key, status: 'ready', task: result.data });
    }).catch(failure => {
      if (!cancelled) setSuggestion({ key, status: 'error', task: null, message: failure.message });
    });
    return () => { cancelled = true; };
  }, [page, loaded, loading, active.length, suggestionKey]);

  async function act(work) {
    if (mutationInFlight.current) return false;
    mutationInFlight.current = true;
    setBusy(true);
    setError('');
    try { await work(); return true; }
    catch (failure) { setError(failure.message); return false; }
    finally { mutationInFlight.current = false; setBusy(false); }
  }
  async function updateTask(task, body, after) {
    return act(async () => {
      const result = await api.update(task.id, body);
      await reload();
      after?.(result.data);
    });
  }
  function resetCandidates() { setExcluded([]); setMaxWeight(5); }
  function changeConditions(value) { setConditions(value); resetCandidates(); }
  function changeEnvironment() {
    window.scrollTo({ top: 0, behavior: 'smooth' });
    conditionsRegion.current?.querySelector('button')?.focus();
  }
  function skipTask(lighter = false) {
    if (!recommendation || busy || finding) return;
    if (lighter) setMaxWeight(Math.max(1, recommendation.weight - 1));
    setExcluded(values => [...values, recommendation.id]);
  }
  function startTask(task) {
    updateTask(task, { status: 'in_progress' }, result => navigate(`task/${result.id}`));
  }

  const titles = { home: '今やること', list: 'タスク一覧', new: 'タスクを追加', edit: 'タスクを編集', task: 'タスク詳細' };
  const title = titles[page] || '今やること';
  const TaskTitle = showHeader ? 'h2' : 'h1';

  return <div className="app-shell">
    {showHeader && <header className="app-header">
      <div className="topbar"><h1 ref={heading} tabIndex={-1} className="page-title">{title}</h1></div>
      {page === 'list' && loaded && !loading && <div className="list-controls">
        <div className="tabs" role="group" aria-label="タスクの状態">
          <button aria-pressed={filter === 'open'} className={filter === 'open' ? 'selected' : ''} onClick={() => setFilter('open')}>未完了 <span>{active.length}</span></button>
          <button aria-pressed={filter === 'done'} className={filter === 'done' ? 'selected' : ''} onClick={() => setFilter('done')}>完了 <span>{tasks.length - active.length}</span></button>
        </div>
        <div className="list-sort">
          <span id="list-sort-label">並び替え</span>
          <select aria-labelledby="list-sort-label" value={sort} onChange={event => setSort(event.target.value)}>
            <option value="priority">おすすめ順</option>
            <option value="due">締切が近い順</option>
            <option value="minutes">時間が短い順</option>
          </select>
        </div>
      </div>}
    </header>}
    <main className={`page page-${page}${showHeader ? '' : ' page-without-header'}`}>
      {error && <div className="error" role="alert"><span>{error}</span><button onClick={() => setError('')} aria-label="エラーを閉じる">閉じる</button></div>}
      {notice && <div className="toast" role="status"><Icon name="check" size={18}/>{notice}</div>}
      {loading ? <div className="loading" role="status">読み込んでいます…</div> : !loaded ? <div className="empty"><p>接続を確認してください。</p><Btn onClick={initialize}>もう一度接続する</Btn></div> : <>
        {page === 'home' && <>
          {active.length > 0 && <section className="commute" aria-label="乗車条件" ref={conditionsRegion}>
            <div className="commute-fields">
              <div className="posture-switch" role="group" aria-label="今の姿勢">{[['standing','立っている'],['sitting','座っている']].map(([value,label])=><button key={value} disabled={busy} aria-pressed={conditions.posture===value} className={conditions.posture===value?'selected':''} onClick={()=>changeConditions({...conditions,posture:value,device:'phone'})}>{label}</button>)}</div>
              <label className="time-control">使える時間<select aria-label="使える時間" disabled={busy} value={conditions.minutes} onChange={event=>changeConditions({...conditions,minutes:Number(event.target.value)})}>{TIMES.map(value=><option value={value} key={value}>{value}分</option>)}</select></label>
            </div>
          </section>}
          {!active.length ? <section className="empty first-task"><Icon name={tasks.length ? 'check' : 'plus'} size={38}/><h2>{tasks.length ? '抱えているタスクはありません' : 'やることを、ひとつ追加。'}</h2><Btn onClick={() => navigate('new')}>タスクを追加する</Btn>{!tasks.length && <button className="text-button" disabled={busy} onClick={() => act(async () => { await api.demo(); await reload(); setNotice('サンプルを追加しました'); })}>サンプルで試す</button>}</section> : finding ? <div className="recommend-loading" role="status"><span className="loading-dot"/>今できるタスクを選んでいます…</div> : suggestion.status === 'error' ? <section className="empty"><p role="alert">{suggestion.message}</p><Btn onClick={() => setRevision(value => value + 1)}>もう一度探す</Btn></section> : recommendation ? <>
            <article className="now-task" aria-label="今取り組めるタスク">
              <div className="task-category"><StatusBadge status={recommendation.status}/></div>
              <h2>{recommendationTitle(recommendation.title)}</h2>
              <Deadline task={recommendation} prominent/>
              <TaskFacts task={recommendation}/>
              <div className="now-task-actions">
                <Btn className="start-action" disabled={busy || finding} onClick={() => startTask(recommendation)}><Icon name="arrow" size={22}/>{busy ? '開いています…' : recommendation.status === 'in_progress' ? '続きから始める' : 'これを始める'}</Btn>
                <button className="text-button another-task" disabled={busy || finding} onClick={() => skipTask()}>別のタスクにする</button>
              </div>
            </article>
            <details className="more-actions home-actions">
              <summary>ほかの操作<Icon name="plus" size={18}/></summary>
              <div>
                <button disabled={busy} onClick={() => skipTask(true)}>もっと軽いタスクを探す</button>
                <button onClick={() => navigate(`task/${recommendation.id}`)}>メモ・詳細を見る</button>
                <button disabled={busy} onClick={() => updateTask(recommendation, { pinned: !recommendation.pinned }, () => setNotice(recommendation.pinned ? 'ピン留めを解除しました' : 'ピン留めしました'))}>{recommendation.pinned ? 'ピン留めを解除' : 'このタスクをピン留め'}</button>
              </div>
            </details>
          </> : <section className="empty no-match"><h2>{excluded.length ? 'ほかの候補はありません。' : '今の条件に合うタスクはありません。'}</h2>{excluded.length ? <Btn onClick={resetCandidates}>候補をもう一度見る</Btn> : <Btn onClick={changeEnvironment}>乗車条件を変える</Btn>}<button className="text-button" onClick={() => navigate('list')}>タスク一覧を見る</button></section>}
        </>}

        {page === 'list' && <TaskList tasks={tasks} filter={filter} sort={sort}/>}

        {(page === 'new' || page === 'edit') && (page === 'new' || selected) && <TaskForm key={route} task={page === 'edit' ? selected : undefined} busy={busy} onCancel={() => navigate(page === 'edit' ? `task/${id}` : 'list')} onSave={data => act(async () => {
          const result = page === 'edit' ? await api.update(id, data) : await api.create(data);
          await reload(); resetCandidates(); setNotice(page === 'edit' ? '保存しました' : 'タスクを追加しました');
          navigate(`task/${result.data.id}`);
        })}/>}

        {page === 'task' && selected && <>
          <article className="task-detail">
            <div className="task-category"><StatusBadge status={selected.status}/></div>
            <TaskTitle className="task-detail-title" ref={showHeader ? undefined : heading} tabIndex={showHeader ? undefined : -1}>{selected.title}</TaskTitle>
            <Deadline task={selected} prominent/>
            <TaskFacts task={selected}/>
            {selected.notes && <p className="task-notes">{selected.notes}</p>}
            {selected.status === 'completed' ? <Btn kind="secondary" disabled={busy} onClick={() => updateTask(selected, { status: 'todo' }, () => setNotice('未完了に戻しました'))}>未完了に戻す</Btn> : <Btn className="complete-action" disabled={busy} onClick={() => selected.status === 'todo' ? startTask(selected) : updateTask(selected, { status: 'completed' }, result => { setFinished(result); resetCandidates(); navigate('success'); })}><Icon name={selected.status === 'todo' ? 'arrow' : 'check'} size={22}/>{selected.status === 'todo' ? 'これを始める' : COMPLETE_LABEL}</Btn>}
          </article>
          <details className="more-actions"><summary>その他の操作<Icon name="plus" size={18}/></summary><div><button onClick={() => navigate(`edit/${id}`)}>タスクを編集する</button>{selected.status === 'in_progress' && <button disabled={busy} onClick={() => updateTask(selected, { status: 'todo' }, () => setNotice('未着手に戻しました'))}>未着手に戻す</button>}<button disabled={busy} onClick={() => updateTask(selected, { pinned: !selected.pinned }, () => setNotice(selected.pinned ? 'ピン留めを解除しました' : 'ピン留めしました'))}>{selected.pinned ? 'ピン留めを解除' : 'ピン留めする'}</button><button className="danger-text" disabled={busy} onClick={() => {
            if (window.confirm('このタスクを削除しますか？この操作は取り消せません。')) act(async () => { await api.remove(id); await reload(); resetCandidates(); setNotice('削除しました'); navigate('list'); });
          }}>タスクを削除する</button></div></details>
          <Btn className="back-to-home" onClick={() => navigate('home')}>今やることに戻る</Btn>
        </>}
        {['task', 'edit'].includes(page) && !selected && <div className="empty"><h2>タスクが見つかりません。</h2><Btn onClick={() => navigate('list')}>タスク一覧へ</Btn></div>}

        {page === 'success' && <section className="success">
          <Icon name="check" size={54}/>
          <h1 ref={heading} tabIndex={-1}>完了！</h1>
          <p className="success-message">お疲れ様でした！</p>
          {finished && <p>{finished.title}</p>}
          <Btn onClick={() => navigate('home')}>次にできることを見る<Icon name="arrow" size={21}/></Btn>
          <button className="text-button" onClick={() => { setFilter('done'); navigate('list'); }}>完了したタスクを見る</button>
        </section>}
      </>}
    </main>
    <nav className="bottom-nav" aria-label="主な操作">
      <button aria-current={page === 'home' ? 'page' : undefined} onClick={() => navigate('home')}><Icon name="train" size={23}/><span>今やること</span></button>
      <button className="nav-add" aria-label="タスクを追加する" aria-current={page === 'new' ? 'page' : undefined} onClick={() => navigate('new')}><Icon name="plus" size={34}/></button>
      <button aria-current={['list', 'task', 'edit'].includes(page) ? 'page' : undefined} onClick={() => navigate('list')}><Icon name="list" size={23}/><span>タスク一覧</span></button>
    </nav>
    {loaded && <FirstVisitGuide onDismiss={() => heading.current?.focus({ preventScroll: true })}/>}
  </div>;
}

function TaskList({ tasks, filter, sort }) {
  const visible = tasks.filter(task =>
    (filter === 'done' ? task.status === 'completed' : task.status !== 'completed'),
  ).sort((a, b) => sort === 'due' ? new Date(a.due_at) - new Date(b.due_at) : sort === 'minutes' ? (a.duration_over_60 ? Infinity : a.minutes) - (b.duration_over_60 ? Infinity : b.minutes) : b.priority_score - a.priority_score);
  return visible.length ? <div className="task-list">{visible.map(task => <button key={task.id} className={`task-row ${task.status === 'completed' ? 'done' : ''}`} onClick={() => navigate(`task/${task.id}`)}>
    <div className="row-duration"><span><b>{task.minutes}</b><small>分{task.duration_over_60 && <span className="duration-plus">以上</span>}</small></span><i aria-hidden="true" style={{ width: `${Math.max(8, Math.min(100, task.minutes / 60 * 100))}%` }}/></div>
    <div className="row-content">
      <div className="row-labels">
        <div className="task-row-top"><StatusBadge status={task.status}/>{task.pinned && <Icon name="pin" size={16}/>}</div>
        {task.device === 'pc' && <small className="row-device">PCが必要</small>}
      </div>
      <h2>{task.title}</h2>
    </div>
    <Icon name="arrow" size={19} className="row-arrow"/>
    <div className="row-meta">
      <span>重要度 {importanceLabel(task.importance)}</span>
      <Deadline task={task}/>
    </div>
  </button>)}</div> : <div className="empty list-empty"><h2>{filter === 'done' ? '完了したタスクがここに並びます。' : 'まだタスクがありません。'}</h2><button className="text-button" onClick={() => navigate('new')}>タスクを追加する</button></div>;
}

function TaskForm({ task, busy, onSave, onCancel }) {
  const [data, setData] = useState(() => ({
    title: task?.title || '', notes: task?.notes || '',
    due_at: task ? localDateTime(task.due_at) : endOfDay(1), minutes: task?.minutes || 15, duration_over_60: task?.duration_over_60 || false,
    importance: task?.importance || 3, weight: task?.weight || 2, device: task?.device || 'phone', pinned: task?.pinned || false,
  }));
  const [preset, setPreset] = useState(() => deadlinePreset(data.due_at));
  const titleTooLong = data.title !== task?.title && Array.from(data.title.trim()).length > TITLE_LIMIT;
  const change = (key, value) => setData(previous => ({ ...previous, [key]: value }));
  function selectDeadline(value) {
    setPreset(value);
    if (value !== 'custom') change('due_at', endOfDay(value === 'today' ? 0 : 1));
  }
  return <form className="simple-form" onSubmit={event => {
    event.preventDefault();
    if (titleTooLong) return;
    onSave({ ...data, due_at: new Date(data.due_at).toISOString() });
  }}>
    <label className="field">
      やること <span className="field-mark required-mark">必須</span>
      <input name="title" required aria-invalid={titleTooLong || undefined} aria-describedby="task-title-limit" placeholder="例：サークルの連絡に返信する" value={data.title} onChange={event => change('title', event.target.value)}/>
      <small id="task-title-limit">{titleTooLong ? `やることは${TITLE_LIMIT}文字以内で入力してください。` : `${TITLE_LIMIT}文字以内`}</small>
    </label>
    <fieldset><legend>いつまで？ <span className="field-mark required-mark">必須</span></legend><div className="choices" role="group" aria-label="締切を選ぶ">{[['today', '今日中'], ['tomorrow', '明日中'], ['custom', '日時を指定']].map(([value, label]) => <button type="button" key={value} aria-pressed={preset === value} className={preset === value ? 'selected' : ''} onClick={() => selectDeadline(value)}>{label}</button>)}</div>
      {preset === 'custom' ? <label className="field custom-date">締切日時 <span className="field-mark required-mark">必須</span><input type="datetime-local" required value={data.due_at} onChange={event => change('due_at', event.target.value)}/></label> : <p className="chosen-date">{due(data.due_at)}</p>}
    </fieldset>
    <fieldset><legend>重要度 <span className="field-mark optional-mark">任意</span></legend><div className="choices" role="group" aria-label="重要度を選ぶ">{importanceChoices.map(choice => <button type="button" key={choice.value} aria-pressed={choice.matches(data.importance)} className={choice.matches(data.importance) ? 'selected' : ''} onClick={() => change('importance', choice.value)}>{choice.label}</button>)}</div></fieldset>
    <details className="extra-fields">
      <summary><span>その他の設定 <span className="field-mark optional-mark">任意</span><small>{durationLabel(data)}・{weightLabel(data.weight)}{data.device === 'pc' ? '・PCが必要' : ''}</small></span><Icon name="plus" size={19}/></summary>
      <div className="extra-content"><p className="optional-help">変更しなければ、表示中の設定で登録します。</p>
        <fieldset><legend>目安の時間 <span className="field-mark optional-mark">任意</span></legend><div className="duration-choices" role="group" aria-label="タスクにかかる時間">{TIMES.map(value => <button type="button" key={value} aria-pressed={!data.duration_over_60 && data.minutes === value} className={!data.duration_over_60 && data.minutes === value ? 'selected' : ''} onClick={() => setData(previous => ({...previous, minutes:value, duration_over_60:false}))}>{value}分</button>)}<button type="button" aria-pressed={data.duration_over_60} className={data.duration_over_60 ? 'selected' : ''} onClick={() => setData(previous => ({...previous, minutes:60, duration_over_60:true}))}>60分以上</button></div></fieldset>
        <label className="field"><span className="range-label"><span>タスクの重さ <span className="field-mark optional-mark">任意</span></span><b>{data.weight}<small> / 5</small></b></span><input type="range" min="1" max="5" step="1" value={data.weight} onChange={event => change('weight', Number(event.target.value))}/><span className="range-captions"><span>すぐ終わる</span><span>じっくり集中</span></span></label>
        <label className="field">メモ <span className="field-mark optional-mark">任意</span><textarea rows="3" maxLength={5000} placeholder="最初にすること、確認しておくことなど" value={data.notes} onChange={event => change('notes', event.target.value)}/></label>
        <label className="check-field"><input type="checkbox" checked={data.pinned} onChange={event => change('pinned', event.target.checked)}/>ピン留めする <span className="field-mark optional-mark">任意</span></label>
      </div>
    </details>
    <div className="form-actions"><Btn type="submit" disabled={busy || titleTooLong}>{busy ? '保存中…' : task ? '保存する' : 'タスクを追加'}</Btn><button type="button" className="cancel-form" disabled={busy} onClick={onCancel}>× キャンセルする</button></div>
  </form>;
}

createRoot(document.getElementById('root')).render(<App/>);
