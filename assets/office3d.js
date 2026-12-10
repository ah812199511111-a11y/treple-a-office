/* Treple A — office3d.js
   مشهد المكتب ثلاثي الأبعاد: استقبال، أقسام، غرفة اجتماعات، لوحة مهام على الحيطة.
   شخصيات خفيفة (أسطوانة + رأس) بدل مجسمات ثقيلة. */
(function () {
  'use strict';
  var T = window.THREE;
  if (!T) { window.Office3D = { available: false }; return; }

  var SLOTS = [
    { x: -7.6, z: -5.4 }, { x: 0, z: -5.4 }, { x: 7.6, z: -5.4 },
    { x: -7.6, z: 1.0 }, { x: 0, z: 1.0 }, { x: -7.6, z: 7.4 }, { x: 7.6, z: 7.4 }
  ];
  var RECEPTION = { x: 0, z: 7.6 };
  var MEETING = { x: 7.8, z: 1.4 };
  var BOARD = { x: 0, z: -9.0 };

  var renderer, scene, camera, raycaster, clock;
  var canvasEl, hostEl;
  var world, zoneLayer, charLayer, boardTex, boardCtx, boardCanvas;
  var interactive = [];
  var cam = { az: 0, polar: 0.86, radius: 36, azT: 0, polarT: 0.86, radiusT: 36, target: new T.Vector3(0, 1, 0), targetT: new T.Vector3(0, 1, 0) };
  var pointers = {}, drag = null, pinchStart = 0;
  var onPick = function () {};
  var raf = null, running = false, userZoomed = false;
  var stateRef = null;
  var selId = null;

  function css(hex) { return new T.Color(hex); }

  function init(canvas, host, opts) {
    canvasEl = canvas; hostEl = host;
    onPick = (opts && opts.onPick) || function () {};
    try {
      renderer = new T.WebGLRenderer({ canvas: canvasEl, antialias: true, alpha: false, powerPreference: 'high-performance' });
    } catch (e) { return false; }
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.setSize(canvasEl.clientWidth || 800, canvasEl.clientHeight || 600, false);
    renderer.outputColorSpace = T.SRGBColorSpace;

    scene = new T.Scene();
    scene.background = css('#0a1017');
    scene.fog = new T.Fog(0x0a1017, 62, 105);

    camera = new T.PerspectiveCamera(36, (canvasEl.clientWidth || 800) / (canvasEl.clientHeight || 600), 0.1, 200);
    raycaster = new T.Raycaster();
    clock = new T.Clock();

    var hemi = new T.HemisphereLight(0xbfe6f2, 0x121c26, 1.15);
    scene.add(hemi);
    var key = new T.DirectionalLight(0xffe6b8, 1.55);
    key.position.set(9, 17, 12);
    scene.add(key);
    scene.add(new T.AmbientLight(0x8fb6c9, 0.35));
    var cyanL = new T.PointLight(0x2BC4D8, 90, 52, 2);
    cyanL.position.set(-11, 8, -6);
    scene.add(cyanL);
    var yellowL = new T.PointLight(0xFFC431, 70, 48, 2);
    yellowL.position.set(9, 7, 9);
    scene.add(yellowL);

    world = new T.Group();
    scene.add(world);
    zoneLayer = new T.Group();
    charLayer = new T.Group();
    world.add(zoneLayer, charLayer);

    buildShell();
    bindInput();
    updateCamera(1);
    window.addEventListener('resize', resize);
    if (window.ResizeObserver && hostEl) new ResizeObserver(resize).observe(hostEl);
    running = true;
    loop();
    return true;
  }

  function baseRadius() {
    var w = (canvasEl && canvasEl.clientWidth) || 1200, h = (canvasEl && canvasEl.clientHeight) || 800;
    var a = w / Math.max(h, 1);
    return a < 0.8 ? 80 : (a < 1.1 ? 52 : (a < 1.4 ? 42 : 36));
  }

  function resize() {
    if (!renderer || !canvasEl) return;
    var w = canvasEl.clientWidth || (hostEl && hostEl.clientWidth) || 800;
    var h = canvasEl.clientHeight || (hostEl && hostEl.clientHeight) || 600;
    if (w < 2 || h < 2) return;
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
    if (!userZoomed) { cam.radiusT = baseRadius(); cam.radius = baseRadius(); cam.polarT = camera.aspect < 1 ? 0.62 : 0.86; cam.polar = cam.polarT; }
  }

  function box(w, h, d, color, x, y, z, opts) {
    var m = new T.Mesh(new T.BoxGeometry(w, h, d), new T.MeshStandardMaterial(Object.assign({ color: css(color), roughness: 0.85, metalness: 0.05 }, opts || {})));
    m.position.set(x, y, z);
    return m;
  }

  function makeLabel(text, color, bg) {
    var c = document.createElement('canvas');
    var pad = 18, fs = 44;
    var ctx = c.getContext('2d');
    ctx.font = '700 ' + fs + 'px "SF Arabic",-apple-system,"Segoe UI",Tahoma,sans-serif';
    var w = Math.ceil(ctx.measureText(text).width) + pad * 2;
    c.width = Math.max(64, w); c.height = 74;
    ctx = c.getContext('2d');
    ctx.font = '700 ' + fs + 'px "SF Arabic",-apple-system,"Segoe UI",Tahoma,sans-serif';
    ctx.fillStyle = bg || 'rgba(11,19,27,.94)';
    roundRect(ctx, 0, 0, c.width, c.height, 18); ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,.10)'; ctx.lineWidth = 2; ctx.stroke();
    ctx.fillStyle = color || '#eaf2f8';
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText(text, c.width / 2, c.height / 2 + 2);
    var tex = new T.CanvasTexture(c);
    tex.colorSpace = T.SRGBColorSpace;
    tex.anisotropy = 4;
    var spr = new T.Sprite(new T.SpriteMaterial({ map: tex, transparent: true, depthWrite: false }));
    var scale = 0.0135;
    spr.scale.set(c.width * scale, c.height * scale, 1);
    return spr;
  }
  function roundRect(ctx, x, y, w, h, r) {
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.arcTo(x + w, y, x + w, y + h, r);
    ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r);
    ctx.arcTo(x, y, x + w, y, r);
    ctx.closePath();
  }

  function buildShell() {
    var floor = new T.Mesh(new T.PlaneGeometry(28, 22), new T.MeshStandardMaterial({ color: css('#17283a'), roughness: 1 }));
    floor.rotation.x = -Math.PI / 2;
    floor.position.y = 0;
    world.add(floor);

    var grid = new T.GridHelper(28, 28, 0x1b2a38, 0x152230);
    grid.position.y = 0.005;
    grid.material.transparent = true;
    grid.material.opacity = 0.55;
    world.add(grid);

    // حواف المكتب
    var wallMat = { color: css('#16222e'), roughness: 0.95 };
    world.add(box(28, 0.5, 0.35, '#16222e', 0, 0.25, -10.9));
    world.add(box(0.35, 0.5, 22, '#16222e', -13.9, 0.25, 0));
    world.add(box(0.35, 0.5, 22, '#16222e', 13.9, 0.25, 0));

    buildReception();
    buildMeeting();
    buildBoard();
  }

  function buildReception() {
    var g = new T.Group();
    g.position.set(RECEPTION.x, 0, RECEPTION.z);
    var desk = box(4.6, 0.95, 1.0, '#1b2a37', 0, 0.48, 0);
    g.add(desk);
    var top = box(4.8, 0.09, 1.12, '#2BC4D8', 0, 0.98, 0, { emissive: css('#2BC4D8'), emissiveIntensity: 0.18 });
    g.add(top);
    g.add(box(0.7, 0.55, 0.06, '#22323f', -1.2, 1.3, -0.4));
    var sign = makeLabel('الاستقبال', '#8fe6f2');
    sign.position.set(0, 2.35, 0);
    sign.scale.multiplyScalar(1.1);
    g.add(sign);
    // نبات
    var pot = box(0.42, 0.42, 0.42, '#20303c', 3.0, 0.21, 0.4);
    var leaf = new T.Mesh(new T.ConeGeometry(0.42, 0.9, 8), new T.MeshStandardMaterial({ color: css('#2f6b52'), roughness: 1 }));
    leaf.position.set(3.0, 0.85, 0.4);
    g.add(pot, leaf);
    var hit = box(5.2, 2.4, 1.6, '#000000', 0, 1.2, 0, { visible: false });
    hit.userData = { type: 'reception' };
    g.add(hit);
    interactive.push(hit);
    world.add(g);
  }

  function buildMeeting() {
    var g = new T.Group();
    g.position.set(MEETING.x, 0, MEETING.z);
    var pad = box(6.0, 0.1, 4.8, '#1b2c3d', 0, 0.05, 0);
    g.add(pad);
    var em = new T.MeshBasicMaterial({ color: css('#2BC4D8'), transparent: true, opacity: 0.75 });
    // 4 جدران رفيعة من غير سقف
    var walls = [[0, -2.3, 5.8, 0.08], [0, 2.3, 5.8, 0.08], [-2.9, 0, 0.08, 4.6], [2.9, 0, 0.08, 4.6]];
    walls.forEach(function (w) {
      var m = new T.Mesh(new T.BoxGeometry(w[2], 0.06, w[3]), em);
      m.position.set(w[0], 2.0, w[1]);
      g.add(m);
      var m2 = m.clone(); m2.position.y = 0.02; g.add(m2);
      // زجاج خفيف بين الحافتين
      var glassMat = new T.MeshBasicMaterial({ color: css('#2BC4D8'), transparent: true, opacity: 0.09, side: T.DoubleSide, depthWrite: false });
      var glass = new T.Mesh(new T.BoxGeometry(w[2], 1.9, Math.max(w[3], 0.04)), glassMat);
      glass.position.set(w[0], 1.0, w[1]);
      g.add(glass);
    });
    // أركان
    [[-2.9, -2.3], [2.9, -2.3], [-2.9, 2.3], [2.9, 2.3]].forEach(function (c) {
      g.add(box(0.14, 2.1, 0.14, '#2BC4D8', c[0], 1.05, c[1]));
    });
    g.add(box(3.4, 0.1, 1.5, '#2e4457', 0, 0.76, 0));
    g.add(box(0.3, 0.72, 0.3, '#233547', 0, 0.36, 0));
    for (var i = 0; i < 3; i++) {
      g.add(box(0.5, 0.1, 0.5, '#2b3f52', -1.2 + i * 1.2, 0.45, 1.2));
      g.add(box(0.5, 0.1, 0.5, '#2b3f52', -1.2 + i * 1.2, 0.45, -1.2));
    }
    var sign = makeLabel('غرفة الاجتماعات', '#8fe6f2');
    sign.position.set(0, 2.85, 0);
    g.add(sign);
    var hit = box(6.0, 2.6, 4.8, '#000000', 0, 1.3, 0, { visible: false });
    hit.userData = { type: 'meeting' };
    g.add(hit);
    interactive.push(hit);
    world.add(g);
  }

  function buildBoard() {
    var g = new T.Group();
    g.position.set(BOARD.x, 0, BOARD.z + 0.9);
    boardCanvas = document.createElement('canvas');
    boardCanvas.width = 1024; boardCanvas.height = 470;
    boardCtx = boardCanvas.getContext('2d');
    boardTex = new T.CanvasTexture(boardCanvas);
    boardTex.colorSpace = T.SRGBColorSpace;
    var panel = new T.Mesh(new T.PlaneGeometry(8.2, 3.7), new T.MeshBasicMaterial({ map: boardTex }));
    panel.position.set(0, 3.0, 0.14);
    g.add(panel);
    g.add(box(8.6, 4.1, 0.16, '#1a2735', 0, 3.0, 0));
    g.add(box(0.2, 3.0, 0.2, '#22323f', -3.6, 1.5, 0));
    g.add(box(0.2, 3.0, 0.2, '#22323f', 3.6, 1.5, 0));
    var hit = box(8.6, 4.4, 0.6, '#000000', 0, 3.0, 0.2, { visible: false });
    hit.userData = { type: 'board' };
    g.add(hit);
    interactive.push(hit);
    world.add(g);
  }

  function drawBoard(state) {
    if (!boardCtx) return;
    var ctx = boardCtx, W = boardCanvas.width, H = boardCanvas.height;
    ctx.clearRect(0, 0, W, H);
    ctx.fillStyle = '#0e1a24';
    ctx.fillRect(0, 0, W, H);
    ctx.fillStyle = 'rgba(255,196,49,.10)';
    ctx.fillRect(0, 0, W, 74);
    ctx.fillStyle = '#FFC431';
    ctx.font = '700 40px "SF Arabic",-apple-system,Tahoma,sans-serif';
    ctx.textAlign = 'right';
    ctx.fillText('لوحة المهام', W - 34, 52);

    var tasks = (state && state.tasks) || [];
    var counts = {
      new: tasks.filter(function (t) { return t.status === 'new'; }).length,
      doing: tasks.filter(function (t) { return t.status === 'doing'; }).length,
      review: tasks.filter(function (t) { return t.status === 'review'; }).length,
      done: tasks.filter(function (t) { return t.status === 'done'; }).length
    };
    var today = new Date().toISOString().slice(0, 10);
    var overdue = tasks.filter(function (t) { return t.status !== 'done' && t.due && t.due < today; }).length;
    var items = [
      ['جديدة', counts.new, '#8fb3c7'],
      ['قيد التنفيذ', counts.doing, '#2BC4D8'],
      ['مراجعة', counts.review, '#FFC431'],
      ['مكتملة', counts.done, '#4ad991']
    ];
    var bw = (W - 68 - 3 * 18) / 4;
    for (var i = 0; i < items.length; i++) {
      var x = W - 34 - bw - i * (bw + 18);
      var y = 110;
      ctx.fillStyle = 'rgba(255,255,255,.045)';
      roundRect(ctx, x, y, bw, 190, 18); ctx.fill();
      ctx.fillStyle = items[i][2];
      ctx.font = '700 56px "SF Arabic",-apple-system,Tahoma,sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(String(items[i][1]), x + bw / 2, y + 108);
      ctx.fillStyle = '#9db2c4';
      ctx.font = '600 26px "SF Arabic",-apple-system,Tahoma,sans-serif';
      ctx.fillText(items[i][0], x + bw / 2, y + 156);
    }
    ctx.textAlign = 'right';
    ctx.font = '600 30px "SF Arabic",-apple-system,Tahoma,sans-serif';
    ctx.fillStyle = overdue > 0 ? '#ff8f8f' : '#8ff0c0';
    ctx.fillText(overdue > 0 ? ('متأخر: ' + overdue) : 'مفيش متأخر', W - 34, 360);
    ctx.fillStyle = '#7d94a6';
    ctx.font = '600 26px "SF Arabic",-apple-system,Tahoma,sans-serif';
    ctx.fillText('آخر تحديث ' + today, W - 34, 408);
    boardTex.needsUpdate = true;
  }

  /* ---------------- الشخصيات ---------------- */
  function charMesh(member, deptColor, dim) {
    var g = new T.Group();
    var bodyMat = new T.MeshStandardMaterial({ color: css(deptColor), roughness: 0.75, emissive: css(deptColor), emissiveIntensity: dim ? 0.05 : 0.12, transparent: !!dim, opacity: dim ? 0.5 : 1 });
    var skinTones = ['#e8c49f', '#d9ab80', '#c98f66', '#f0d3b4'];
    var skin = skinTones[(member.name || '').length % skinTones.length];

    var legs = new T.Mesh(new T.CylinderGeometry(0.19, 0.2, 0.52, 10), new T.MeshStandardMaterial({ color: css('#24323f'), roughness: 0.9 }));
    legs.position.y = 0.26;
    var body = new T.Mesh(new T.CylinderGeometry(0.25, 0.3, 0.78, 14), bodyMat);
    body.position.y = 0.92;
    var head = new T.Mesh(new T.SphereGeometry(0.21, 16, 12), new T.MeshStandardMaterial({ color: css(skin), roughness: 0.85 }));
    head.position.y = 1.47;
    var hair = new T.Mesh(new T.SphereGeometry(0.215, 16, 12, 0, Math.PI * 2, 0, Math.PI * 0.55), new T.MeshStandardMaterial({ color: css('#2a2018'), roughness: 1 }));
    hair.position.y = 1.49;
    g.add(legs, body, head, hair);

    var avail = (member.availability || 'available');
    var ringColor = avail === 'busy' ? '#FFC431' : (avail === 'away' ? '#7d8ea0' : '#4ad991');
    var ring = new T.Mesh(new T.RingGeometry(0.34, 0.46, 24), new T.MeshBasicMaterial({ color: css(ringColor), transparent: true, opacity: 0.9, side: T.DoubleSide }));
    ring.rotation.x = -Math.PI / 2;
    ring.position.y = 0.03;
    g.add(ring);

    var shadow = new T.Mesh(new T.CircleGeometry(0.42, 20), new T.MeshBasicMaterial({ color: 0x000000, transparent: true, opacity: 0.22, depthWrite: false }));
    shadow.rotation.x = -Math.PI / 2;
    shadow.position.y = 0.015;
    g.add(shadow);

    var label = makeLabel(member.name, member.kind === 'me' ? '#FFC431' : '#eaf2f8');
    label.position.y = 1.95;
    g.add(label);

    var hit = new T.Mesh(new T.CylinderGeometry(0.55, 0.55, 1.9, 8), new T.MeshBasicMaterial({ visible: false }));
    hit.position.y = 0.95;
    hit.userData = { type: 'member', memberId: member.id };
    g.add(hit);
    interactive.push(hit);

    g.userData = { type: 'member', memberId: member.id, baseY: 0, phase: Math.random() * 6.28, ring: ring };
    return g;
  }

  function rebuild(state) {
    stateRef = state;
    while (zoneLayer.children.length) { zoneLayer.remove(zoneLayer.children[0]); }
    while (charLayer.children.length) { charLayer.remove(charLayer.children[0]); }
    interactive = interactive.filter(function (o) { return o.userData.type === 'reception' || o.userData.type === 'meeting' || o.userData.type === 'board'; });

    var depts = state.departments.slice(0, SLOTS.length);
    depts.forEach(function (d, i) {
      var slot = SLOTS[i];
      var g = new T.Group();
      g.position.set(slot.x, 0, slot.z);

      var pad = box(6.6, 0.1, 4.4, '#1b2c3d', 0, 0.05, 0);
      g.add(pad);
      // إطار القسم بلونه
      var em = new T.MeshBasicMaterial({ color: css(d.color), transparent: true, opacity: 0.85 });
      [[0, -2.2, 6.6, 0.07], [0, 2.2, 6.6, 0.07], [-3.3, 0, 0.07, 4.4], [3.3, 0, 0.07, 4.4]].forEach(function (e) {
        var m = new T.Mesh(new T.BoxGeometry(e[2], 0.04, e[3]), em);
        m.position.set(e[0], 0.11, e[1]);
        g.add(m);
      });

      // مكاتب
      [-1.7, 1.7].forEach(function (dx) {
        var desk = box(2.5, 0.72, 0.95, '#233547', dx, 0.36, -1.0);
        g.add(desk);
        g.add(box(2.6, 0.07, 1.05, '#2e4457', dx, 0.74, -1.0));
        g.add(box(0.55, 0.38, 0.05, '#12202c', dx, 0.95, -1.42));
      });

      var sign = makeLabel(d.name, d.color);
      sign.position.set(0, 2.5, -1.4);
      g.add(sign);

      // زر القسم (منطقة قابلة للضغط)
      var hit = box(6.6, 0.4, 4.4, '#000000', 0, 0.2, 0, { visible: false });
      hit.userData = { type: 'dept', deptId: d.id };
      g.add(hit);
      interactive.push(hit);

      zoneLayer.add(g);

      // شخصيات القسم
      var seated = state.members.filter(function (m) { return (m.deptIds || []).indexOf(d.id) >= 0; }).slice(0, 4);
      var positions = [[-2.0, 0.9], [-0.7, 0.9], [0.7, 0.9], [2.0, 0.9]];
      seated.forEach(function (m, k) {
        var primary = (m.deptIds || [])[0] === d.id;
        var ch = charMesh(m, d.color, !primary);
        ch.position.set(slot.x + positions[k][0], 0, slot.z + positions[k][1]);
        ch.scale.setScalar(1.28);
        ch.userData.deptId = d.id;
        charLayer.add(ch);
      });
    });

    drawBoard(state);
    applySelection();
  }

  function applySelection() {
    charLayer.children.forEach(function (ch) {
      var isSel = selId && ch.userData.memberId === selId;
      ch.scale.setScalar(isSel ? 1.12 : 1);
      if (ch.userData.ring) ch.userData.ring.material.opacity = isSel ? 1 : 0.9;
    });
  }

  function select(memberId) { selId = memberId; applySelection(); }

  function focusMember(memberId) {
    var found = null;
    charLayer.children.forEach(function (ch) { if (ch.userData.memberId === memberId && !found) found = ch; });
    if (!found) return;
    cam.targetT.set(found.position.x, 0.9, found.position.z);
    cam.radiusT = 14; cam.polarT = 0.92; userZoomed = true;
  }
  function focusDept(deptId) {
    var idx = (stateRef ? stateRef.departments : []).findIndex(function (d) { return d.id === deptId; });
    if (idx < 0 || !SLOTS[idx]) return;
    cam.targetT.set(SLOTS[idx].x, 0.8, SLOTS[idx].z);
    cam.radiusT = 14; cam.polarT = 0.92; userZoomed = true;
  }
  function focusBoard() {
    cam.targetT.set(BOARD.x, 1.8, BOARD.z + 1); cam.radiusT = 17; cam.polarT = 1.02; userZoomed = true;
  }
  function resetView() {
    cam.targetT.set(0, 0.8, 0.4); cam.radiusT = baseRadius(); cam.polarT = 0.86; cam.azT = 0; userZoomed = false;
  }

  /* ---------------- إدخال ---------------- */
  function bindInput() {
    var el = canvasEl;
    el.addEventListener('pointerdown', function (e) {
      el.setPointerCapture && el.setPointerCapture(e.pointerId);
      pointers[e.pointerId] = { x: e.clientX, y: e.clientY };
      var ids = Object.keys(pointers);
      if (ids.length === 1) { drag = { x: e.clientX, y: e.clientY, moved: 0, t: Date.now() }; }
      if (ids.length === 2) { pinchStart = dist(pointers[ids[0]], pointers[ids[1]]); drag = null; }
    });
    el.addEventListener('pointermove', function (e) {
      var p = pointers[e.pointerId];
      if (!p) return;
      var dx = e.clientX - p.x, dy = e.clientY - p.y;
      p.x = e.clientX; p.y = e.clientY;
      var ids = Object.keys(pointers);
      if (ids.length >= 2) {
        var d = dist(pointers[ids[0]], pointers[ids[1]]);
        if (pinchStart) { userZoomed = true; cam.radiusT = clamp(cam.radiusT * (pinchStart / Math.max(d, 1)), 9, 52); }
        pinchStart = d;
        return;
      }
      if (drag) {
        drag.moved += Math.abs(dx) + Math.abs(dy);
        cam.azT -= dx * 0.006;
        cam.polarT = clamp(cam.polarT - dy * 0.004, 0.35, 1.38);
      }
    });
    function up(e) {
      var wasDrag = drag;
      delete pointers[e.pointerId];
      if (Object.keys(pointers).length < 2) pinchStart = 0;
      if (wasDrag && wasDrag.moved < 12 && (Date.now() - wasDrag.t) < 600) pick(e);
      drag = null;
    }
    el.addEventListener('pointerup', up);
    el.addEventListener('pointercancel', function (e) { delete pointers[e.pointerId]; drag = null; pinchStart = 0; });
    el.addEventListener('wheel', function (e) {
      e.preventDefault();
      userZoomed = true;
      cam.radiusT = clamp(cam.radiusT + (e.deltaY > 0 ? 1.4 : -1.4), 9, 52);
    }, { passive: false });
  }
  function dist(a, b) { return Math.hypot(a.x - b.x, a.y - b.y); }
  function clamp(v, a, b) { return Math.max(a, Math.min(b, v)); }

  function pick(e) {
    if (!renderer) return;
    var rect = canvasEl.getBoundingClientRect();
    var pt = new T.Vector2(((e.clientX - rect.left) / rect.width) * 2 - 1, -((e.clientY - rect.top) / rect.height) * 2 + 1);
    raycaster.setFromCamera(pt, camera);
    var hits = raycaster.intersectObjects(interactive, false);
    if (!hits.length) return;
    var u = hits[0].object.userData;
    if (u.type === 'member') { onPick({ type: 'member', memberId: u.memberId }); focusMember(u.memberId); }
    else if (u.type === 'dept') { onPick({ type: 'dept', deptId: u.deptId }); focusDept(u.deptId); }
    else if (u.type === 'board') { onPick({ type: 'board' }); focusBoard(); }
    else if (u.type === 'meeting') { onPick({ type: 'meeting' }); }
    else if (u.type === 'reception') { onPick({ type: 'reception' }); }
  }

  function updateCamera(k) {
    cam.az += (cam.azT - cam.az) * k;
    cam.polar += (cam.polarT - cam.polar) * k;
    cam.radius += (cam.radiusT - cam.radius) * k;
    cam.target.lerp(cam.targetT, k);
    var sp = Math.sin(cam.polar), cp = Math.cos(cam.polar);
    camera.position.set(
      cam.target.x + cam.radius * sp * Math.sin(cam.az),
      cam.target.y + cam.radius * cp,
      cam.target.z + cam.radius * sp * Math.cos(cam.az)
    );
    camera.lookAt(cam.target);
  }

  function loop() {
    if (!running) return;
    raf = requestAnimationFrame(loop);
    var t = clock ? clock.getElapsedTime() : 0;
    updateCamera(0.12);
    charLayer.children.forEach(function (ch) {
      var u = ch.userData;
      ch.position.y = Math.sin(t * 1.5 + u.phase) * 0.018;
    });
    renderer.render(scene, camera);
  }

  function setVisible(v) {
    if (!v) { running = false; if (raf) cancelAnimationFrame(raf); raf = null; }
    else if (!running) { running = true; resize(); loop(); }
  }

  function update(state) { if (!renderer) return; rebuild(state); }

  window.Office3D = {
    available: true,
    init: init, update: update, select: select,
    focusMember: focusMember, focusDept: focusDept, focusBoard: focusBoard, resetView: resetView,
    setVisible: setVisible, drawBoard: drawBoard
  };
})();
