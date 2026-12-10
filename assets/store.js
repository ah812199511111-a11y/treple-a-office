/* Treple A — المقر الافتراضي
   store.js: نموذج البيانات + الحفظ الفعلي + العمليات
   المحور: العميل ← الفكرة/الكريتيف ← التسليم.
   كل البيانات بتتحفظ في localStorage على الجهاز نفسه. مفيش سيرفر ومفيش حساب. */
(function () {
  'use strict';

  var KEY = 'treple-office-v2';

  function uid(p) { return (p || 'id') + '-' + Math.random().toString(36).slice(2, 8) + Date.now().toString(36).slice(-3); }
  function iso(d) { return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); }
  function todayISO() { return iso(new Date()); }
  function addDays(n) { var d = new Date(); d.setDate(d.getDate() + n); return iso(d); }
  function nowISO() { return new Date().toISOString(); }

  var STATUS = {
    'new': { label: 'جديدة', color: '#8fb3c7' },
    'doing': { label: 'قيد التنفيذ', color: '#2BC4D8' },
    'review': { label: 'بانتظار المراجعة', color: '#FFC431' },
    'done': { label: 'مكتملة', color: '#4ad991' }
  };
  var AVAIL = {
    'available': { label: 'متاح', color: '#4ad991' },
    'busy': { label: 'مشغول', color: '#FFC431' },
    'away': { label: 'برا المكتب', color: '#7d8ea0' }
  };
  var STAGES = ['تواصل أول', 'عرض سعر', 'تفاوض', 'اتفاق', 'شغال معايا'];
  var IDEA_STATUS = { 'idea': 'فكرة', 'progress': 'بتتنفذ', 'delivered': 'اتسلّمت' };
  var DEPT_COLORS = ['#FFC431', '#2BC4D8', '#F0A02A', '#5FD3E4', '#A9C7D8', '#E4B24B', '#8FD9E6'];

  function seed() {
    return {
      version: 2,
      company: { name: 'Treple A', field: 'ميديا · كونتنت استراتيجي · بلان · كريتيفز · كونتنت كريتور' },
      departments: [
        { id: 'exec', name: 'الاستراتيجية', color: '#FFC431' },
        { id: 'prod', name: 'الإنتاج والمونتاج', color: '#2BC4D8' },
        { id: 'mkt', name: 'المبيعات والعملاء', color: '#F0A02A' },
        { id: 'cs', name: 'التسليم والمتابعة', color: '#5FD3E4' }
      ],
      members: [
        { id: 'me', name: 'أحمد حسن', title: 'المالك', kind: 'me', deptIds: ['exec', 'mkt'],
          responsibilities: ['بلان واستراتيجية المحتوى', 'متابعة العملاء والتسليم'], availability: 'available',
          lastUpdate: 'أنا اللي شغال على كل حاجة دلوقتي' },
        { id: 'm-sara', name: 'سارة عبد العال', title: 'مديرة حسابات', kind: 'demo', deptIds: ['cs'],
          responsibilities: ['متابعة التسليم', 'تقرير أسبوعي'], availability: 'available', lastUpdate: 'متابعة بيتزا ٦٦' },
        { id: 'm-nour', name: 'نور الديب', title: 'منتجة محتوى', kind: 'demo', deptIds: ['prod'],
          responsibilities: ['كتابة السكربتات', 'مونتاج الريلز'], availability: 'busy', lastUpdate: 'شغالة على ٣ ريلز' },
        { id: 'm-mostafa', name: 'مصطفى فتحي', title: 'تنفيذي مبيعات', kind: 'demo', deptIds: ['mkt'],
          responsibilities: ['عروض الأسعار', 'متابعة العملاء'], availability: 'away', lastUpdate: 'بعت عرض أوركيد' }
      ],
      clients: [
        { id: 'c1', name: 'بيتزا ٦٦', stage: 'شغال معايا', lastContact: addDays(-1), nextAction: 'تسليم أول دفعة ريلز', nextActionDate: addDays(2), contact: '' },
        { id: 'c2', name: 'أوركيد كلينك', stage: 'عرض سعر', lastContact: addDays(-3), nextAction: 'مكالمة متابعة على العرض', nextActionDate: addDays(1), contact: '' },
        { id: 'c3', name: 'كافيه سيدرا', stage: 'تفاوض', lastContact: addDays(-2), nextAction: 'إرسال عرض محدث', nextActionDate: addDays(3), contact: '' },
        { id: 'c4', name: 'مدرسة النيل', stage: 'تواصل أول', lastContact: addDays(-8), nextAction: 'إرسال بروفايل الشركة', nextActionDate: addDays(-1), contact: '' }
      ],
      ideas: [
        { id: 'i1', clientId: 'c1', title: 'سلسلة «٣ دقايق مع العجينة»', note: 'ريلز قصيرة جوه المطبخ، تصوير من فوق.', status: 'progress', createdAt: addDays(-6), taskId: 't2' },
        { id: 'i2', clientId: 'c3', title: 'كريتيف «قهوة الساعة ٧»', note: 'فكرة إعلان يعتمد على لحظة الصبح.', status: 'idea', createdAt: addDays(-2), taskId: '' },
        { id: 'i3', clientId: 'c2', title: 'بلان محتوى ٣٠ يوم للعيادة', note: 'تعليمي ٦٠٪ + ثقة ٤٠٪.', status: 'progress', createdAt: addDays(-9), taskId: 't1' }
      ],
      tasks: [
        { id: 't1', title: 'بلان محتوى ٣٠ يوم', clientId: 'c2', ideaId: 'i3', ownerId: 'me', deptId: 'exec',
          due: addDays(-2), status: 'review', output: 'ملف بلان PDF + تقويم نشر', needsOwnerDecision: false, notes: '',
          createdAt: addDays(-9), updatedAt: addDays(-1),
          handoffs: [{ from: 'm-mostafa', to: 'me', what: 'بريف العميل + تحليل المنافسين', at: addDays(-4) }] },
        { id: 't2', title: 'مونتاج ٣ ريلز', clientId: 'c1', ideaId: 'i1', ownerId: 'me', deptId: 'prod',
          due: todayISO(), status: 'doing', output: '٣ ريلز ٩:١٦ جاهزين للنشر', needsOwnerDecision: false, notes: '',
          createdAt: addDays(-5), updatedAt: addDays(0), handoffs: [] },
        { id: 't3', title: 'تقرير أداء الحملة الأسبوعي', clientId: 'c1', ideaId: '', ownerId: 'me', deptId: 'cs',
          due: todayISO(), status: 'new', output: 'تقرير أرقام + ٣ توصيات', needsOwnerDecision: false, notes: '',
          createdAt: addDays(-1), updatedAt: addDays(-1), handoffs: [] },
        { id: 't4', title: 'كريتيف إعلان سيدرا', clientId: 'c3', ideaId: 'i2', ownerId: 'me', deptId: 'prod',
          due: addDays(2), status: 'new', output: '٣ أفكار كريتيف + سكربت', needsOwnerDecision: false, notes: '',
          createdAt: addDays(-2), updatedAt: addDays(-2), handoffs: [] },
        { id: 't5', title: 'عرض سعر بثلاث باقات', clientId: 'c2', ideaId: '', ownerId: 'me', deptId: 'mkt',
          due: addDays(-1), status: 'review', output: 'عرض سعر PDF', needsOwnerDecision: true, notes: '',
          createdAt: addDays(-6), updatedAt: addDays(-1), handoffs: [] },
        { id: 't6', title: 'بانر + نسخة ستوري', clientId: 'c1', ideaId: '', ownerId: 'me', deptId: 'prod',
          due: addDays(1), status: 'doing', output: 'بانر ١٠٨٠×١٣٥٠ + ستوري', needsOwnerDecision: false, notes: '',
          createdAt: addDays(-3), updatedAt: addDays(0),
          handoffs: [{ from: 'me', to: 'm-sara', what: 'التصميم النهائي', at: addDays(-1) }] },
        { id: 't7', title: 'جدول نشر ديسمبر', clientId: 'c1', ideaId: '', ownerId: 'me', deptId: 'cs',
          due: addDays(3), status: 'new', output: 'جدول ٣٠ يوم', needsOwnerDecision: false, notes: '',
          createdAt: addDays(-1), updatedAt: addDays(-1), handoffs: [] },
        { id: 't8', title: 'مراجعة العقد السنوي', clientId: 'c2', ideaId: '', ownerId: 'me', deptId: 'exec',
          due: addDays(5), status: 'new', output: 'نسخة موقعة أو ملاحظات', needsOwnerDecision: true, notes: '',
          createdAt: addDays(0), updatedAt: addDays(0), handoffs: [] },
        { id: 't9', title: 'فيديو تعريفي ٦٠ ثانية', clientId: 'c4', ideaId: '', ownerId: 'me', deptId: 'prod',
          due: addDays(-6), status: 'done', output: 'فيديو ٦٠ ثانية', needsOwnerDecision: false, notes: '',
          createdAt: addDays(-12), updatedAt: addDays(-6),
          handoffs: [{ from: 'm-nour', to: 'me', what: 'النسخة النهائية', at: addDays(-7) }] }
      ],
      activity: [{ at: nowISO(), text: 'اتعملت النسخة الأولى ببيانات تجريبية' }],
      permissions: {
        team: { editTaskStatus: true, viewAllTasks: true, viewLeads: false, editSettings: false },
        client: { viewOutputs: true, viewInternalNotes: false, viewOtherClients: false }
      },
      settings: { view2d: false, role: 'owner', activeMemberId: 'me', showDemo: true, portalClientId: 'c1' },
      demo: true
    };
  }

  var listeners = [];
  var state = null;
  var saveTimer = null;

  function load() {
    try {
      var raw = localStorage.getItem(KEY);
      if (raw) {
        var parsed = JSON.parse(raw);
        if (parsed && parsed.version === 2) { state = migrate(parsed); return state; }
      }
    } catch (e) { /* بيانات تالفة: نبدأ من جديد */ }
    state = seed();
    persist();
    return state;
  }

  /* ترحيل: أي مفتاح ناقص من نسخة قديمة يتكمّل من الافتراضي */
  function migrate(st) {
    var base = seed();
    Object.keys(base).forEach(function (k) {
      if (st[k] === undefined || st[k] === null) st[k] = base[k];
    });
    ['team', 'client'].forEach(function (r) {
      if (!st.permissions[r]) st.permissions[r] = base.permissions[r];
      Object.keys(base.permissions[r]).forEach(function (k) {
        if (st.permissions[r][k] === undefined) st.permissions[r][k] = base.permissions[r][k];
      });
    });
    if (!st.settings) st.settings = base.settings;
    ['view2d', 'role', 'activeMemberId', 'showDemo', 'portalClientId'].forEach(function (k) {
      if (st.settings[k] === undefined) st.settings[k] = base.settings[k];
    });
    return st;
  }

  function persist() {
    try {
      localStorage.setItem(KEY, JSON.stringify(state));
      if (window.App && window.App.onSaved) window.App.onSaved(new Date());
      return true;
    } catch (e) {
      if (window.App && window.App.onSaveError) window.App.onSaveError(e);
      return false;
    }
  }

  function save() { clearTimeout(saveTimer); saveTimer = setTimeout(persist, 100); notify(); }
  function notify() { listeners.forEach(function (fn) { try { fn(state); } catch (e) { console.error(e); } }); }
  function onChange(fn) { listeners.push(fn); }

  function log(text) { state.activity.unshift({ at: nowISO(), text: text }); state.activity = state.activity.slice(0, 100); }

  /* ---------- أعضاء ---------- */
  function addMember(data) {
    var m = {
      id: uid('m'), name: (data.name || '').trim() || 'عضو جديد', title: (data.title || '').trim() || 'بدون مسمى',
      kind: data.kind || 'real',
      deptIds: (data.deptIds && data.deptIds.length) ? data.deptIds : (state.departments[0] ? [state.departments[0].id] : []),
      responsibilities: (data.responsibilities || []).filter(Boolean),
      availability: data.availability || 'available', lastUpdate: data.lastUpdate || 'لسه مفيش تحديث'
    };
    state.members.push(m);
    log('اتضاف عضو: ' + m.name + ' — ' + m.title);
    save();
    return m;
  }
  function updateMember(id, patch) {
    var m = memberOf(id);
    if (!m) return null;
    Object.keys(patch).forEach(function (k) { m[k] = patch[k]; });
    log('اتعدّل ' + m.name);
    save();
    return m;
  }
  function removeMember(id) {
    var m = memberOf(id);
    if (!m || m.kind === 'me') return false;
    state.tasks.forEach(function (t) {
      if (t.ownerId === id) { t.ownerId = 'me'; t.notes = (t.notes ? t.notes + ' ' : '') + '(كانت مع ' + m.name + ' — رجعتلك)'; }
    });
    state.members = state.members.filter(function (x) { return x.id !== id; });
    log('اتشال ' + m.name + ' — مهامه رجعتلك');
    save();
    return true;
  }

  /* ---------- أقسام / أدوار ---------- */
  function addDepartment(name, color) {
    var d = { id: uid('d'), name: (name || '').trim() || 'دور جديد', color: color || DEPT_COLORS[state.departments.length % DEPT_COLORS.length] };
    state.departments.push(d);
    log('اتضاف دور: ' + d.name);
    save();
    return d;
  }
  function updateDepartment(id, patch) {
    var d = state.departments.find(function (x) { return x.id === id; });
    if (!d) return null;
    Object.keys(patch).forEach(function (k) { d[k] = patch[k]; });
    save();
    return d;
  }
  function removeDepartment(id) {
    var d = state.departments.find(function (x) { return x.id === id; });
    if (!d) return false;
    state.members.forEach(function (m) { m.deptIds = (m.deptIds || []).filter(function (x) { return x !== id; }); });
    state.tasks.forEach(function (t) { if (t.deptId === id) t.deptId = ''; });
    state.departments = state.departments.filter(function (x) { return x.id !== id; });
    log('اتشال دور: ' + d.name);
    save();
    return true;
  }

  /* ---------- عملاء ---------- */
  function addClient(data) {
    var c = {
      id: uid('c'), name: (data.name || '').trim() || 'عميل جديد', stage: data.stage || STAGES[0],
      lastContact: data.lastContact || todayISO(), nextAction: data.nextAction || '',
      nextActionDate: data.nextActionDate || addDays(3), contact: data.contact || ''
    };
    state.clients.push(c);
    log('اتضاف عميل: ' + c.name);
    save();
    return c;
  }
  function updateClient(id, patch) {
    var c = clientOf(id);
    if (!c) return null;
    Object.keys(patch).forEach(function (k) { c[k] = patch[k]; });
    save();
    return c;
  }
  function removeClient(id) {
    var c = clientOf(id);
    if (!c) return false;
    state.clients = state.clients.filter(function (x) { return x.id !== id; });
    state.tasks.forEach(function (t) { if (t.clientId === id) t.clientId = ''; });
    state.ideas = state.ideas.filter(function (i) { return i.clientId !== id; });
    log('اتشال العميل: ' + c.name);
    save();
    return true;
  }

  /* ---------- أفكار ---------- */
  function addIdea(data) {
    var i = {
      id: uid('i'), clientId: data.clientId || '', title: (data.title || '').trim() || 'فكرة جديدة',
      note: data.note || '', status: data.status || 'idea', createdAt: todayISO(), taskId: data.taskId || ''
    };
    state.ideas.push(i);
    log('اتضافت فكرة: ' + i.title);
    save();
    return i;
  }
  function updateIdea(id, patch) {
    var i = state.ideas.find(function (x) { return x.id === id; });
    if (!i) return null;
    Object.keys(patch).forEach(function (k) { i[k] = patch[k]; });
    save();
    return i;
  }
  function removeIdea(id) {
    state.ideas = state.ideas.filter(function (x) { return x.id !== id; });
    save();
    return true;
  }

  /* ---------- مهام ---------- */
  function addTask(data) {
    var t = {
      id: uid('t'), title: (data.title || '').trim() || 'مهمة جديدة',
      clientId: data.clientId || '', ideaId: data.ideaId || '',
      ownerId: data.ownerId || 'me', deptId: data.deptId || deptOf(data.ownerId || 'me'),
      due: data.due || todayISO(), status: data.status || 'new', output: data.output || '',
      notes: data.notes || '', needsOwnerDecision: !!data.needsOwnerDecision,
      createdAt: todayISO(), updatedAt: todayISO(), handoffs: []
    };
    state.tasks.push(t);
    if (t.ideaId) { var idea = state.ideas.find(function (x) { return x.id === t.ideaId; }); if (idea) { idea.taskId = t.id; idea.status = 'progress'; } }
    log('اتضافت مهمة: ' + t.title + ' — ' + clientName(t.clientId));
    save();
    return t;
  }
  function updateTask(id, patch) {
    var t = taskOf(id);
    if (!t) return null;
    Object.keys(patch).forEach(function (k) { t[k] = patch[k]; });
    t.updatedAt = todayISO();
    if (patch.ownerId) t.deptId = deptOf(patch.ownerId);
    if (t.status === 'done' && t.ideaId) { var idea = state.ideas.find(function (x) { return x.id === t.ideaId; }); if (idea) idea.status = 'delivered'; }
    save();
    return t;
  }
  function removeTask(id) {
    var t = taskOf(id);
    if (!t) return false;
    state.tasks = state.tasks.filter(function (x) { return x.id !== id; });
    log('اتشالت مهمة: ' + t.title);
    save();
    return true;
  }
  /* التسليم: مين سلّم، إيه اللي اتسلّم، مين عليه الخطوة الجاية */
  function handoffTask(id, payload) {
    var t = taskOf(id);
    if (!t) return null;
    var entry = { from: t.ownerId || '', to: payload.toOwnerId || '', what: payload.what || '', at: todayISO() };
    t.handoffs.push(entry);
    if (payload.toOwnerId) { t.ownerId = payload.toOwnerId; t.deptId = deptOf(payload.toOwnerId); }
    if (payload.status) t.status = payload.status;
    t.updatedAt = todayISO();
    log('تسليم: ' + t.title + ' من ' + nameOf(entry.from) + ' إلى ' + nameOf(entry.to));
    save();
    return t;
  }

  function nameOf(id) { var m = memberOf(id); return m ? m.name : 'بدون مسؤول'; }
  function memberOf(id) { return state.members.find(function (x) { return x.id === id; }) || null; }
  function taskOf(id) { return state.tasks.find(function (x) { return x.id === id; }) || null; }
  function clientOf(id) { return state.clients.find(function (x) { return x.id === id; }) || null; }
  function clientName(id) { var c = clientOf(id); return c ? c.name : 'بدون عميل'; }
  function deptOf(memberId) { var m = memberOf(memberId); return m && m.deptIds && m.deptIds.length ? m.deptIds[0] : ''; }
  function deptName(id) { var d = state.departments.find(function (x) { return x.id === id; }); return d ? d.name : 'بدون دور'; }
  function deptColor(id) { var d = state.departments.find(function (x) { return x.id === id; }); return d ? d.color : '#7d8ea0'; }

  /* ---------- استعلامات اللوحات ---------- */
  function isOverdue(t) { return t.status !== 'done' && t.due && t.due < todayISO(); }
  function isToday(t) { return t.status !== 'done' && t.due === todayISO(); }
  function todayBoard() {
    return {
      overdue: state.tasks.filter(isOverdue),
      today: state.tasks.filter(isToday),
      waitingOwner: state.tasks.filter(function (t) { return t.status !== 'done' && t.needsOwnerDecision; }),
      inReview: state.tasks.filter(function (t) { return t.status === 'review'; })
    };
  }

  /* ---------- بوابة العميل: لقطة مفلترة ---------- */
  function portalSnapshot(clientId) {
    var c = clientOf(clientId);
    if (!c) return null;
    var tasks = state.tasks.filter(function (t) { return t.clientId === clientId; }).map(function (t) {
      return { title: t.title, status: t.status, due: t.due, output: t.output, updatedAt: t.updatedAt };
    });
    var ideas = state.ideas.filter(function (i) { return i.clientId === clientId && i.status !== 'idea'; })
      .map(function (i) { return { title: i.title, status: i.status }; });
    return {
      v: 1, company: state.company.name, client: c.name, stage: c.stage,
      nextAction: c.nextAction, nextActionDate: c.nextActionDate,
      updatedAt: todayISO(), tasks: tasks, ideas: ideas
    };
  }

  function setSetting(k, v) { state.settings[k] = v; save(); }

  function resetDemo() {
    var fresh = seed();
    Object.keys(fresh).forEach(function (k) { state[k] = fresh[k]; });
    save();
  }
  function clearDemo() {
    state.members = state.members.filter(function (m) { return m.kind === 'me'; });
    state.tasks = [];
    state.ideas = [];
    state.clients = [];
    state.activity = [{ at: nowISO(), text: 'اتمسحت البيانات التجريبية — المقر بقى فاضي' }];
    state.demo = false;
    save();
  }

  function exportJSON() { return JSON.stringify(state, null, 2); }
  function importJSON(text) {
    var parsed = JSON.parse(text);
    if (!parsed || !parsed.members || !parsed.departments) throw new Error('الملف مش نسخة احتياطية صالحة');
    Object.keys(parsed).forEach(function (k) { state[k] = parsed[k]; });
    save();
    return true;
  }

  window.Store = {
    KEY: KEY, STATUS: STATUS, AVAIL: AVAIL, STAGES: STAGES, IDEA_STATUS: IDEA_STATUS, DEPT_COLORS: DEPT_COLORS,
    load: load, save: save, persist: persist, onChange: onChange, state: function () { return state; },
    addMember: addMember, updateMember: updateMember, removeMember: removeMember,
    addDepartment: addDepartment, updateDepartment: updateDepartment, removeDepartment: removeDepartment,
    addClient: addClient, updateClient: updateClient, removeClient: removeClient,
    addIdea: addIdea, updateIdea: updateIdea, removeIdea: removeIdea,
    addTask: addTask, updateTask: updateTask, removeTask: removeTask, handoffTask: handoffTask,
    nameOf: nameOf, memberOf: memberOf, taskOf: taskOf, clientOf: clientOf, clientName: clientName,
    deptOf: deptOf, deptName: deptName, deptColor: deptColor,
    isOverdue: isOverdue, isToday: isToday, todayBoard: todayBoard, portalSnapshot: portalSnapshot,
    setSetting: setSetting, resetDemo: resetDemo, clearDemo: clearDemo,
    exportJSON: exportJSON, importJSON: importJSON,
    todayISO: todayISO, addDays: addDays, nowISO: nowISO, uid: uid
  };
})();
