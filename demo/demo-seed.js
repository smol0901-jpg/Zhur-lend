/* ==========================================================================
   СменаЛАН — демо-данные.
   Подключается обычным <script> ДО основного бандла и подменяет стартовую
   базу (D2) на «живую» производственную смену — такую же, как на лендинге:
   9 сотрудников, 6 на смене из 7 по плану, 2 опоздания, 3 заявки,
   1 внеплановая смена, датчики, снимки камер, выработка и ФОТ.

   Все даты считаются от сегодняшнего дня, поэтому демо не «стареет».
   Генератор детерминирован (одно зерно), результат одинаков при каждом
   открытии. Версия демо-базы — DEMO_SEED_VERSION: при изменении версии
   старая база в localStorage пересоздаётся.
   ========================================================================== */
(function () {
  "use strict";

  var DEMO_SEED_VERSION = "2026.11-r3";
  window.__smenalanDemoSeedVersion = window.__smenalanCleanStart ? undefined : DEMO_SEED_VERSION;

  /* ---------- утилиты ---------- */
  var pad = function (n) { return String(n).padStart(2, "0"); };
  var key = function (d) { return d.getFullYear() + "-" + pad(d.getMonth() + 1) + "-" + pad(d.getDate()); };
  var parse = function (k) { var p = k.split("-").map(Number); return new Date(p[0], p[1] - 1, p[2], 12, 0, 0); };
  var addDays = function (k, n) { var d = parse(k); d.setDate(d.getDate() + n); return key(d); };
  var weekday = function (k) { return (parse(k).getDay() + 6) % 7; }; // 0 = пн … 6 = вс
  var iso = function (k, min) {
    var d = parse(k); d.setHours(0, 0, 0, 0); d.setMinutes(min);
    return d.toISOString();
  };

  function mulberry32(a) {
    return function () {
      a |= 0; a = (a + 0x6D2B79F5) | 0;
      var t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  var uid = 0;
  var id = function (p) { uid++; return (p || "d") + "-" + uid.toString(36) + "x" + (uid * 7919 % 9973).toString(36); };

  /* Условный «снимок с камеры терминала» в виде SVG data-URI */
  function snapshot(color, label, time, bad) {
    var svg =
      '<svg xmlns="http://www.w3.org/2000/svg" width="320" height="240" viewBox="0 0 320 240">' +
      '<defs><linearGradient id="g" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#2b323d"/><stop offset="1" stop-color="#11151b"/></linearGradient></defs>' +
      '<rect width="320" height="240" fill="url(#g)"/>' +
      '<rect x="0" y="176" width="320" height="64" fill="#0b0e12" opacity=".55"/>' +
      '<circle cx="160" cy="98" r="46" fill="' + color + '" opacity="' + (bad ? ".35" : ".92") + '"/>' +
      '<path d="M64 240c4-52 40-74 96-74s92 22 96 74z" fill="' + color + '" opacity="' + (bad ? ".3" : ".78") + '"/>' +
      '<g stroke="#ffffff" stroke-opacity=".55" stroke-width="2" fill="none"><path d="M104 54v-16h16M216 54v-16h-16M104 142v16h16M216 142v16h-16"/></g>' +
      '<text x="12" y="228" font-family="monospace" font-size="13" fill="#e9edf2" opacity=".9">' + label + ' · ' + time + '</text>' +
      (bad ? '<text x="308" y="228" text-anchor="end" font-family="monospace" font-size="13" fill="#ff8a7a">? лицо не совпало</text>' : '') +
      '</svg>';
    return "data:image/svg+xml;utf8," + encodeURIComponent(svg);
  }

  /* ---------- главный генератор ---------- */
  function build(base) {
    uid = 0;
    var rnd = mulberry32(20261118);
    var now = new Date();
    var today = key(now);
    var nowMin = now.getHours() * 60 + now.getMinutes();
    var monthStart = today.slice(0, 8) + "01";
    var prevMonthDate = new Date(now.getFullYear(), now.getMonth() - 1, 1);
    var prevMonth = prevMonthDate.getFullYear() + "-" + pad(prevMonthDate.getMonth() + 1);
    var HIST = 44;   // дней истории
    var FUT = 21;    // дней вперёд в графике

    var db = JSON.parse(JSON.stringify(base));
    var baseDemo = db.users.filter(function (u) { return u.id === "u-demo"; })[0];

    /* --- цеха и должности --- */
    db.workshops = [
      { id: "w-1", name: "Цех №1 — линия", piecework: false, color: "#3f6d9e" },
      { id: "w-meat", name: "Мясной цех — обвалка птицы", piecework: true, color: "#c74436" },
      { id: "w-pack", name: "Мясной цех — упаковка", piecework: false, color: "#7a4fbf" }
    ];

    /* --- сотрудники --- */
    function emp(o) {
      return {
        id: o.id, username: o.username, password: "", name: o.name, role: "employee",
        workshopId: o.ws, positionId: o.pos, payMode: o.pay, rate: o.rate || 0, shiftCost: o.shiftCost || 0,
        avatar: null, color: o.color, bio: o.bio || "", active: true,
        createdAt: iso(addDays(today, -200), 600),
        info: { phone: o.phone || "", email: o.username + "@prodlan.ru", birth: "", address: "", emergency: "", hiredAt: addDays(today, -o.tenure || -180), docNote: "" }
      };
    }
    var E = {
      demo: baseDemo ? Object.assign({}, baseDemo, { workshopId: "w-meat", positionId: "p-deboner", payMode: "piece", bio: "Песочница для демонстрации: здесь можно отмечаться и записывать выработку." }) : emp({ id: "u-demo", username: "demo", name: "Демо Сотрудник", ws: "w-meat", pos: "p-deboner", pay: "piece", color: "#e56f24" }),
      anna: emp({ id: "u-anna", username: "anna", name: "Анна Петрова", ws: "w-meat", pos: "p-deboner", pay: "piece", color: "#d4578a", phone: "+7 911 200-10-01", tenure: 420 }),
      dmitry: emp({ id: "u-dmitry", username: "dmitry", name: "Дмитрий Волков", ws: "w-meat", pos: "p-deboner", pay: "piece", color: "#3f8f6b", phone: "+7 911 200-10-02", tenure: 300 }),
      igor: emp({ id: "u-igor", username: "igor", name: "Игорь Соколов", ws: "w-1", pos: "p-op", pay: "hour", rate: 320, color: "#3f6d9e", phone: "+7 911 200-10-03", tenure: 700 }),
      sergey: emp({ id: "u-sergey", username: "sergey", name: "Сергей Лебедев", ws: "w-1", pos: "p-op", pay: "hour", rate: 320, color: "#8a6d3b", phone: "+7 911 200-10-04", tenure: 210 }),
      pavel: emp({ id: "u-pavel", username: "pavel", name: "Павел Орлов", ws: "w-1", pos: "p-master", pay: "hour", rate: 450, color: "#5b4fbf", phone: "+7 911 200-10-05", tenure: 900, bio: "Мастер смены, цех №1." }),
      alexey: emp({ id: "u-alexey", username: "alexey", name: "Алексей Морозов", ws: "w-1", pos: "p-op", pay: "hour", rate: 320, color: "#2b7a8a", phone: "+7 911 200-10-06", tenure: 150, bio: "Ночная смена." }),
      maria: emp({ id: "u-maria", username: "maria", name: "Мария Кузнецова", ws: "w-pack", pos: "p-pack", pay: "shift", shiftCost: 2600, color: "#b8527a", phone: "+7 911 200-10-07", tenure: 380 }),
      elena: emp({ id: "u-elena", username: "elena", name: "Елена Фомина", ws: "w-pack", pos: "p-pack", pay: "shift", shiftCost: 2600, color: "#c27a2b", phone: "+7 911 200-10-08", tenure: 260 })
    };
    var root = db.users.filter(function (u) { return u.id === "u-root"; })[0];
    var buh = db.users.filter(function (u) { return u.id === "u-buh"; })[0];
    db.users = [root, buh, E.demo, E.anna, E.dmitry, E.igor, E.sergey, E.pavel, E.alexey, E.maria, E.elena];

    /* --- график ---
       Будни — день, у Алексея — ночные смены пн–чт. В «сегодня» (даже если это
       выходной) всегда ставим «рабочий» план на 7 человек, чтобы демо выглядело
       так же, как на сайте. */
    var schedule = [];
    var absences = {}; // userId|date → "vacation" | "sick" | "off"
    function mark(u, d, t) { absences[u + "|" + d] = t; }
    // отпуск Павла и больничный Елены — в прошлом
    for (var i = 12; i <= 16; i++) mark("u-pavel", addDays(today, -i), "vacation");
    for (var j = 8; j <= 9; j++) mark("u-elena", addDays(today, -j), "sick");
    // выходной по заявкам в будущем (после одобрения)
    mark("u-igor", addDays(today, 9), "vacation"); mark("u-igor", addDays(today, 10), "vacation");

    var days = [];
    for (var d = -HIST; d <= FUT; d++) days.push(addDays(today, d));
    var staffToday = ["u-demo", "u-anna", "u-igor", "u-maria", "u-dmitry", "u-pavel", "u-elena"];

    days.forEach(function (day) {
      var wd = weekday(day);
      var work = wd < 5;
      Object.keys(E).forEach(function (k) {
        var u = E[k];
        var a = absences[u.id + "|" + day];
        if (a) { schedule.push({ userId: u.id, date: day, type: a }); return; }
        if (day === today) {
          if (staffToday.indexOf(u.id) >= 0) schedule.push({ userId: u.id, date: day, type: "day" });
          return; // Сергей и Алексей — без смены (Сергей выйдет «вне графика»)
        }
        // «дырка» в графике через 3 дня: на смене только мастер — её закрывает сценарий «Покрытие недели»
        if (day === addDays(today, 3)) { if (u.id === "u-pavel") schedule.push({ userId: u.id, date: day, type: "day" }); else if (work) schedule.push({ userId: u.id, date: day, type: "off" }); return; }
        if (k === "alexey") { if (wd <= 3) schedule.push({ userId: u.id, date: day, type: "night" }); return; }
        if (!work) { // выходные: дежурная бригада
          var crew = wd === 5 ? ["u-igor", "u-maria", "u-dmitry"] : ["u-pavel", "u-elena", "u-anna"];
          if (crew.indexOf(u.id) >= 0) schedule.push({ userId: u.id, date: day, type: "day" });
          return;
        }
        if (k === "sergey" && wd === 2) { schedule.push({ userId: u.id, date: day, type: "off" }); return; } // среда — выходной Сергея
        schedule.push({ userId: u.id, date: day, type: "day" });
      });
    });
    db.schedule = schedule;

    /* --- отметки и выработка за прошлые дни --- */
    var lateP = { "u-demo": 0.05, "u-anna": 0.1, "u-dmitry": 0.12, "u-igor": 0.03, "u-sergey": 0.1, "u-pavel": 0.1, "u-alexey": 0.05, "u-maria": 0.13, "u-elena": 0.04 };
    var punches = [], production = [], camshots = [], fines = [];
    var pieceBase = { "pr-bird": 0, "pr-file": 22, "pr-wing": 12, "pr-carcass": 30, "pr-skin": 8, "pr-bone": 10 };
    var pieceWho = { "u-demo": 0.9, "u-anna": 1.12, "u-dmitry": 1.0 };

    function pieceFor(uid_, day, factor) {
      var k = pieceWho[uid_];
      Object.keys(pieceBase).forEach(function (p) {
        if (p === "pr-bird") return;
        var q = Math.round(pieceBase[p] * k * factor * (0.82 + rnd() * 0.36) * 10) / 10;
        if (q > 0) production.push({ id: id("pd"), userId: uid_, date: day, productId: p, qty: q, note: "", ts: iso(day, 17 * 60) });
      });
    }

    schedule.forEach(function (s) {
      if (s.date >= today) return;
      if (s.type !== "day" && s.type !== "night") return;
      var u = E[Object.keys(E).filter(function (k) { return E[k].id === s.userId; })[0]];
      var late = rnd() < (lateP[s.userId] || 0.05);
      var start = s.type === "night" ? 1200 : 480;
      var tin = start + (late ? 6 + Math.floor(rnd() * 20) : Math.floor(rnd() * 8) - 6);
      var otRoll = rnd(), ot = otRoll < 0.62 ? 0 : otRoll < 0.82 ? 30 : otRoll < 0.94 ? 60 : 105;
      if (u.payMode === "piece") ot += 30 + Math.floor(rnd() * 3) * 15; // обвальщики задерживаются чаще
      var tout = s.type === "night" ? (480 + ot) % 1440 : 1020 + ot;
      var pid = id("p");
      var p = { id: pid, userId: s.userId, date: s.date, tin: tin, tout: tout, source: rnd() < 0.7 ? "kiosk" : "phone", auto: null };
      punches.push(p);
      if (u.payMode === "piece" && pieceWho[s.userId]) pieceFor(s.userId, s.date, 1);
    });

    // штрафы за систематические опоздания
    fines.push({ id: id("f"), userId: "u-maria", amount: 300, reason: "Опоздание более 15 минут", periodId: null, createdBy: "u-root", ts: iso(addDays(today, -6), 9 * 60) });
    fines.push({ id: id("f"), userId: "u-pavel", amount: 500, reason: "Не закрыл смену по регламенту", periodId: null, createdBy: "u-root", ts: iso(addDays(today, -3), 18 * 60) });
    fines.push({ id: id("f"), userId: "u-dmitry", amount: 200, reason: "Нарушение формы одежды", periodId: null, createdBy: "u-root", ts: iso(addDays(today, -10), 9 * 60) });

    /* --- сегодня: кто уже на смене ---
       Времена привязаны к «сейчас», чтобы приход всегда был в прошлом. */
    var anchor = nowMin >= 8 * 60 + 40 ? 8 * 60 : Math.max(0, nowMin - 40);
    function t0(off) { return Math.max(0, Math.min(nowMin - 1, anchor + off)); }
    var todayPunches = [
      { u: "u-igor", off: 0 },
      { u: "u-demo", off: 2 },
      { u: "u-maria", off: 4 },
      { u: "u-anna", off: 7, late: true },
      { u: "u-dmitry", off: 11, late: true },
      { u: "u-sergey", off: 12, unsched: true }
    ];
    var sergeyPunchId = null;
    todayPunches.forEach(function (tp) {
      var pid = id("p");
      var p = { id: pid, userId: tp.u, date: today, tin: t0(tp.off), tout: null, source: tp.u === "u-igor" || tp.u === "u-maria" ? "kiosk" : (tp.u === "u-anna" ? "phone" : "kiosk"), auto: null };
      if (tp.unsched) { p.auto = "unscheduled"; p.resolution = "pending"; sergeyPunchId = pid; }
      punches.push(p);
      var usr = E[Object.keys(E).filter(function (k) { return E[k].id === tp.u; })[0]];
      camshots.push({ id: id("cs"), userId: tp.u, punchId: pid, ts: iso(today, p.tin), src: snapshot(usr.color, usr.name.split(" ")[0], pad(Math.floor(p.tin / 60)) + ":" + pad(p.tin % 60), tp.u === "u-sergey"), status: tp.u === "u-igor" ? "ok" : (tp.u === "u-sergey" ? "bad" : "new"), dir: "in" });
      p.photo = camshots[camshots.length - 1].id;
    });
    // ранее: несколько снимков, чтобы архив камеры не был пустым
    [-1, -2, -3].forEach(function (back, bi) {
      ["u-anna", "u-pavel", "u-elena", "u-alexey"].slice(0, 3 + (bi % 2)).forEach(function (uid2, ui) {
        var usr2 = E[Object.keys(E).filter(function (k) { return E[k].id === uid2; })[0]];
        var d2 = addDays(today, back), m = 480 + ui * 3 + bi;
        camshots.push({ id: id("cs"), userId: uid2, punchId: null, ts: iso(d2, m), src: snapshot(usr2.color, usr2.name.split(" ")[0], pad(Math.floor(m / 60)) + ":" + pad(m % 60), false), status: bi === 0 && ui === 1 ? "bad" : "ok", dir: ui === 2 ? "out" : "in" });
      });
    });
    db.punches = punches;
    db.camshots = camshots;
    db.fines = fines;

    // выработка сегодня (пропорционально времени)
    var fr = Math.max(0.06, Math.min(1, (nowMin - 480) / 540));
    ["u-demo", "u-anna", "u-dmitry"].forEach(function (u) { pieceFor(u, today, fr); });
    db.production = production;

    /* --- заявки: 3 ждут решения, остальные — с историей решений --- */
    var reqs = [];
    var created = function (min) { return iso(today, min); };
    reqs.push({ id: id("rq"), userId: "u-anna", kind: "vacation", date: addDays(today, 2), dateEnd: addDays(today, 6), targetUserId: null, note: "Отпуск за свой счёт, семейные обстоятельства", status: "pending", createdAt: created(9 * 60 + 12) });
    reqs.push({ id: id("rq"), userId: "u-maria", kind: "swap", date: addDays(today, 3), dateEnd: addDays(today, 3), targetUserId: "u-elena", note: "Меняюсь с Еленой, нужно к врачу", status: "pending", createdAt: created(8 * 60 + 40) });
    reqs.push({ id: id("rq"), userId: "u-dmitry", kind: "extra", date: addDays(today, 1), dateEnd: addDays(today, 1), targetUserId: null, note: "Готов выйти в доп. смену — большая поставка птицы", status: "pending", createdAt: created(7 * 60 + 55) });
    reqs.push({ id: id("rq"), userId: "u-sergey", kind: "resolution", date: today, note: "Вне графика: вышел без смены в плане — требуется подтверждение руководителя.", status: "pending", createdAt: created(Math.max(1, t0(12))), punchId: sergeyPunchId });
    reqs.push({ id: id("rq"), userId: "u-igor", kind: "vacation", date: addDays(today, 9), dateEnd: addDays(today, 10), targetUserId: null, note: "Два дня к отпуску", status: "approved", decidedBy: "u-root", decisionNote: "Одобрено", createdAt: iso(addDays(today, -4), 10 * 60) });
    reqs.push({ id: id("rq"), userId: "u-pavel", kind: "extra", date: addDays(today, -5), dateEnd: addDays(today, -5), targetUserId: null, note: "Выйду в субботу — инвентаризация", status: "approved", decidedBy: "u-root", decisionNote: "Одобрено", createdAt: iso(addDays(today, -9), 12 * 60) });
    reqs.push({ id: id("rq"), userId: "u-elena", kind: "swap", date: addDays(today, -2), dateEnd: addDays(today, -2), targetUserId: "u-maria", note: "Нужно уйти пораньше", status: "rejected", decidedBy: "u-root", decisionNote: "В упаковке в этот день некому заменить", createdAt: iso(addDays(today, -6), 15 * 60) });
    db.requests = reqs;

    /* --- события графика --- */
    db.events = [
      { id: id("ev"), userId: "u-igor", ts: iso(addDays(today, -4), 10 * 60 + 20), by: "Суперадминистратор", changes: [{ date: addDays(today, 9), from: "day", to: "vacation" }, { date: addDays(today, 10), from: "day", to: "vacation" }], comment: "Отпуск по заявке", readBy: [] },
      { id: id("ev"), userId: "u-pavel", ts: iso(addDays(today, -5), 9 * 60), by: "Суперадминистратор", changes: [{ date: addDays(today, -5), from: "off", to: "day" }], comment: "Инвентаризация", readBy: ["u-pavel"] }
    ];

    /* --- напоминания, стена, уведомления --- */
    db.reminders = [
      { id: id("rm"), title: "Инструктаж по технике безопасности", text: "Всем сотрудникам цеха — пройти инструктаж до конца недели.", targetType: "all", targetId: null, due: addDays(today, 2), createdBy: "u-root", createdAt: iso(today, 8 * 60), doneBy: [] },
      { id: id("rm"), title: "Проверить температуру в камере", text: "Журнал температуры камеры хранения — каждые 2 часа.", targetType: "workshop", targetId: "w-meat", due: today, createdBy: "u-root", createdAt: iso(today, 8 * 60), doneBy: [] },
      { id: id("rm"), title: "Сдать расчёт выработки за неделю", text: "Мастер смены — до 17:00 в пятницу.", targetType: "user", targetId: "u-pavel", due: addDays(today, 3), createdBy: "u-root", createdAt: iso(addDays(today, -1), 16 * 60), doneBy: [] }
    ];
    var p1 = db.posts[0];
    db.posts = [
      { id: id("po"), userId: "u-root", pinned: true, ts: iso(addDays(today, -1), 9 * 60), text: "Добро пожаловать в демо «СменаЛАН»!\n\nЭто живая песочница: отмечайтесь, записывайте выработку, меняйте график. Вход: demo (без пароля) или root / root. Бот-помощник умеет показать работу системы по готовым сценариям — раздел «ИИ-бот и скрипты».", image: null, attachments: [], link: null, bg: "g1", animated: true, likes: ["u-igor", "u-anna", "u-demo"], comments: [{ id: id("c"), userId: "u-igor", text: "Отметка занимает пару секунд 👍", ts: iso(today, 8 * 60 + 3) }] },
      { id: id("po"), userId: "u-pavel", pinned: false, ts: iso(addDays(today, -2), 17 * 60 + 40), text: "Смена закрыта по плану. Сегодня выработка выше нормы — спасибо всем!", image: null, attachments: [], link: null, bg: "g2", animated: false, likes: ["u-maria", "u-dmitry", "u-root"], comments: [] },
      { id: id("po"), userId: "u-root", pinned: false, ts: iso(addDays(today, -4), 10 * 60), text: "Напоминаем: в понедельник запускаем новый график упаковки. Заявки на замену — через раздел «Заявки».", image: null, attachments: [], link: null, bg: "g3", animated: false, likes: ["u-elena"], comments: [{ id: id("c"), userId: "u-maria", text: "Принято!", ts: iso(addDays(today, -4), 10 * 60 + 30) }] },
      p1
    ];
    db.notices = [
      { id: id("nt"), audience: "all", text: "Демо запущено. Вход: demo без пароля · root / root · buh / 1234.", ts: iso(today, 7 * 60 + 30), readBy: [] },
      { id: id("nt"), audience: "u-demo", text: "Вы отметились на смене. Не забудьте записать выработку в разделе «Выработка».", ts: iso(today, t0(2)), readBy: [] }
    ];

    /* --- сообщения --- */
    var thMeat = id("th"), thAll = id("th");
    db.threads = [
      { id: thMeat, kind: "group", name: "Мясной цех", workshopId: "w-meat", members: ["u-root", "u-demo", "u-anna", "u-dmitry"], createdBy: "u-root", createdAt: iso(addDays(today, -30), 9 * 60) },
      { id: thAll, kind: "group", name: "Мастера и руководство", workshopId: null, members: ["u-root", "u-pavel", "u-buh"], createdBy: "u-root", createdAt: iso(addDays(today, -30), 9 * 60) }
    ];
    db.messages = [
      { id: id("m"), threadId: thMeat, userId: "u-root", text: "Сегодня приёмка птицы к 11:00, готовьте линию.", file: null, ts: iso(today, 8 * 60 + 15) },
      { id: id("m"), threadId: thMeat, userId: "u-anna", text: "Поняла, начинаем с филе.", file: null, ts: iso(today, 8 * 60 + 22) },
      { id: id("m"), threadId: thMeat, userId: "u-dmitry", text: "Крылья — после обеда.", file: null, ts: iso(today, 8 * 60 + 30) },
      { id: id("m"), threadId: thAll, userId: "u-buh", text: "Период за прошлый месяц получила, расчёты сходятся.", file: null, ts: iso(addDays(today, -2), 14 * 60) }
    ];

    /* --- датчики (по часам за сутки) --- */
    var sensors = [];
    for (var h = 0; h < 8; h++) {
      var ts = iso(today, Math.max(0, nowMin - h * 60));
      sensors.push({ id: id("se"), name: "temp_myasnoy", value: Math.round((4.2 + (rnd() - 0.5) * 0.8) * 10) / 10, unit: "°C", ts: ts });
      sensors.push({ id: id("se"), name: "humidity", value: Math.round(62 + (rnd() - 0.5) * 6), unit: "%", ts: ts });
    }
    sensors[0].value = 4.2; sensors[1].value = 62;
    db.sensors = sensors;

    /* --- оценки и периоды --- */
    db.ratings = [];
    [["u-igor", 92], ["u-anna", 88], ["u-demo", 80], ["u-dmitry", 85], ["u-pavel", 90], ["u-maria", 74], ["u-elena", 91], ["u-sergey", 78], ["u-alexey", 83]].forEach(function (r) {
      db.ratings.push({ id: id("rt"), userId: r[0], month: prevMonth, points: r[1], note: "", by: "u-root", ts: iso(monthStart, 600) });
    });
    var prevFrom = prevMonth + "-01";
    var prevTo = key(new Date(prevMonthDate.getFullYear(), prevMonthDate.getMonth() + 1, 0));
    var monthsRu = ["Январь", "Февраль", "Март", "Апрель", "Май", "Июнь", "Июль", "Август", "Сентябрь", "Октябрь", "Ноябрь", "Декабрь"];
    db.periods = [
      { id: id("pr"), kind: "month", from: prevFrom, to: prevTo, label: monthsRu[prevMonthDate.getMonth()] + " " + prevMonthDate.getFullYear(), status: "approved", approvedBy: "u-root", ts: iso(monthStart, 11 * 60) }
    ];

    /* --- скрипты бота --- */
    db.scripts = [
      { id: id("sc"), name: "Утренний бриф", enabled: true, ts: iso(today, 7 * 60), lines: ["кто на смене", "опоздания", "заявки", "неделя"] },
      { id: id("sc"), name: "Контроль цеха", enabled: true, ts: iso(today, 7 * 60), lines: ["кто на смене", "статистика anna", "лучший"] },
      { id: id("sc"), name: "Итоги недели", enabled: false, ts: iso(today, 7 * 60), lines: ["лучший", "анализ стены", "неделя"] }
    ];

    /* --- журнал --- */
    var audit = [];
    function log(day, min, actor, action, details) { audit.push({ id: id("au"), ts: iso(day, min), actor: actor, action: action, details: details }); }
    log(today, t0(0), "Игорь Соколов", "Отметка", "Игорь Соколов — начало смены (" + pad(Math.floor(t0(0) / 60)) + ":" + pad(t0(0) % 60) + ")");
    log(today, t0(2), "Демо Сотрудник", "Отметка", "Демо Сотрудник — начало смены");
    log(today, t0(7), "Анна Петрова", "Отметка", "Анна Петрова — начало смены (с телефона)");
    log(today, t0(12), "Сергей Лебедев", "Отметка", "Сергей Лебедев — начало смены ВНЕ ГРАФИКА");
    log(addDays(today, -1), 17 * 60 + 40, "Павел Орлов", "Выработка", "Павел Орлов закрыл смену");
    log(addDays(today, -3), 18 * 60, "Суперадминистратор", "Штрафы", "Павел Орлов: 500 ₽ — Не закрыл смену по регламенту");
    log(addDays(today, -4), 10 * 60 + 20, "Суперадминистратор", "График", "Игорь Соколов: отпуск ×2 дн.");
    log(addDays(today, -6), 9 * 60, "Суперадминистратор", "Штрафы", "Мария Кузнецова: 300 ₽ — Опоздание более 15 минут");
    log(monthStart, 11 * 60, "Суперадминистратор", "Расчёты", "Период «" + monthsRu[prevMonthDate.getMonth()] + "» передан бухгалтерии");
    db.audit = audit.sort(function (a, b) { return b.ts.localeCompare(a.ts); }).concat(db.audit || []);

    /* --- настройки --- */
    db.settings = Object.assign({}, db.settings, { aiMode: "adv", camOn: true, kioskFree: true, kioskTheme: "steel", bestOn: true, bestUserId: "u-anna" });
    db.demoSeed = DEMO_SEED_VERSION;
    return db;
  }

  window.__smenalanDemoSeed = function (base) {
    if (window.__smenalanCleanStart) return base; // «чистый старт»: только учётные записи по умолчанию
    try { return build(base); }
    catch (e) { console.error("[СменаЛАН] не удалось собрать демо-данные", e); return base; }
  };
})();
