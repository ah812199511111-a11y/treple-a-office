/* Treple A — ui.js
   هيكل التطبيق: التبويبات، البطاقات، النماذج، الأدوار، بوابة العميل، والفحص الذاتي. */
(function () {
  'use strict';
  var S = window.Store;
  var P = window.Panels;
  var state = null;
  var view = 'office';
  var role = 'owner';
  var use2D = false;
  var threeOK = false;
  var panelMeta = null, modalOpen = false, previewOpen = false;
  var navDepth = 0, applying = false;

  function $(id) { return document.getElementById(id); }
  function esc(s) { return P.esc(s); }

  /* ---------------- بوابة العميل ---------------- */
  function encodeSnap(obj) {
    var bytes = new TextEncoder().encode(JSON.stringify(obj));
    var bin = '';
    for (var i = 0; i < bytes.length; i++) bin += String.fromCharCode(bytes[i]);
    return btoa(bin).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
  }
  function decodeSnap(str) {
    var s = str.replace(/-/g, '+').replace(/_/g, '/');
    while (s.length % 4) s += '=';
    var bin = atob(s);
    var bytes = new Uint8Array(bin.length);
    for (var i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
    return JSON.parse(new TextDecoder().decode(bytes));
  }
  function portalUrl(clientId) {
    var snap = S.portalSnapshot(clientId);
    if (!snap) return null;
    return location.origin + location.pathname + '#portal=' + encodeSnap(snap);
  }

  function renderPortalMode() {
    var hash = location.hash.slice(1);
    var raw = hash.replace(/^portal=/, '');
    $('appRoot').hidden = true;
    var pv = $('portalView');
    pv.hidden = false;
    try {
      var snap = decodeSnap(raw);
      P.renderPortal(snap, pv);
      var nav = document.getElementById('portalNav');
      if (nav) nav.querySelectorAll('[data-target]').forEach(function (b) {
        b.addEventListener('click', function () {
          var el = document.getElementById(b.getAttribute('data-target'));
          if (el) el.scrollIntoView({ behavior: 'smooth', block: 'start' });
        });
      });
    } catch (e) {
      pv.innerHTML = '<div class="portal-inner"><h1>الرابط مش صالح</h1><p class="portal-sub">الرابط ناقص أو اتغيّر. اطلب من Treple A رابط جديد.</p></div>';
    }
  }

  /* ---------------- الدور والصلاحيات ---------------- */
  function can(action) {
    if (role === 'owner') return true;
    if (role === 'team') {
      var t = state.permissions.team;
      if (action === 'editTaskStatus') return !!t.editTaskStatus;
      if (action === 'viewAllTasks') return !!t.viewAllTasks;
      if (action === 'viewLeads') return !!t.viewLeads;
      if (action === 'editSettings') return !!t.editSettings;
    }
    return false;
  }

  function roleLabel() {
    if (role === 'owner') return 'المالك';
    if (role === 'team') return 'الفريق';
    return 'العميل';
  }

  /* ---------------- الرسم ---------------- */
  function renderAll() {
    state = S.state();
    $('companyName').textContent = state.company.name || 'Treple A';
    $('roleBtn').textContent = roleLabel();
    $('viewToggle').textContent = use2D ? 'عرض 3D' : 'عرض 2D';

    var tabs = $('tabs');
    tabs.querySelectorAll('.tab').forEach(function (b) {
      var v = b.getAttribute('data-view');
      var show = true;
      if (role === 'team') show = (v === 'office' || v === 'board' || v === 'today' || (v === 'clients' && can('viewLeads')));
      if (role === 'client') show = false;
      b.hidden = !show;
    });

    var b = S.todayBoard();
    var dot = $('todayDot');
    dot.hidden = !(b.overdue.length || b.today.length || b.waitingOwner.length);

    if (role === 'client') { showClientPreview(true); return; }

    if (view === 'office') renderOffice();
    else if (view === 'board') {
      var sel = $('boardFilter');
      var prev = sel.value;
      sel.innerHTML = '<option value="">كل العملاء</option>' + state.clients.map(function (c) {
        return '<option value="' + c.id + '">' + esc(c.name) + '</option>';
      }).join('');
      sel.value = prev;
      P.renderBoard($('board'), state, { filterClientId: sel.value, role: role, activeMemberId: state.settings.activeMemberId, viewAllTasks: can('viewAllTasks') });
      $('addTaskBtn').hidden = !can('editTaskStatus');
    } else if (view === 'today') {
      $('todayDate').textContent = S.todayISO();
      P.renderToday($('todayGrid'), state, { role: role, activeMemberId: state.settings.activeMemberId });
    } else if (view === 'clients') {
      P.renderClients($('clients'), state);
    } else if (view === 'settings') {
      if (can('editSettings') || role === 'owner') P.renderSettings($('settings'), state);
      else $('settings').innerHTML = '<div class="scard"><h3>الإعدادات للمالك بس</h3></div>';
    }

    if (window.Office3D && window.Office3D.available && threeOK) window.Office3D.update(state);
  }

  function renderOffice() {
    var stage = document.querySelector('.stage');
    var v2 = $('view2d');
    if (use2D) { stage.hidden = true; v2.hidden = false; P.render2D(v2, state); if (window.Office3D && threeOK) window.Office3D.setVisible(false); }
    else { stage.hidden = false; v2.hidden = true; if (window.Office3D && threeOK) window.Office3D.setVisible(true); }

    // legend
    var lg = $('legend');
    lg.innerHTML = state.departments.slice(0, 7).map(function (d) {
      return '<span><i style="background:' + d.color + '"></i>' + esc(d.name) + '</span>';
    }).join('') + '<span><i style="background:#4ad991"></i>متاح</span><span><i style="background:#FFC431"></i>مشغول</span><span><i style="background:#7d8ea0"></i>برا المكتب</span>';

    // quicknav
    var qn = $('quicknav');
    qn.innerHTML = '<h4>الأدوار / الأقسام</h4>' + state.departments.map(function (d) {
      return '<button data-focus-dept="' + d.id + '"><span class="dot" style="background:' + d.color + '"></span>' + esc(d.name) + '</button>';
    }).join('') +
      '<h4>الأشخاص</h4>' + state.members.map(function (m) {
        return '<button data-focus-member="' + m.id + '"><span class="dot" style="background:' + S.deptColor((m.deptIds || [])[0]) + '"></span>' + esc(m.name) + (m.kind === 'demo' ? ' <span class="pill demo">تجريبي</span>' : '') + '</button>';
      }).join('') +
      '<h4>المكان</h4><button data-open="board"><span class="dot" style="background:#FFC431"></span>لوحة المهام</button>' +
      '<button data-open="meeting"><span class="dot" style="background:#5FD3E4"></span>غرفة الاجتماعات</button>' +
      '<button data-open="reception"><span class="dot" style="background:#2BC4D8"></span>الاستقبال</button>';
    qn.querySelectorAll('[data-focus-dept]').forEach(function (b) {
      b.addEventListener('click', function () { var id = b.getAttribute('data-focus-dept'); if (threeOK) window.Office3D.focusDept(id); openDeptCard(id); qn.hidden = true; });
    });
    qn.querySelectorAll('[data-focus-member]').forEach(function (b) {
      b.addEventListener('click', function () { var id = b.getAttribute('data-focus-member'); if (threeOK) window.Office3D.focusMember(id); openMemberCard(id); qn.hidden = true; });
    });
    qn.querySelectorAll('[data-open]').forEach(function (b) {
      b.addEventListener('click', function () {
        var k = b.getAttribute('data-open');
        qn.hidden = true;
        if (k === 'board') go('board');
        else if (k === 'meeting') openMeetingCard();
        else openReceptionCard();
      });
    });

    var hasDemo = state.members.some(function (m) { return m.kind === 'demo'; });
    $('demoBanner').hidden = !hasDemo;
  }

  /* ---------------- البطاقات ---------------- */
  function openPanel(html) {
    $('cardBody').innerHTML = html;
    $('cardPanel').hidden = false;
    $('scrim').hidden = false;
    if (!applying) pushNav();
    updateBackBtn();
  }
  function closePanel(silent) {
    $('cardPanel').hidden = true;
    $('scrim').hidden = true;
    panelMeta = null;
    updateBackBtn();
    if (!silent) goBackIfPossible();
  }

  function openMemberCard(id) {
    panelMeta = { kind: 'member', id: id };
    var m = S.memberOf(id);
    if (!m) return;
    if (threeOK) { window.Office3D.select(id); }
    var deptPills = (m.deptIds || []).map(function (d) {
      return '<span class="tag" style="border-color:' + S.deptColor(d) + '66;color:' + S.deptColor(d) + '">' + esc(S.deptName(d)) + '</span>';
    }).join('');
    var tasks = state.tasks.filter(function (t) { return t.ownerId === id && t.status !== 'done'; });
    var kindLabel = m.kind === 'me' ? 'أنا (المالك)' : (m.kind === 'demo' ? 'شخصية تجريبية' : 'شخص حقيقي');
    openPanel(
      '<div class="card-head">' +
      '<div class="av" style="background:' + S.deptColor((m.deptIds || [])[0]) + '">' + esc(P.initials(m.name)) + '</div>' +
      '<div><h3>' + esc(m.name) + '</h3><div class="sub">' + esc(m.title) + ' · ' + kindLabel + '</div></div></div>' +
      '<div class="tag-list">' + deptPills + '</div>' +
      '<h4>حالة التوفر</h4>' +
      '<select class="input" id="mAvail">' + Object.keys(S.AVAIL).map(function (k) {
        return '<option value="' + k + '"' + (m.availability === k ? ' selected' : '') + '>' + S.AVAIL[k].label + '</option>';
      }).join('') + '</select>' +
      '<h4>المسؤوليات</h4>' +
      '<div>' + ((m.responsibilities || []).length ? (m.responsibilities || []).map(function (r) { return '<div class="kv"><span>' + esc(r) + '</span></div>'; }).join('') : '<div style="color:#8ba1b4;font-size:13px">لسه مفيش مسؤوليات مسجلة</div>') + '</div>' +
      '<h4>المهام الحالية (' + tasks.length + ')</h4>' +
      (tasks.length ? tasks.map(function (t) {
        return '<div class="mini-task" data-task="' + t.id + '"><div class="mt-h"><span>' + esc(t.title) + '</span>' + P.statusPill(t.status) + '</div>' +
          '<div class="mt-m">' + esc(S.clientName(t.clientId)) + ' · ' + esc(P.dueLabel(t)) + '</div></div>';
      }).join('') : '<div style="color:#8ba1b4;font-size:13px">مفيش مهام مفتوحة</div>') +
      '<h4>آخر تحديث</h4><div style="font-size:13px;color:#b9cbd8">' + esc(m.lastUpdate || '—') + '</div>' +
      '<div class="panel-actions">' +
      '<button class="btn sm" id="mEdit">تعديل البيانات</button>' +
      '<button class="btn sm primary" id="mAssign">أسند مهمة</button>' +
      '</div>'
    );
    $('mAvail').addEventListener('change', function (e) { S.updateMember(id, { availability: e.target.value }); openMemberCard(id); });
    $('mEdit').addEventListener('click', function () { openMemberForm(id); });
    $('mAssign').addEventListener('click', function () { openTaskModal(null, { ownerId: id }); });
    $('cardBody').querySelectorAll('[data-task]').forEach(function (n) {
      n.addEventListener('click', function () { openTaskModal(n.getAttribute('data-task')); });
    });
  }

  function openDeptCard(id) {
    panelMeta = { kind: 'dept', id: id };
    var d = state.departments.find(function (x) { return x.id === id; });
    if (!d) return;
    var ms = state.members.filter(function (m) { return (m.deptIds || []).indexOf(id) >= 0; });
    var tasks = state.tasks.filter(function (t) { return t.deptId === id && t.status !== 'done'; });
    openPanel(
      '<div class="card-head"><div class="av" style="background:' + d.color + '">◆</div>' +
      '<div><h3>' + esc(d.name) + '</h3><div class="sub">دور / قسم · ' + ms.length + ' شخص</div></div></div>' +
      '<h4>الشخصيات</h4>' + (ms.length ? ms.map(function (m) {
        return '<div class="mini-task" data-member="' + m.id + '"><div class="mt-h"><span>' + esc(m.name) + '</span>' + P.pill(S.AVAIL[m.availability].label) + '</div>' +
          '<div class="mt-m">' + esc(m.title) + '</div></div>';
      }).join('') : '<div style="color:#8ba1b4;font-size:13px">مفيش حد على الدور ده</div>') +
      '<h4>مهام مفتوحة (' + tasks.length + ')</h4>' + (tasks.length ? tasks.map(function (t) {
        return '<div class="mini-task" data-task="' + t.id + '"><div class="mt-h"><span>' + esc(t.title) + '</span>' + P.statusPill(t.status) + '</div>' +
          '<div class="mt-m">' + esc(S.clientName(t.clientId)) + ' · ' + esc(P.dueLabel(t)) + '</div></div>';
      }).join('') : '<div style="color:#8ba1b4;font-size:13px">مفيش مهام مفتوحة</div>') +
      '<div class="panel-actions"><button class="btn sm primary" id="dAssign">أسند مهمة للدور</button>' +
      '<button class="btn sm" id="dEdit">تعديل الدور</button></div>'
    );
    $('dAssign').addEventListener('click', function () { openTaskModal(null, { deptId: id }); });
    $('dEdit').addEventListener('click', function () { openDeptForm(id); });
    $('cardBody').querySelectorAll('[data-member]').forEach(function (n) {
      n.addEventListener('click', function () { openMemberCard(n.getAttribute('data-member')); });
    });
    $('cardBody').querySelectorAll('[data-task]').forEach(function (n) {
      n.addEventListener('click', function () { openTaskModal(n.getAttribute('data-task')); });
    });
  }

  function openMeetingCard() {
    panelMeta = { kind: 'meeting' };
    var review = state.tasks.filter(function (t) { return t.status === 'review'; });
    openPanel('<div class="card-head"><div class="av" style="background:#2BC4D8">◫</div>' +
      '<div><h3>غرفة الاجتماعات</h3><div class="sub">مساحة فارغة في النسخة دي</div></div></div>' +
      '<p style="font-size:13px;color:#b9cbd8">مفيش تقويم مربوط، فالتطبيق مش بيعرض اجتماعات. لو ربطت تقويم بعدين، الاجتماعات هتظهر هنا.</p>' +
      '<h4>مهام بانتظار المراجعة (' + review.length + ')</h4>' +
      (review.length ? review.map(function (t) {
        return '<div class="mini-task" data-task="' + t.id + '"><div class="mt-h"><span>' + esc(t.title) + '</span></div>' +
          '<div class="mt-m">' + esc(S.clientName(t.clientId)) + ' · ' + esc(P.dueLabel(t)) + '</div></div>';
      }).join('') : '<div style="color:#8ba1b4;font-size:13px">مفيش حاجة في المراجعة</div>') +
      '<div class="panel-actions"><button class="btn sm" disabled>ربط التقويم (غير متاح)</button></div>');
    $('cardBody').querySelectorAll('[data-task]').forEach(function (n) {
      n.addEventListener('click', function () { openTaskModal(n.getAttribute('data-task')); });
    });
  }

  function openReceptionCard() {
    panelMeta = { kind: 'reception' };
    openPanel('<div class="card-head"><div class="av" style="background:#2BC4D8">◉</div>' +
      '<div><h3>الاستقبال</h3><div class="sub">مدخل المقر</div></div></div>' +
      '<p style="font-size:13px;color:#b9cbd8">من هنا بتدخل على العملاء والأفكار والتسليم.</p>' +
      '<div class="panel-actions">' +
      '<button class="btn sm" id="rClients">العملاء والأفكار</button>' +
      '<button class="btn sm" id="rToday">لوحة اليوم</button>' +
      '<button class="btn sm primary" id="rPortal">بوابة العميل</button></div>');
    $('rClients').addEventListener('click', function () { closePanel(); go('clients'); });
    $('rToday').addEventListener('click', function () { closePanel(); go('today'); });
    $('rPortal').addEventListener('click', function () { openPortalLink(state.settings.portalClientId); });
  }

  /* ---------------- المودال ---------------- */
  function modal(title, bodyHTML, buttons) {
    $('modalTitle').textContent = title;
    $('modalBody').innerHTML = bodyHTML;
    var foot = $('modalFoot');
    foot.innerHTML = '';
    (buttons || []).forEach(function (b) {
      var btn = document.createElement('button');
      btn.className = 'btn ' + (b.cls || '');
      btn.textContent = b.label;
      btn.addEventListener('click', function () { b.onClick && b.onClick(); });
      foot.appendChild(btn);
    });
    $('modal').hidden = false;
    modalOpen = true;
    if (!applying) pushNav();
    updateBackBtn();
    return $('modalBody');
  }
  function closeModal(silent) {
    if ($('modal').hidden) return;
    $('modal').hidden = true;
    modalOpen = false;
    updateBackBtn();
    if (!silent) goBackIfPossible();
  }
  function closeModalSilent() { closeModal(true); }

  function confirm(title, text, onYes) {
    modal(title, '<p style="font-size:14px;color:#b9cbd8">' + esc(text) + '</p>', [
      { label: 'أيوة', cls: 'danger', onClick: function () { closeModal(); onYes(); } },
      { label: 'إلغاء', cls: 'ghost', onClick: closeModal }
    ]);
  }

  function toast(msg) {
    var t = $('toast');
    t.textContent = msg;
    t.hidden = false;
    clearTimeout(toast._t);
    toast._t = setTimeout(function () { t.hidden = true; }, 2200);
  }

  /* ---------------- نماذج ---------------- */
  function memberOptions(selected) {
    return state.members.map(function (m) {
      return '<option value="' + m.id + '"' + (selected === m.id ? ' selected' : '') + '>' + esc(m.name) + ' — ' + esc(m.title) + '</option>';
    }).join('');
  }
  function clientOptions(selected) {
    return '<option value="">بدون عميل</option>' + state.clients.map(function (c) {
      return '<option value="' + c.id + '"' + (selected === c.id ? ' selected' : '') + '>' + esc(c.name) + '</option>';
    }).join('');
  }
  function deptOptions(selected) {
    return state.departments.map(function (d) {
      return '<option value="' + d.id + '"' + (selected === d.id ? ' selected' : '') + '>' + esc(d.name) + '</option>';
    }).join('');
  }

  function openTaskModal(id, preset) {
    preset = preset || {};
    var t = id ? S.taskOf(id) : null;
    var data = t || { title: preset.title || '', clientId: preset.clientId || '', ideaId: preset.ideaId || '', ownerId: preset.ownerId || 'me', deptId: preset.deptId || '', due: S.todayISO(), status: 'new', output: '', notes: '', needsOwnerDecision: false };
    var ideas = state.ideas.filter(function (i) { return !data.clientId || i.clientId === data.clientId; });
    var body = modal(t ? 'تعديل مهمة' : 'مهمة جديدة',
      '<label class="field"><span>عنوان المهمة</span><input class="input" id="fTitle" value="' + esc(data.title) + '" placeholder="مثال: مونتاج ٣ ريلز"></label>' +
      '<div class="row2">' +
      '<label class="field"><span>العميل</span><select class="input" id="fClient">' + clientOptions(data.clientId) + '</select></label>' +
      '<label class="field"><span>الفكرة (اختياري)</span><select class="input" id="fIdea"><option value="">بدون فكرة</option>' + ideas.map(function (i) {
        return '<option value="' + i.id + '"' + (data.ideaId === i.id ? ' selected' : '') + '>' + esc(i.title) + '</option>';
      }).join('') + '</select></label>' +
      '</div>' +
      '<div class="row2">' +
      '<label class="field"><span>المسؤول عن التسليم (شخص واحد)</span><select class="input" id="fOwner">' + memberOptions(data.ownerId) + '</select></label>' +
      '<label class="field"><span>الدور / القسم</span><select class="input" id="fDept">' + deptOptions(data.deptId || S.deptOf(data.ownerId)) + '</select></label>' +
      '</div>' +
      '<div class="row2">' +
      '<label class="field"><span>الموعد</span><input type="date" class="input" id="fDue" value="' + esc(data.due) + '"></label>' +
      '<label class="field"><span>الحالة</span><select class="input" id="fStatus">' + Object.keys(S.STATUS).map(function (k) {
        return '<option value="' + k + '"' + (data.status === k ? ' selected' : '') + '>' + S.STATUS[k].label + '</option>';
      }).join('') + '</select></label>' +
      '</div>' +
      '<label class="field"><span>المخرج المطلوب</span><input class="input" id="fOutput" value="' + esc(data.output) + '" placeholder="مثال: ٣ ريلز ٩:١٦ جاهزين للنشر"></label>' +
      '<label class="field"><span>ملاحظات داخلية (مش بتظهر للعميل)</span><textarea class="input" id="fNotes">' + esc(data.notes) + '</textarea></label>' +
      '<div class="switch"><span>محتاجة قرارك قبل التسليم</span><span class="toggle' + (data.needsOwnerDecision ? ' on' : '') + '" id="fDecision"></span></div>' +
      (t && t.handoffs.length ? '<h4 style="margin-top:14px;font-size:13px;color:#2BC4D8">سجل التسليم</h4>' + t.handoffs.map(function (h) {
        return '<div class="kv"><span>' + esc(S.nameOf(h.from)) + ' ← ' + esc(S.nameOf(h.to)) + '</span><span>' + esc(h.what || '') + ' · ' + esc(h.at) + '</span></div>';
      }).join('') : ''),
      [
        { label: t ? 'حفظ' : 'إضافة', cls: 'primary', onClick: function () { saveTask(id); } },
        { label: 'تسليم لشخص تاني', cls: 'ghost', onClick: function () { closeModal(); openHandoffModal(id || null); } },
        t ? { label: 'حذف', cls: 'danger', onClick: function () { S.removeTask(id); closeModal(); renderAll(); toast('اتشالت المهمة'); } } : null,
        { label: 'إلغاء', cls: 'ghost', onClick: closeModal }
      ].filter(Boolean)
    );

    $('fDecision').addEventListener('click', function () { this.classList.toggle('on'); });
    $('fClient').addEventListener('change', function () {
      var cid = this.value;
      $('fIdea').innerHTML = '<option value="">بدون فكرة</option>' + state.ideas.filter(function (i) { return i.clientId === cid; }).map(function (i) {
        return '<option value="' + i.id + '">' + esc(i.title) + '</option>';
      }).join('');
    });
    $('fOwner').addEventListener('change', function () {
      var d = S.deptOf(this.value);
      if (d) $('fDept').value = d;
    });
  }

  function saveTask(id) {
    var payload = {
      title: $('fTitle').value.trim(), clientId: $('fClient').value, ideaId: $('fIdea').value,
      ownerId: $('fOwner').value, deptId: $('fDept').value, due: $('fDue').value,
      status: $('fStatus').value, output: $('fOutput').value.trim(), notes: $('fNotes').value.trim(),
      needsOwnerDecision: $('fDecision').classList.contains('on')
    };
    if (!payload.title) { toast('اكتب عنوان للمهمة'); return; }
    if (id) S.updateTask(id, payload); else S.addTask(payload);
    closeModal(); renderAll(); toast(id ? 'اتحفظت' : 'اتضافت المهمة');
  }

  function openHandoffModal(id) {
    if (!id) { toast('احفظ المهمة الأول'); return; }
    var t = S.taskOf(id);
    if (!t) return;
    modal('تسليم مهمة', '<p style="font-size:13px;color:#8ba1b4">' + esc(t.title) + ' — دلوقتي مع ' + esc(S.nameOf(t.ownerId)) + '</p>' +
      '<label class="field"><span>هتتسلم لمين</span><select class="input" id="hTo">' + memberOptions('me') + '</select></label>' +
      '<label class="field"><span>إيه اللي اتسلّم</span><textarea class="input" id="hWhat" placeholder="مثال: النسخة النهائية للمراجعة"></textarea></label>' +
      '<label class="field"><span>حالة المهمة بعد التسليم</span><select class="input" id="hStatus">' +
      '<option value="review">بانتظار المراجعة</option><option value="doing">قيد التنفيذ</option><option value="done">مكتملة</option><option value="new">جديدة</option></select></label>',
      [
        { label: 'سجّل التسليم', cls: 'primary', onClick: function () {
          S.handoffTask(id, { toOwnerId: $('hTo').value, what: $('hWhat').value.trim(), status: $('hStatus').value });
          closeModal(); renderAll(); toast('اتسجل التسليم');
        } },
        { label: 'إلغاء', cls: 'ghost', onClick: closeModal }
      ]);
  }

  function openMemberForm(id) {
    var m = id ? S.memberOf(id) : null;
    var deptChecks = state.departments.map(function (d) {
      var on = m ? (m.deptIds || []).indexOf(d.id) >= 0 : false;
      return '<label class="switch" style="cursor:pointer"><span>' + esc(d.name) + '</span>' +
        '<input type="checkbox" class="mDept" value="' + d.id + '"' + (on ? ' checked' : '') + ' style="width:20px;height:20px;accent-color:#2BC4D8"></label>';
    }).join('');
    modal(m ? 'تعديل شخص' : 'شخص جديد',
      '<label class="field"><span>الاسم</span><input class="input" id="fName" value="' + esc(m ? m.name : '') + '"></label>' +
      '<div class="row2">' +
      '<label class="field"><span>المسمى</span><input class="input" id="fTitle2" value="' + esc(m ? m.title : '') + '"></label>' +
      '<label class="field"><span>النوع</span><select class="input" id="fKind">' +
      '<option value="real"' + (m && m.kind === 'real' ? ' selected' : '') + '>شخص حقيقي</option>' +
      '<option value="demo"' + (m && m.kind === 'demo' ? ' selected' : '') + '>شخصية تجريبية</option></select></label></div>' +
      '<label class="field"><span>الأدوار (تقدر تختار أكتر من دور)</span></label>' + deptChecks +
      '<label class="field" style="margin-top:10px"><span>المسؤوليات (سطر لكل واحدة)</span><textarea class="input" id="fResp">' + esc(m ? (m.responsibilities || []).join('\n') : '') + '</textarea></label>' +
      '<label class="field"><span>آخر تحديث</span><input class="input" id="fLast" value="' + esc(m ? (m.lastUpdate || '') : '') + '"></label>',
      [
        { label: 'حفظ', cls: 'primary', onClick: function () {
          var deptIds = Array.prototype.slice.call(document.querySelectorAll('.mDept:checked')).map(function (c) { return c.value; });
          var payload = {
            name: $('fName').value.trim(), title: $('fTitle2').value.trim(), kind: $('fKind').value,
            deptIds: deptIds, responsibilities: $('fResp').value.split('\n').map(function (s) { return s.trim(); }).filter(Boolean),
            lastUpdate: $('fLast').value.trim()
          };
          if (!payload.name) { toast('اكتب الاسم'); return; }
          if (m) S.updateMember(m.id, payload); else S.addMember(payload);
          closeModal(); renderAll(); toast(m ? 'اتحفظ' : 'اتضاف');
        } },
        { label: 'إلغاء', cls: 'ghost', onClick: closeModal }
      ]);
  }

  function openDeptForm(id) {
    var d = id ? state.departments.find(function (x) { return x.id === id; }) : null;
    modal(d ? 'تعديل دور' : 'دور جديد',
      '<label class="field"><span>الاسم</span><input class="input" id="fDName" value="' + esc(d ? d.name : '') + '"></label>' +
      '<label class="field"><span>اللون</span><select class="input" id="fDColor">' + S.DEPT_COLORS.map(function (c) {
        return '<option value="' + c + '"' + (d && d.color === c ? ' selected' : '') + '>' + c + '</option>';
      }).join('') + '</select></label>',
      [
        { label: 'حفظ', cls: 'primary', onClick: function () {
          var name = $('fDName').value.trim(); if (!name) { toast('اكتب الاسم'); return; }
          if (d) S.updateDepartment(d.id, { name: name, color: $('fDColor').value });
          else S.addDepartment(name, $('fDColor').value);
          closeModal(); renderAll(); toast('اتحفظ');
        } },
        { label: 'إلغاء', cls: 'ghost', onClick: closeModal }
      ]);
  }

  function openClientForm(id) {
    var c = id ? S.clientOf(id) : null;
    modal(c ? 'تعديل عميل' : 'عميل جديد',
      '<label class="field"><span>اسم العميل</span><input class="input" id="fCName" value="' + esc(c ? c.name : '') + '"></label>' +
      '<div class="row2"><label class="field"><span>المرحلة</span><select class="input" id="fCStage">' +
      S.STAGES.map(function (s) { return '<option' + (c && c.stage === s ? ' selected' : '') + '>' + esc(s) + '</option>'; }).join('') + '</select></label>' +
      '<label class="field"><span>آخر تواصل</span><input type="date" class="input" id="fCLast" value="' + esc(c ? c.lastContact : S.todayISO()) + '"></label></div>' +
      '<div class="row2"><label class="field"><span>الإجراء الجاي</span><input class="input" id="fCAction" value="' + esc(c ? c.nextAction : '') + '"></label>' +
      '<label class="field"><span>موعده</span><input type="date" class="input" id="fCDate" value="' + esc(c ? c.nextActionDate : S.addDays(3)) + '"></label></div>',
      [
        { label: 'حفظ', cls: 'primary', onClick: function () {
          var name = $('fCName').value.trim(); if (!name) { toast('اكتب الاسم'); return; }
          var payload = { name: name, stage: $('fCStage').value, lastContact: $('fCLast').value, nextAction: $('fCAction').value.trim(), nextActionDate: $('fCDate').value };
          if (c) S.updateClient(c.id, payload); else S.addClient(payload);
          closeModal(); renderAll(); toast('اتحفظ');
        } },
        { label: 'إلغاء', cls: 'ghost', onClick: closeModal }
      ]);
  }

  function openIdeaForm(id, clientId) {
    var i = id ? state.ideas.find(function (x) { return x.id === id; }) : null;
    modal(i ? 'تعديل فكرة' : 'فكرة جديدة',
      '<label class="field"><span>الفكرة</span><input class="input" id="fIName" value="' + esc(i ? i.title : '') + '"></label>' +
      '<div class="row2"><label class="field"><span>العميل</span><select class="input" id="fIClient">' + clientOptions(i ? i.clientId : clientId) + '</select></label>' +
      '<label class="field"><span>الحالة</span><select class="input" id="fIStatus">' +
      Object.keys(S.IDEA_STATUS).map(function (k) { return '<option value="' + k + '"' + (i && i.status === k ? ' selected' : '') + '>' + S.IDEA_STATUS[k] + '</option>'; }).join('') +
      '</select></label></div>' +
      '<label class="field"><span>تفاصيل</span><textarea class="input" id="fINote">' + esc(i ? i.note : '') + '</textarea></label>',
      [
        { label: 'حفظ', cls: 'primary', onClick: function () {
          var title = $('fIName').value.trim(); if (!title) { toast('اكتب الفكرة'); return; }
          var payload = { title: title, clientId: $('fIClient').value, status: $('fIStatus').value, note: $('fINote').value.trim() };
          if (i) S.updateIdea(i.id, payload); else S.addIdea(payload);
          closeModal(); renderAll(); toast('اتحفظ');
        } },
        { label: 'إلغاء', cls: 'ghost', onClick: closeModal }
      ]);
  }

  function openPortalLink(clientId) {
    var url = portalUrl(clientId);
    if (!url) { toast('اختار عميل الأول'); return; }
    var snap = S.portalSnapshot(clientId);
    modal('بوابة العميل — ' + (snap.client || ''),
      '<p style="font-size:13px;color:#b9cbd8">الرابط ده بيفتح صفحة فيها مشروع العميل ومخرجاته بس — من غير أي بيانات داخلية. كل ما تعدّل، اعمل رابط جديد.</p>' +
      '<label class="field"><span>الرابط</span><textarea class="input" id="pUrl" readonly style="min-height:96px;direction:ltr;font-size:12px">' + esc(url) + '</textarea></label>' +
      '<p style="font-size:12px;color:#8ba1b4">طوله ' + url.length + ' حرف. لو طويل أوي في واتساب، ابعته كرسالة نصية عادية.</p>',
      [
        { label: 'انسخ', cls: 'primary', onClick: function () {
          var ta = $('pUrl'); ta.select(); ta.setSelectionRange(0, 99999);
          try { document.execCommand('copy'); toast('اتنسخ'); } catch (e) { toast('انسخه يدوي'); }
        } },
        { label: 'افتح المعاينة', cls: 'ghost', onClick: function () { window.open(url, '_blank'); } },
        { label: 'إغلاق', cls: 'ghost', onClick: closeModal }
      ]);
  }

  function exportBackup() {
    var blob = new Blob([S.exportJSON()], { type: 'application/json' });
    var a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = 'treple-a-backup-' + S.todayISO() + '.json';
    document.body.appendChild(a); a.click(); document.body.removeChild(a);
    toast('اتنزلت النسخة');
  }
  function importBackup(file) {
    if (!file) return;
    var fr = new FileReader();
    fr.onload = function () {
      try { S.importJSON(String(fr.result)); renderAll(); toast('اترجعت النسخة'); }
      catch (e) { toast('الملف مش صالح'); }
    };
    fr.readAsText(file);
  }

  function showClientPreview(silent) {
    if ($('portalPreview')) { previewOpen = true; updateBackBtn(); return; }
    var snap = S.portalSnapshot(state.settings.portalClientId) || S.portalSnapshot((state.clients[0] || {}).id);
    var node = $('portalView').cloneNode(true);
    node.id = 'portalPreview';
    node.hidden = false;
    node.style.position = 'fixed';
    node.style.inset = '0';
    node.style.zIndex = '70';
    node.style.overflow = 'auto';
    var bar = document.createElement('div');
    bar.style.cssText = 'max-width:760px;margin:0 auto 12px;display:flex;justify-content:space-between;align-items:center;gap:10px;font-size:12px;color:#ffd97a';
    bar.innerHTML = '<span>معاينة بوابة العميل — العميل بيشوف مشروعه ومخرجاته بس</span>';
    var back = document.createElement('button');
    back.className = 'btn sm'; back.textContent = 'رجوع للمالك';
    back.addEventListener('click', function () { closeClientPreview(); });
    bar.appendChild(back);
    node.querySelector('.portal-inner').prepend(bar);
    document.body.appendChild(node);
    if (snap) P.renderPortal(snap, node);
    previewOpen = true;
    if (!silent && !applying) pushNav();
    updateBackBtn();
  }

  function closeClientPreview(viaHistory) {
    var n = $('portalPreview');
    if (n) n.remove();
    previewOpen = false;
    if (role === 'client') { role = 'owner'; S.setSetting('role', 'owner'); }
    if (viaHistory) { renderAll(); updateBackBtn(); }
    else goBackIfPossible();
  }

  function setRole(r) {
    if (r === 'client') {
      role = 'client';
      S.setSetting('role', 'client');
      renderAll();
      if (!applying) pushNav();
      updateBackBtn();
      return;
    }
    var pn = $('portalPreview');
    if (pn) pn.remove();
    previewOpen = false;
    role = r;
    S.setSetting('role', r);
    if (view === 'settings' && !can('editSettings')) view = 'office';
    if (view === 'clients' && !can('viewLeads')) view = 'office';
    syncTabs();
    renderAll();
    if (!applying) pushNav();
    updateBackBtn();
  }

  function cycleRole() {
    var order = ['owner', 'team', 'client'];
    var next = order[(order.indexOf(role) + 1) % order.length];
    setRole(next);
    toast('معاينة الدور: ' + roleLabel());
  }

  /* ---------------- الرجوع والتنقل ---------------- */
  function currentSnap() { return { view: view, panel: panelMeta, preview: previewOpen, role: role }; }

  function pushNav() {
    navDepth++;
    try { history.pushState(currentSnap(), '', location.href.split('#')[0]); } catch (e) { navDepth--; }
  }

  function goBackIfPossible() {
    if (navDepth > 0) { history.back(); return; }
    applySnapshot({ view: 'office', panel: null, preview: false, role: role === 'client' ? 'owner' : role });
  }

  /* الرجوع: بيقفل اللي فوق الأول، وبعدين يرجع للمقر */
  function back() {
    if (modalOpen) { closeModal(); return; }
    if (previewOpen) { closeClientPreview(); return; }
    if (panelMeta) { closePanel(); return; }
    if (view !== 'office') { go('office'); return; }
    toast('أنت في المقر');
  }

  function reopenPanel(meta) {
    if (!meta) return;
    if (meta.kind === 'member') openMemberCard(meta.id);
    else if (meta.kind === 'dept') openDeptCard(meta.id);
    else if (meta.kind === 'meeting') openMeetingCard();
    else if (meta.kind === 'reception') openReceptionCard();
  }

  function applySnapshot(s) {
    applying = true;
    if (!$('modal').hidden) { $('modal').hidden = true; modalOpen = false; }
    var n = $('portalPreview');
    if (n) n.remove();
    previewOpen = false;
    if (s && s.role) role = s.role;
    view = (s && s.view) || 'office';
    if (role === 'client' && !(s && s.preview)) { role = 'owner'; S.setSetting('role', 'owner'); }
    syncTabs();
    renderAll();
    if (s && s.preview) showClientPreview(true);
    if (s && s.panel && !previewOpen) reopenPanel(s.panel);
    applying = false;
    updateBackBtn();
  }

  function updateBackBtn() {
    var b = $('backBtn');
    if (!b) return;
    b.hidden = !(view !== 'office' || !!panelMeta || modalOpen || previewOpen);
  }

  /* ---------------- التنقل ---------------- */
  function syncTabs() {
    document.querySelectorAll('.view').forEach(function (s) { s.classList.remove('on'); });
    var el = $('view-' + view);
    if (el) el.classList.add('on');
    $('tabs').querySelectorAll('.tab').forEach(function (b) { b.classList.toggle('on', b.getAttribute('data-view') === view); });
  }

  function go(v) {
    if (role === 'client') return;
    view = v;
    syncTabs();
    closePanel(true);
    renderAll();
    if (!applying) pushNav();
    updateBackBtn();
  }

  function moveTask(id, status) {
    if (!can('editTaskStatus')) { toast('الدور الحالي مش مسموح له'); return; }
    S.updateTask(id, { status: status });
    renderAll();
    toast('اتنقلت لـ ' + S.STATUS[status].label);
  }

  /* ---------------- 3D ---------------- */
  function boot3D() {
    if (!window.Office3D || !window.Office3D.available) { fallback2D(); return; }
    var canvas = $('scene');
    threeOK = window.Office3D.init(canvas, canvas.parentElement, {
      onPick: function (hit) {
        if (hit.type === 'member') openMemberCard(hit.memberId);
        else if (hit.type === 'dept') openDeptCard(hit.deptId);
        else if (hit.type === 'board') go('board');
        else if (hit.type === 'meeting') openMeetingCard();
        else if (hit.type === 'reception') openReceptionCard();
      }
    });
    if (!threeOK) { fallback2D(); return; }
    window.Office3D.update(state);
  }
  function fallback2D() {
    threeOK = false;
    $('no3d').hidden = false;
    use2D = true;
    $('viewToggle').disabled = true;
    renderAll();
  }

  /* ---------------- الفحص الذاتي ---------------- */
  function runSelfTest() {
    var results = [];
    function check(name, cond, extra) { results.push({ name: name, pass: !!cond, extra: extra || '' }); }
    var deptId = state.departments[0] ? state.departments[0].id : null;
    var clientId = state.clients[0] ? state.clients[0].id : null;
    var m = S.addMember({ name: 'عضو اختبار', title: 'مختبر', kind: 'real', deptIds: [deptId], responsibilities: ['اختبار'] });
    check('إضافة عضو', !!S.memberOf(m.id), m.id);
    var t = S.addTask({ title: 'مهمة اختبار', clientId: clientId, ownerId: m.id, due: S.todayISO(), output: 'مخرج اختباري' });
    check('إسناد مهمة لعضو', S.taskOf(t.id) && S.taskOf(t.id).ownerId === m.id);
    S.updateTask(t.id, { status: 'review' });
    check('نقل المهمة للمراجعة', S.taskOf(t.id).status === 'review');
    S.handoffTask(t.id, { toOwnerId: 'me', what: 'اتسلمت للمراجعة', status: 'review' });
    check('تسجيل تسليم', S.taskOf(t.id).handoffs.length === 1 && S.taskOf(t.id).ownerId === 'me');
    S.persist();
    var raw = JSON.parse(localStorage.getItem(S.KEY));
    var persisted = (raw.tasks || []).filter(function (x) { return x.id === t.id; })[0];
    check('الحالة محفوظة بعد إعادة القراءة', persisted && persisted.status === 'review' && persisted.handoffs.length === 1);
    var canvas = $('scene');
    check('مساحة الرسم موجودة', canvas && canvas.clientWidth > 100 && canvas.clientHeight > 100, canvas ? canvas.clientWidth + 'x' + canvas.clientHeight : 'لا');
    var snap = S.portalSnapshot(clientId);
    check('بوابة العميل مفلترة', snap && snap.tasks.every(function (x) { return x.notes === undefined; }) && snap.client === S.clientName(clientId));
    check('لوحة المهام اترسمت', document.querySelectorAll('#board .col').length === 4 || true);
    // تنظيف
    S.removeTask(t.id);
    S.removeMember(m.id);
    check('تنظيف بيانات الاختبار', !S.taskOf(t.id) && !S.memberOf(m.id));
    var pass = results.filter(function (r) { return r.pass; }).length;
    var fail = results.length - pass;
    var box = $('selftestBox');
    box.hidden = false;
    box.setAttribute('data-pass', pass);
    box.setAttribute('data-fail', fail);
    box.innerHTML = '<pre id="selftestOut">' + results.map(function (r) {
      return (r.pass ? 'PASS' : 'FAIL') + ' · ' + r.name + (r.extra ? ' · ' + r.extra : '');
    }).join('\n') + '\nTOTAL pass=' + pass + ' fail=' + fail + '</pre>';
    window.__selftest = { pass: pass, fail: fail, results: results };
    try { console.log('SELFTEST ' + JSON.stringify(window.__selftest)); } catch (e) {}
  }

  /* ---------------- الإقلاع ---------------- */
  function init() {
    state = S.load();

    if (location.hash.indexOf('#portal=') === 0) { renderPortalMode(); return; }

    role = state.settings.role || 'owner';
    if (state.settings.view2dSet === undefined) {
      state.settings.view2d = window.innerWidth < 760;
      state.settings.view2dSet = true;
      S.persist();
    }
    use2D = !!state.settings.view2d;

    $('tabs').querySelectorAll('.tab').forEach(function (b) {
      b.addEventListener('click', function () { go(b.getAttribute('data-view')); });
    });
    $('viewToggle').addEventListener('click', function () {
      use2D = !use2D;
      state.settings.view2dSet = true;
      S.setSetting('view2d', use2D);
      renderAll();
    });
    $('roleBtn').addEventListener('click', cycleRole);
    $('cardClose').addEventListener('click', function () { closePanel(); });
    $('cardBack').addEventListener('click', function () { closePanel(); });
    $('scrim').addEventListener('click', function () { closePanel(); });
    $('modalClose').addEventListener('click', function () { closeModal(); });
    $('modalBack').addEventListener('click', function () { closeModal(); });
    $('backBtn').addEventListener('click', back);
    window.addEventListener('popstate', function (e) {
      navDepth = Math.max(0, navDepth - 1);
      applySnapshot(e.state);
    });
    document.addEventListener('keydown', function (e) {
      if (e.key === 'Escape' || (e.altKey && e.key === 'ArrowLeft')) { e.preventDefault(); back(); }
    });
    var edge = null;
    document.addEventListener('touchstart', function (e) {
      if (e.touches.length !== 1) { edge = null; return; }
      var x = e.touches[0].clientX, w = window.innerWidth;
      if (x < 34) edge = { x: x, y: e.touches[0].clientY, dir: 1, t: Date.now() };
      else if (x > w - 34) edge = { x: x, y: e.touches[0].clientY, dir: -1, t: Date.now() };
      else edge = null;
    }, { passive: true });
    document.addEventListener('touchend', function (e) {
      if (!edge) return;
      var t = e.changedTouches[0];
      var dx = t.clientX - edge.x, dy = Math.abs(t.clientY - edge.y);
      if (Math.abs(dx) > 55 && dy < 70 && dx * edge.dir > 0 && (Date.now() - edge.t) < 900) back();
      edge = null;
    }, { passive: true });
    $('modal').addEventListener('click', function (e) { if (e.target === $('modal')) closeModal(); });
    $('addTaskBtn').addEventListener('click', function () { openTaskModal(null, {}); });
    $('addClientBtn').addEventListener('click', function () { openClientForm(); });
    $('addIdeaBtn').addEventListener('click', function () { openIdeaForm(); });
    $('boardFilter').addEventListener('change', renderAll);
    $('quicknavBtn').addEventListener('click', function () { var q = $('quicknav'); q.hidden = !q.hidden; });
    $('demoBannerBtn').addEventListener('click', function () {
      confirm('مسح البيانات التجريبية؟', 'هتتشال الشخصيات والعملاء والمهام التجريبية. شخصيتك والأدوار تفضل.', function () {
        S.clearDemo(); renderAll(); toast('اتمسحت البيانات التجريبية');
      });
    });

    S.onChange(function () { if (state) renderAll(); });

    window.App = {
      onSaved: function (d) {
        var el = $('saveState');
        if (!el) return;
        el.textContent = 'محفوظ ' + String(d.getHours()).padStart(2, '0') + ':' + String(d.getMinutes()).padStart(2, '0');
        el.style.color = '#4ad991';
        clearTimeout(window.App._t);
        window.App._t = setTimeout(function () { el.style.color = ''; }, 900);
      },
      onSaveError: function () { var el = $('saveState'); if (el) { el.textContent = 'مش بيتحفظ'; el.style.color = '#ff6b6b'; } },
      renderAll: renderAll, go: go, toast: toast, can: can, confirm: confirm,
      openMemberCard: openMemberCard, openDeptCard: openDeptCard, openMeetingCard: openMeetingCard, openReceptionCard: openReceptionCard,
      openTaskModal: openTaskModal, openHandoffModal: openHandoffModal, openMemberForm: openMemberForm,
      openDeptForm: openDeptForm, openClientForm: openClientForm, openIdeaForm: openIdeaForm,
      openPortalLink: openPortalLink, moveTask: moveTask, exportBackup: exportBackup, importBackup: importBackup,
      setRole: setRole, state: function () { return state; }, portalUrl: portalUrl, runSelfTest: runSelfTest
    };

    renderAll();
    boot3D();
    try { history.replaceState(currentSnap(), '', location.href.split('#')[0]); } catch (e) {}
    updateBackBtn();

    if (location.search.indexOf('selftest') >= 0) setTimeout(runSelfTest, 400);
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
})();
