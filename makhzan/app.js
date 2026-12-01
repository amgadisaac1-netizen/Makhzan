const CATS = [
  ['icable','وصلات الآلات','وصلة آلة'],
  ['mcable','وصلات المايكات','وصلة مايك'],
  ['speaker','السماعات','سماعة'],
  ['mstand','استاندات المايك','استاند مايك'],
  ['sstand','استاندات السماعات','استاند سماعة'],
  ['istand','استاندات الآلات','استاند آلة'],
  ['instr','الآلات اللي هناخدها',null]
];
const $ = id => document.getElementById(id);
const el = (tag, props = {}, ...kids) => { const n = Object.assign(document.createElement(tag), props); n.append(...kids); return n; };
let items = [], log = [], tab = 'all', store, editing = null;
const qty = {};
const get = k => { try { return localStorage.getItem(k); } catch { return null; } };
const put = (k, v) => { try { localStorage.setItem(k, v); return true; } catch { return false; } };
let me = get('makhzan-name') || '';

function toast(t) { const m = $('msg'); m.textContent = t; m.hidden = false; clearTimeout(toast.t); toast.t = setTimeout(() => m.hidden = true, 4000); }
const defaults = () => CATS.filter(c => c[2]).map(c => ({ id: c[0], cat: c[0], name: c[2], total: 0, out: 0 }));

// نفس قاعدة الحساب في وضع التجربة ووضع المزامنة
function change(item, delta) {
  const out = item.out + delta;
  if (out > item.total) throw new Error(`المتبقي ${item.total - item.out} بس`);
  if (out < 0) throw new Error(`اللي برّه ${item.out} بس`);
  return out;
}
const entry = (name, text) => ({ who: me || 'بدون اسم', name, text, at: Date.now() });

function render() {
  const tabs = [['all', 'الكل'], ...CATS, ['log', 'سجل الحركة']];
  $('tabs').replaceChildren(...tabs.map(([id, label]) => {
    const b = el('button', { textContent: label, onclick: () => { tab = id; render(); } });
    b.setAttribute('aria-pressed', tab === id); return b;
  }));
  $('who').textContent = me ? `اسمك: ${me}` : 'اكتب اسمك';
  if (tab === 'log') {
    $('list').replaceChildren(log.length ? el('ul', {}, ...log.map(l =>
      el('li', {}, `${l.who}: ${l.text} — ${l.name}`, el('small', { textContent: new Date(l.at).toLocaleString('ar-EG') }))))
      : el('p', { className: 'empty', textContent: 'لسه مفيش حركة.' }));
    return;
  }
  const focus = document.activeElement?.id;
  $('list').replaceChildren(...CATS.filter(c => tab === 'all' || tab === c[0]).map(([cat, label]) => {
    const mine = items.filter(i => i.cat === cat).sort((a, b) => a.name.localeCompare(b.name, 'ar'));
    const sum = mine.reduce((s, i) => s + i.total - i.out, 0);
    return el('section', {},
      el('div', { className: 'head' },
        el('h2', { textContent: mine.length > 1 ? `${label} (المتبقي ${sum})` : label }),
        el('button', { textContent: cat === 'instr' ? '+ آلة' : '+ نوع', onclick: () => openDialog(null, cat) })),
      mine.length ? el('div', { className: 'grid' }, ...mine.map(card))
        : el('p', { className: 'empty', textContent: cat === 'instr' ? 'ضيف كل آلة باسمها وعددها.' : 'مفيش أصناف.' }));
  }));
  if (focus?.startsWith('q-')) $(focus)?.focus();
}

function card(i) {
  const left = i.total - i.out;
  const input = el('input', { id: 'q-' + i.id, type: 'number', min: 1, inputMode: 'numeric', value: qty[i.id] ?? 1 });
  input.setAttribute('aria-label', 'العدد');
  input.oninput = () => qty[i.id] = input.value;
  const move = async sign => {
    const n = Number(input.value);
    if (!Number.isInteger(n) || n < 1) return toast('اكتب عدد صحيح أكبر من صفر');
    if (!me) { askName(); if (!me) return; }
    try { await store.move(i.id, sign * n); delete qty[i.id]; render(); toast(`${sign > 0 ? 'طلّعت' : 'رجّعت'} ${n} — ${i.name}`); }
    catch (e) { toast(e.code ? 'ماتسجلتش. اتأكد من النت وجرب تاني' : e.message); }
  };
  const stat = (cls, n, t) => el('div', { className: cls }, el('b', { textContent: n }), el('span', { textContent: t }));
  return el('div', { className: 'item' },
    el('div', { className: 'name' }, el('span', { textContent: i.name }), el('button', { className: 'link', textContent: 'تعديل', onclick: () => openDialog(i) })),
    el('div', { className: 'nums' }, stat('', i.total, 'معانا'), stat('o', i.out, 'برّه'), stat('r' + (left ? '' : ' zero'), left, 'متبقي')),
    el('div', { className: 'act' }, input,
      el('button', { className: 'main', textContent: 'طلّع', disabled: left < 1, onclick: () => move(1) }),
      el('button', { textContent: 'رجّع', disabled: i.out < 1, onclick: () => move(-1) })));
}

function openDialog(item, cat) {
  editing = { item, cat: item?.cat ?? cat };
  $('dtitle').textContent = item ? 'تعديل الصنف' : 'إضافة جديدة';
  $('iname').value = item?.name ?? '';
  $('itotal').value = item?.total ?? '';
  $('del').hidden = !item;
  $('del').textContent = 'حذف الصنف'; $('del').dataset.sure = '';
  $('dlg').showModal();
}
$('cancel').onclick = () => $('dlg').close();
$('dform').onsubmit = async e => {
  e.preventDefault();
  const name = $('iname').value.trim(), raw = $('itotal').value, total = Number(raw);
  if (!name || raw === '' || !Number.isInteger(total) || total < 0) return toast('اكتب الاسم والعدد صح');
  try { await store.save(editing.item?.id, editing.cat, name, total); $('dlg').close(); }
  catch (err) { toast(err.code ? 'ماتحفظش. اتأكد من النت' : err.message); }
};
$('del').onclick = async () => {
  const b = $('del');
  if (!b.dataset.sure) { b.dataset.sure = 1; b.textContent = 'اضغط تاني لتأكيد الحذف'; return; }
  try { await store.remove(editing.item.id); $('dlg').close(); }
  catch (err) { toast(err.code ? 'ماتحذفش. اتأكد من النت' : err.message); }
};
function askName() { const n = prompt('اكتب اسمك عشان يظهر في السجل', me); if (n?.trim()) { me = n.trim().slice(0, 40); put('makhzan-name', me); render(); } }
$('who').onclick = askName;

function localStore() {
  const KEY = 'makhzan-demo';
  const load = () => { let d; try { d = JSON.parse(get(KEY)); } catch {} d ||= { items: defaults(), log: [] }; items = d.items; log = d.log; render(); };
  const commit = (name, text) => { log = [entry(name, text), ...log].slice(0, 100); put(KEY, JSON.stringify({ items, log })); render(); };
  const find = id => { const i = items.find(x => x.id === id); if (!i) throw new Error('الصنف اتحذف'); return i; };
  addEventListener('storage', load);
  $('demo').hidden = false; $('app').hidden = false; $('status').textContent = 'بدون مزامنة'; load();
  return {
    async move(id, d) { const i = find(id); i.out = change(i, d); commit(i.name, `${d > 0 ? 'طلّع' : 'رجّع'} ${Math.abs(d)}`); },
    async save(id, cat, name, total) {
      if (id) { const i = find(id); if (total < i.out) throw new Error(`فيه ${i.out} برّه، العدد مينفعش يقل عنهم`); Object.assign(i, { name, total }); }
      else items.push({ id: 'x' + Date.now(), cat, name, total, out: 0 });
      commit(name, `حفظ العدد الكلي ${total}`);
    },
    async remove(id) { const i = find(id); if (i.out) throw new Error('رجّع اللي برّه الأول'); items = items.filter(x => x !== i); commit(i.name, 'حذف الصنف'); }
  };
}

async function cloudStore(config) {
  const base = 'https://www.gstatic.com/firebasejs/10.12.2/firebase-';
  const [A, Au, F] = await Promise.all(['app', 'auth', 'firestore'].map(m => import(base + m + '.js')));
  const app = A.initializeApp(config), auth = Au.getAuth(app), db = F.getFirestore(app);
  const col = F.collection(db, 'items'), logs = F.collection(db, 'log');
  let stops = [], seeded = false;
  const fail = () => { $('status').textContent = 'مشكلة في الاتصال أو الصلاحيات. راجع خطوات التشغيل'; };
  // كل تعديل بيتعمل في transaction عشان لو اتنين خصموا في نفس اللحظة العدد يفضل مظبوط
  const tx = (id, fn) => F.runTransaction(db, async t => {
    const ref = id ? F.doc(col, id) : F.doc(col);
    let cur = null;
    if (id) { const s = await t.get(ref); if (!s.exists()) throw new Error('الصنف اتحذف'); cur = s.data(); }
    const [name, text] = fn(t, ref, cur);
    t.set(F.doc(logs), entry(name, text));
  });
  Au.onAuthStateChanged(auth, user => {
    stops.forEach(s => s()); stops = [];
    $('login').hidden = !!user; $('app').hidden = !user; $('logout').hidden = !user;
    if (!user) { $('status').textContent = 'سجل دخول عشان تشوف المخزن'; return; }
    stops.push(F.onSnapshot(col, { includeMetadataChanges: true }, s => {
      items = s.docs.map(d => ({ id: d.id, ...d.data() }));
      $('status').textContent = s.metadata.fromCache ? 'مفيش اتصال، الأرقام ممكن تكون قديمة' : 'متصل، التحديث بيظهر عند الكل';
      if (!seeded && !s.metadata.fromCache) {
        seeded = true;
        if (s.empty) { const b = F.writeBatch(db); defaults().forEach(({ id, ...d }) => b.set(F.doc(col, id), d)); b.commit().catch(fail); }
      }
      render();
    }, fail));
    stops.push(F.onSnapshot(F.query(logs, F.orderBy('at', 'desc'), F.limit(100)), s => { log = s.docs.map(d => d.data()); render(); }, fail));
  });
  $('login').onsubmit = async e => {
    e.preventDefault();
    try { await Au.signInWithEmailAndPassword(auth, $('email').value, $('pass').value); $('pass').value = ''; }
    catch { toast('الدخول فشل. راجع الإيميل وكلمة السر والنت'); }
  };
  $('logout').onclick = () => Au.signOut(auth);
  return {
    move: (id, d) => tx(id, (t, ref, i) => { t.update(ref, { out: change(i, d) }); return [i.name, `${d > 0 ? 'طلّع' : 'رجّع'} ${Math.abs(d)}`]; }),
    save: (id, cat, name, total) => tx(id, (t, ref, i) => {
      if (i) { if (total < i.out) throw new Error(`فيه ${i.out} برّه، العدد مينفعش يقل عنهم`); t.update(ref, { name, total }); }
      else t.set(ref, { cat, name, total, out: 0 });
      return [name, `حفظ العدد الكلي ${total}`];
    }),
    remove: id => tx(id, (t, ref, i) => { if (i.out) throw new Error('رجّع اللي برّه الأول'); t.delete(ref); return [i.name, 'حذف الصنف']; })
  };
}

(async () => {
  try { store = window.FIREBASE_CONFIG ? await cloudStore(window.FIREBASE_CONFIG) : localStore(); }
  catch { $('status').textContent = 'تعذر تشغيل المزامنة. اتأكد من النت وملف config.js'; }
  if ('serviceWorker' in navigator && location.protocol === 'https:') navigator.serviceWorker.register('sw.js');
})();
