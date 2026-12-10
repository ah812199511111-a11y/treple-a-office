/* Treple A — panels.js
   لوحة المهام، لوحة اليوم، العملاء والأفكار، الإعدادات، خريطة 2D، بوابة العميل. */
(function () {
  'use strict';
  var S = window.Store;

  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }
  function pill(text, cls) { return '<span class="pill ' + (cls || '') + '">' + esc(text) + '</span>'; }
  function statusPill(st) { var m = S.STATUS[st] || S.STATUS['new']; return '<span class="pill" style="border-color:' + m.color + '55;color:' + m.color + '">' + m.label + '</span>'; }
  function dueLabel(t) {
    if (!t.due) return 'بدون موعد';
    if (t.status === 'done') return 'اتسلّمت ' + t.due;
    if (t.due < S.todayISO()) return 'متأخر من ' + t.due;
    if (t.due === S.todayISO()) return 'النهاردة';
    return t.due;
  }
  function initials(name) { var p = (name || '؟').trim().split(/\s+/); return (p[0] || '؟').slice(0, 1) + (p[1] ? p[1].slice(0, 1) : ''); }

  /* ---------------- لوحة المهام ---------------- */
  function renderBoard(el, state, opts) {
    var filter = opts.filterClientId || '';
    var mine = opts.role === 'team' ? opts.activeMemberId : '';
    var tasks = state.tasks.filter(function (t) {
      if (filter && t.clientId !== filter) return false;
      if (mine && !opts.viewAllTasks && t.ownerId !== mine) return false;
      return true;
    });
    var cols = ['new', 'doing', 'review', 'done'];
    el.innerHTML = cols.map(function (st) {
      var m = S.STATUS[st];
      var items = tasks.filter(function (t) { return t.status === st; });
      return '<div class="col" data-status="' + st + '">' +
        '<div class="col-head"><span style="color:' + m.color + '">' + m.label + '</span><span class="n">' + items.length + '</span></div>' +
        (items.length ? items.map(taskCard).join('') : '<div class="tcard-empty" style="color:#7d94a6;font-size:12px;padding:6px">مفيش مهام هنا</div>') +
        '</div>';
    }).join('');

    el.querySelectorAll('[data-task]').forEach(function (node) {
      node.addEventListener('click', function (ev) {
        if (ev.target.closest('[data-act]')) return;
        window.App.openTaskModal(node.getAttribute('data-task'));
      });
    });
    el.querySelectorAll('[data-act]').forEach(function (btn) {
      btn.addEventListener('click', function (ev) {
        ev.stopPropagation();
        var id = btn.getAttribute('data-id'), act = btn.getAttribute('data-act');
        if (act === 'to-review') window.App.moveTask(id, 'review');
        else if (act === 'to-doing') window.App.moveTask(id, 'doing');
        else if (act === 'to-done') window.App.moveTask(id, 'done');
        else if (act === 'handoff') window.App.openHandoffModal(id);
        else if (act === 'edit') window.App.openTaskModal(id);
      });
    });
  }

  function taskCard(t) {
    var overdue = S.isOverdue(t);
    var canEdit = window.App.can('editTaskStatus');
    return '<div class="task' + (overdue ? ' overdue' : '') + '" data-task="' + t.id + '">' +
      '<div class="t-title">' + esc(t.title) + '</div>' +
      '<div class="t-meta">' + pill(S.clientName(t.clientId), 'cyan') + pill(dueLabel(t), overdue ? 'bad' : '') +
      '<span>' + esc(S.nameOf(t.ownerId)) + '</span></div>' +
      (t.output ? '<div class="t-out">المخرج: ' + esc(t.output) + '</div>' : '') +
      (canEdit ? '<div class="t-actions">' +
        (t.status === 'new' ? '<button class="btn tiny" data-act="to-doing" data-id="' + t.id + '">ابدأ</button>' : '') +
        (t.status === 'doing' ? '<button class="btn tiny" data-act="to-review" data-id="' + t.id + '">للمراجعة</button>' : '') +
        (t.status === 'review' ? '<button class="btn tiny" data-act="to-done" data-id="' + t.id + '">تم</button>' : '') +
        '<button class="btn tiny ghost" data-act="handoff" data-id="' + t.id + '">تسليم</button>' +
        '</div>' : '') +
      '</div>';
  }

  /* ---------------- لوحة اليوم ---------------- */
  function renderToday(el, state, opts) {
    var b = S.todayBoard();
    var mine = opts.role === 'team' ? opts.activeMemberId : '';
    function filt(list) { return mine ? list.filter(function (t) { return t.ownerId === mine; }) : list; }
    var groups = [
      { key: 'overdue', title: 'متأخر', cls: 'overdue', items: filt(b.overdue), empty: 'مفيش حاجة متأخرة' },
      { key: 'today', title: 'المطلوب النهاردة', cls: '', items: filt(b.today), empty: 'مفيش تسليم النهاردة' },
      { key: 'owner', title: 'مستني قرارك', cls: 'wait', items: filt(b.waitingOwner), empty: 'مفيش حاجة مستنية قرار' },
      { key: 'review', title: 'بانتظار المراجعة', cls: '', items: filt(b.inReview), empty: 'مفيش حاجة في المراجعة' }
    ];
    el.innerHTML = groups.map(function (g) {
      return '<div class="tcard ' + g.cls + '"><h3><span>' + g.title + '</span>' + pill(String(g.items.length), g.items.length ? 'yellow' : '') + '</h3>' +
        (g.items.length ? '<ul>' + g.items.map(function (t) {
          return '<li data-task="' + t.id + '"><b>' + esc(t.title) + '</b><br><span style="color:#8ba1b4;font-size:11px">' +
            esc(S.clientName(t.clientId)) + ' · ' + esc(S.nameOf(t.ownerId)) + ' · ' + esc(dueLabel(t)) + '</span></li>';
        }).join('') + '</ul>' : '<div class="empty">' + g.empty + '</div>') +
        '</div>';
    }).join('');
    el.querySelectorAll('[data-task]').forEach(function (n) {
      n.addEventListener('click', function () { window.App.openTaskModal(n.getAttribute('data-task')); });
    });

    var act = document.getElementById('activity');
    if (act) {
      act.innerHTML = state.activity.slice(0, 12).map(function (a) {
        var d = new Date(a.at);
        var hh = String(d.getHours()).padStart(2, '0') + ':' + String(d.getMinutes()).padStart(2, '0');
        return '<li><time>' + hh + '</time><span>' + esc(a.text) + '</span></li>';
      }).join('') || '<li><span style="color:#8ba1b4">لسه مفيش نشاط</span></li>';
    }
  }

  /* ---------------- العملاء والأفكار ---------------- */
  function renderClients(el, state) {
    if (!state.clients.length) {
      el.innerHTML = '<div class="scard"><h3>لسه مفيش عملاء</h3><p class="hint">أول ما تضيف عميل، هتقدر تربط كل مهمة بيه وبمخرج واضح.</p><button class="btn primary sm" data-new-client>+ عميل</button></div>';
      el.querySelector('[data-new-client]').addEventListener('click', function () { window.App.openClientForm(); });
      return;
    }
    el.innerHTML = state.clients.map(function (c) {
      var tasks = state.tasks.filter(function (t) { return t.clientId === c.id; });
      var open = tasks.filter(function (t) { return t.status !== 'done'; });
      var ideas = state.ideas.filter(function (i) { return i.clientId === c.id; });
      return '<div class="client" data-client="' + c.id + '">' +
        '<h3><span>' + esc(c.name) + '</span>' + pill(c.stage, c.stage === 'شغال معايا' || c.stage === 'اتفاق' ? 'ok' : (c.stage === 'عرض سعر' ? 'yellow' : 'cyan')) + '</h3>' +
        '<div class="meta">' +
        '<span>آخر تواصل: ' + esc(c.lastContact || '—') + '</span>' +
        '<span>الخطوة الجاية: ' + esc(c.nextAction || 'محددة') + ' — ' + esc(c.nextActionDate || 'بدون موعد') +
        (c.nextActionDate && c.nextActionDate < S.todayISO() ? ' <span class="pill bad">فات معادها</span>' : '') + '</span>' +
        '<span>' + open.length + ' مهمة مفتوحة من ' + tasks.length + '</span>' +
        '</div>' +
        '<div class="ideas">' + (ideas.length ? ideas.map(function (i) {
          return '<div class="idea"><div class="ih"><span>' + esc(i.title) + '</span>' + pill(S.IDEA_STATUS[i.status] || 'فكرة', i.status === 'delivered' ? 'ok' : (i.status === 'progress' ? 'yellow' : '')) + '</div>' +
            (i.note ? '<div style="color:#8ba1b4">' + esc(i.note) + '</div>' : '') +
            (i.taskId ? '' : '<button class="btn tiny ghost" style="margin-top:6px" data-idea-to-task="' + i.id + '">حوّلها لمهمة</button>') +
            '</div>';
        }).join('') : '<div style="color:#8ba1b4;font-size:12px">مفيش أفكار مسجلة</div>') + '</div>' +
        '<div class="acts">' +
        '<button class="btn tiny" data-add-idea="' + c.id + '">+ فكرة</button>' +
        '<button class="btn tiny" data-add-task="' + c.id + '">+ مهمة</button>' +
        '<button class="btn tiny ghost" data-edit-client="' + c.id + '">تعديل</button>' +
        '<button class="btn tiny ghost" data-portal="' + c.id + '">بوابة العميل</button>' +
        '</div></div>';
    }).join('');

    el.querySelectorAll('[data-add-idea]').forEach(function (b) { b.addEventListener('click', function () { window.App.openIdeaForm(null, b.getAttribute('data-add-idea')); }); });
    el.querySelectorAll('[data-add-task]').forEach(function (b) { b.addEventListener('click', function () { window.App.openTaskModal(null, { clientId: b.getAttribute('data-add-task') }); }); });
    el.querySelectorAll('[data-edit-client]').forEach(function (b) { b.addEventListener('click', function () { window.App.openClientForm(b.getAttribute('data-edit-client')); }); });
    el.querySelectorAll('[data-portal]').forEach(function (b) { b.addEventListener('click', function () { window.App.openPortalLink(b.getAttribute('data-portal')); }); });
    el.querySelectorAll('[data-idea-to-task]').forEach(function (b) {
      b.addEventListener('click', function () {
        var idea = state.ideas.find(function (i) { return i.id === b.getAttribute('data-idea-to-task'); });
        window.App.openTaskModal(null, { clientId: idea.clientId, ideaId: idea.id, title: idea.title });
      });
    });
  }

  /* ---------------- الإعدادات ---------------- */
  function renderSettings(el, state) {
    var p = state.permissions;
    el.innerHTML = '';

    var companyCard = document.createElement('div');
    companyCard.className = 'scard';
    companyCard.innerHTML = '<h3>الشركة</h3>' +
      '<label class="field"><span>الاسم</span><input class="input" id="setCompanyName" value="' + esc(state.company.name) + '"></label>' +
      '<label class="field"><span>المجال</span><input class="input" id="setCompanyField" value="' + esc(state.company.field) + '"></label>' +
      '<p class="hint">ده اللي بيظهر في الترويسة وفي بوابة العميل.</p>';
    el.appendChild(companyCard);

    var teamCard = document.createElement('div');
    teamCard.className = 'scard';
    teamCard.innerHTML = '<h3>الأدوار / الأقسام</h3><p class="hint">الأدوار هي «القبعات» اللي بتشتغل بيها. تقدر تسند لنفسك أكتر من دور في نفس الوقت.</p>' +
      state.departments.map(function (d) {
        return '<div class="list-row"><i style="width:10px;height:10px;border-radius:50%;background:' + d.color + ';display:inline-block"></i>' +
          '<span class="grow">' + esc(d.name) + '<span class="sub"> · ' +
          state.members.filter(function (m) { return (m.deptIds || []).indexOf(d.id) >= 0; }).length + ' شخص</span></span>' +
          '<button class="btn tiny ghost" data-edit-dept="' + d.id + '">تعديل</button>' +
          '<button class="btn tiny ghost" data-del-dept="' + d.id + '">حذف</button></div>';
      }).join('') + '<button class="btn sm" style="margin-top:10px" data-add-dept>+ دور جديد</button>';
    el.appendChild(teamCard);

    var peopleCard = document.createElement('div');
    peopleCard.className = 'scard';
    peopleCard.innerHTML = '<h3>الأشخاص</h3><p class="hint">«أنا» = أنت. الشخصيات التجريبية اختيارية وبتتشال من هنا.</p>' +
      state.members.map(function (m) {
        var roles = (m.deptIds || []).map(function (id) { return S.deptName(id); }).join(' · ');
        var kindPill = m.kind === 'me' ? pill('أنا', 'yellow') : (m.kind === 'demo' ? pill('تجريبي', 'demo') : pill('حقيقي', 'ok'));
        return '<div class="list-row"><span class="grow">' + esc(m.name) + ' — ' + esc(m.title) +
          '<span class="sub"> · ' + esc(roles || 'بدون دور') + '</span></span>' + kindPill +
          '<button class="btn tiny ghost" data-edit-member="' + m.id + '">تعديل</button>' +
          (m.kind === 'me' ? '' : '<button class="btn tiny ghost" data-del-member="' + m.id + '">حذف</button>') + '</div>';
      }).join('') + '<button class="btn sm" style="margin-top:10px" data-add-member>+ شخص</button>';
    el.appendChild(peopleCard);

    var permCard = document.createElement('div');
    permCard.className = 'scard';
    permCard.innerHTML = '<h3>الصلاحيات</h3><p class="hint">دي بتحدد اللي الفريق والعميل يشوفوه في المعاينة. مفيش تسجيل دخول حقيقي لسه — أي حد يفتح اللينك على الجهاز ده بيشوف كل حاجة.</p>' +
      switchRow('الفريق يقدر يغيّر حالة المهام', 'team.editTaskStatus', p.team.editTaskStatus) +
      switchRow('الفريق يشوف مهام كل الفريق', 'team.viewAllTasks', p.team.viewAllTasks) +
      switchRow('الفريق يشوف سجل العملاء', 'team.viewLeads', p.team.viewLeads) +
      switchRow('العميل يشوف المخرجات', 'client.viewOutputs', p.client.viewOutputs) +
      switchRow('العميل يشوف الملاحظات الداخلية', 'client.viewInternalNotes', p.client.viewInternalNotes);
    el.appendChild(permCard);

    var dataCard = document.createElement('div');
    dataCard.className = 'scard';
    dataCard.innerHTML = '<h3>البيانات</h3>' +
      '<p class="hint">كل حاجة بتتحفظ على الجهاز ده لوحده (localStorage). مفيش سيرفر ومفيش حساب.</p>' +
      '<div class="list-row"><span class="grow">نسخة احتياطية<span class="sub"> · ملف JSON بكل بياناتك</span></span>' +
      '<button class="btn tiny" data-export>تنزيل</button></div>' +
      '<div class="list-row"><span class="grow">استرجاع نسخة<span class="sub"> · بيمسح الحالي ويحط اللي في الملف</span></span>' +
      '<button class="btn tiny" data-import>اختيار ملف</button><input type="file" id="importFile" accept="application/json" hidden></div>' +
      '<div class="list-row"><span class="grow">مسح البيانات التجريبية<span class="sub"> · يخلي المقر فاضي</span></span>' +
      '<button class="btn tiny danger" data-clear-demo>مسح</button></div>' +
      '<div class="list-row"><span class="grow">رجّع البيانات التجريبية<span class="sub"> · يستبدل كل حاجة</span></span>' +
      '<button class="btn tiny" data-reset-demo>استرجاع</button></div>';
    el.appendChild(dataCard);

    var intCard = document.createElement('div');
    intCard.className = 'scard';
    intCard.innerHTML = '<h3>التكاملات</h3><p class="hint">دي خيارات معطّلة لحد ما تتربط فعلًا. التطبيق مش بيدّعي إن حاجة اتبعتت أو اتنفذت وهي ما اتنفذتش.</p>' +
      ['تقويم (Google Calendar)', 'إدارة مهام (Asana / Trello)', 'CRM', 'ملفات (Google Drive)', 'مساعد AI'].map(function (n) {
        return '<div class="disabled-row"><span>' + n + '</span><span class="badge">غير متصل</span></div>';
      }).join('');
    el.appendChild(intCard);

    var portalCard = document.createElement('div');
    portalCard.className = 'scard';
    portalCard.innerHTML = '<h3>بوابة العميل</h3><p class="hint">رابط بيبني نسخة مفلترة: مشروع العميل ومخرجاته بس، من غير أي بيانات داخلية. لما تعدّل حاجة، اعمل رابط جديد.</p>' +
      '<label class="field"><span>العميل</span><select class="input" id="portalClientSelect">' +
      state.clients.map(function (c) { return '<option value="' + c.id + '"' + (state.settings.portalClientId === c.id ? ' selected' : '') + '>' + esc(c.name) + '</option>'; }).join('') +
      '</select></label><button class="btn primary sm" data-make-portal>اعمل رابط البوابة</button>';
    el.appendChild(portalCard);

    // ربط الأحداث
    el.querySelector('#setCompanyName').addEventListener('change', function (e) {
      state.company.name = e.target.value.trim() || 'Treple A';
      S.save(); window.App.renderAll();
    });
    el.querySelector('#setCompanyField').addEventListener('change', function (e) {
      state.company.field = e.target.value.trim(); S.save();
    });
    el.querySelectorAll('[data-edit-dept]').forEach(function (b) { b.addEventListener('click', function () { window.App.openDeptForm(b.getAttribute('data-edit-dept')); }); });
    el.querySelectorAll('[data-del-dept]').forEach(function (b) {
      b.addEventListener('click', function () {
        var id = b.getAttribute('data-del-dept');
        window.App.confirm('حذف دور «' + S.deptName(id) + '»؟', 'الأشخاص والمهام اللي عليه هيبقوا بدون دور.', function () { S.removeDepartment(id); window.App.renderAll(); });
      });
    });
    el.querySelector('[data-add-dept]').addEventListener('click', function () { window.App.openDeptForm(); });
    el.querySelectorAll('[data-edit-member]').forEach(function (b) { b.addEventListener('click', function () { window.App.openMemberForm(b.getAttribute('data-edit-member')); }); });
    el.querySelectorAll('[data-del-member]').forEach(function (b) {
      b.addEventListener('click', function () {
        var id = b.getAttribute('data-del-member');
        window.App.confirm('حذف «' + S.nameOf(id) + '»؟', 'مهامه هترجعلك.', function () { S.removeMember(id); window.App.renderAll(); });
      });
    });
    el.querySelector('[data-add-member]').addEventListener('click', function () { window.App.openMemberForm(); });
    el.querySelectorAll('.toggle').forEach(function (t) {
      t.addEventListener('click', function () {
        var path = t.getAttribute('data-toggle').split('.');
        state.permissions[path[0]][path[1]] = !state.permissions[path[0]][path[1]];
        t.classList.toggle('on', state.permissions[path[0]][path[1]]);
        S.save();
      });
    });
    el.querySelector('[data-export]').addEventListener('click', function () { window.App.exportBackup(); });
    el.querySelector('[data-import]').addEventListener('click', function () { el.querySelector('#importFile').click(); });
    el.querySelector('#importFile').addEventListener('change', function (e) { window.App.importBackup(e.target.files[0]); });
    el.querySelector('[data-clear-demo]').addEventListener('click', function () {
      window.App.confirm('مسح البيانات التجريبية؟', 'كل العملاء والمهام والأفكار التجريبية هتتشال. شخصيتك ومساحات الأدوار تفضل.', function () { S.clearDemo(); window.App.renderAll(); window.App.toast('اتمسحت البيانات التجريبية'); });
    });
    el.querySelector('[data-reset-demo]').addEventListener('click', function () {
      window.App.confirm('استرجاع البيانات التجريبية؟', 'ده هيستبدل كل بياناتك الحالية.', function () { S.resetDemo(); window.App.renderAll(); window.App.toast('رجعت البيانات التجريبية'); });
    });
    var pcs = el.querySelector('#portalClientSelect');
    if (pcs) pcs.addEventListener('change', function () { S.setSetting('portalClientId', pcs.value); });
    el.querySelector('[data-make-portal]').addEventListener('click', function () {
      window.App.openPortalLink(el.querySelector('#portalClientSelect').value);
    });
  }

  function switchRow(label, path, on) {
    return '<div class="switch"><span>' + esc(label) + '</span><span class="toggle' + (on ? ' on' : '') + '" data-toggle="' + path + '"></span></div>';
  }

  /* ---------------- خريطة 2D ---------------- */
  function render2D(el, state) {
    var html = '<div class="plan">';
    // الاستقبال
    html += '<div class="zone special" data-open="reception"><h4><i style="background:#2BC4D8"></i>الاستقبال</h4>' +
      '<div class="mini">مدخل المقر — هنا بيستقبل العملاء.</div></div>';
    // الأقسام
    state.departments.forEach(function (d) {
      var ms = state.members.filter(function (m) { return (m.deptIds || []).indexOf(d.id) >= 0; });
      var open = state.tasks.filter(function (t) { return t.deptId === d.id && t.status !== 'done'; });
      html += '<div class="zone" data-dept="' + d.id + '"><h4><i style="background:' + d.color + '"></i>' + esc(d.name) + '</h4>' +
        '<div class="chips">' + (ms.length ? ms.map(function (m) {
          return '<span class="chip" data-member="' + m.id + '"><span class="av" style="background:' + d.color + '">' + esc(initials(m.name)) + '</span>' + esc(m.name) + '</span>';
        }).join('') : '<span class="mini">مفيش حد هنا</span>') + '</div>' +
        '<div class="mini">' + open.length + ' مهمة مفتوحة</div></div>';
    });
    // غرفة اجتماعات
    html += '<div class="zone special" data-open="meeting"><h4><i style="background:#5FD3E4"></i>غرفة الاجتماعات</h4>' +
      '<div class="mini">مفيش تقويم مربوط، فمفيش اجتماعات معروضة هنا.</div></div>';
    // لوحة المهام
    html += '<div class="zone board" data-open="board"><h4><i style="background:#FFC431"></i>لوحة المهام</h4>' +
      '<div class="mini">' + state.tasks.filter(function (t) { return t.status !== 'done'; }).length + ' مهمة مفتوحة · ' +
      state.tasks.filter(function (t) { return S.isOverdue(t); }).length + ' متأخرة</div></div>';
    html += '</div>';
    el.innerHTML = html;
    el.querySelectorAll('[data-member]').forEach(function (n) {
      n.addEventListener('click', function (ev) { ev.stopPropagation(); window.App.openMemberCard(n.getAttribute('data-member')); });
    });
    el.querySelectorAll('[data-dept]').forEach(function (n) {
      n.addEventListener('click', function () { window.App.openDeptCard(n.getAttribute('data-dept')); });
    });
    el.querySelectorAll('[data-open]').forEach(function (n) {
      n.addEventListener('click', function () {
        var k = n.getAttribute('data-open');
        if (k === 'board') window.App.go('board');
        else if (k === 'meeting') window.App.openMeetingCard();
        else window.App.openReceptionCard();
      });
    });
  }

  /* ---------------- بوابة العميل ---------------- */
  function renderPortal(snap, container) {
    var head = container.querySelector('#portalCompany');
    if (head) head.textContent = snap.company || 'Treple A';
    container.querySelector('#portalClient').textContent = snap.client || '—';
    container.querySelector('#portalStage').textContent = 'مرحلة المشروع: ' + (snap.stage || '—');
    container.querySelector('#portalUpdated').textContent = 'آخر تحديث ' + (snap.updatedAt || '');
    container.querySelector('#portalNext').innerHTML = snap.nextAction
      ? '<b>الخطوة الجاية:</b> ' + esc(snap.nextAction) + (snap.nextActionDate ? ' — <b>' + esc(snap.nextActionDate) + '</b>' : '')
      : 'مفيش خطوة جاية محددة.';
    container.querySelector('#portalTasks').innerHTML = (snap.tasks && snap.tasks.length) ? snap.tasks.map(function (t) {
      return '<div class="portal-item"><div class="ph"><span>' + esc(t.title) + '</span>' + statusPill(t.status) + '</div>' +
        '<div class="pm">المخرج: ' + esc(t.output || '—') + ' · الموعد: ' + esc(t.due || '—') + '</div></div>';
    }).join('') : '<div class="portal-item"><div class="pm">مفيش تسليمات مسجلة لسه.</div></div>';
    container.querySelector('#portalIdeas').innerHTML = (snap.ideas && snap.ideas.length) ? snap.ideas.map(function (i) {
      return '<div class="portal-item"><div class="ph"><span>' + esc(i.title) + '</span>' + pill(S.IDEA_STATUS[i.status] || '', i.status === 'delivered' ? 'ok' : 'yellow') + '</div></div>';
    }).join('') : '<div class="portal-item"><div class="pm">مفيش أفكار معروضة.</div></div>';
  }

  window.Panels = {
    renderBoard: renderBoard, renderToday: renderToday, renderClients: renderClients,
    renderSettings: renderSettings, render2D: render2D, renderPortal: renderPortal,
    esc: esc, pill: pill, statusPill: statusPill, initials: initials, dueLabel: dueLabel
  };
})();
