/* ==========================================================================
   СменаЛАН — интерактив лендинга
   Без зависимостей. Всё работает как прогрессивное улучшение:
   без JS страница остаётся читаемой.
   ========================================================================== */
(() => {
  "use strict";

  const $ = (sel, root = document) => root.querySelector(sel);
  const $$ = (sel, root = document) => Array.from(root.querySelectorAll(sel));
  const root = document.documentElement;
  root.classList.add("js");

  /* ---------- toast ---------- */

  const toastEl = $("#toast");
  let toastTimer = null;

  function toast(message) {
    if (!toastEl) return;
    toastEl.textContent = message;
    toastEl.hidden = false;
    clearTimeout(toastTimer);
    requestAnimationFrame(() => toastEl.classList.add("in"));
    toastTimer = setTimeout(() => {
      toastEl.classList.remove("in");
      setTimeout(() => { toastEl.hidden = true; }, 260);
    }, 3400);
  }
  window.siteToast = toast;

  /* ---------- тема ---------- */

  const THEME_KEY = "smenalan.site.theme";
  const themeBtn = $("#themeBtn");

  function applyTheme(theme) {
    root.dataset.theme = theme;
    if (themeBtn) {
      themeBtn.setAttribute("aria-pressed", String(theme === "dark"));
      themeBtn.title = theme === "dark" ? "Светлая тема" : "Тёмная тема";
    }
  }

  function currentTheme() {
    return root.dataset.theme === "dark" ? "dark" : "light";
  }

  if (themeBtn) {
    themeBtn.addEventListener("click", () => {
      const next = currentTheme() === "dark" ? "light" : "dark";
      applyTheme(next);
      try { localStorage.setItem(THEME_KEY, next); } catch (_) { /* приватный режим */ }
      toast(next === "dark" ? "Тёмная тема включена" : "Светлая тема включена");
    });
  }

  // Если пользователь ещё не выбирал тему — следуем системной.
  try {
    if (!localStorage.getItem(THEME_KEY)) {
      const mq = window.matchMedia("(prefers-color-scheme: dark)");
      applyTheme(mq.matches ? "dark" : "light");
      mq.addEventListener?.("change", (event) => {
        try {
          if (!localStorage.getItem(THEME_KEY)) applyTheme(event.matches ? "dark" : "light");
        } catch (_) { /* ignore */ }
      });
    } else {
      applyTheme(localStorage.getItem(THEME_KEY) === "dark" ? "dark" : "light");
    }
  } catch (_) {
    applyTheme(root.dataset.theme === "dark" ? "dark" : "light");
  }

  /* ---------- прокрутка, прогресс, шапка ---------- */

  const progress = $("#progress");
  const header = $("#top");
  let scrollTick = false;

  function onScroll() {
    scrollTick = false;
    const top = window.scrollY || root.scrollTop;
    const height = Math.max(1, root.scrollHeight - window.innerHeight);
    if (progress) progress.style.width = `${Math.min(100, (top / height) * 100)}%`;
    if (header) header.classList.toggle("scrolled", top > 8);
  }

  window.addEventListener("scroll", () => {
    if (!scrollTick) {
      scrollTick = true;
      requestAnimationFrame(onScroll);
    }
  }, { passive: true });
  window.addEventListener("resize", onScroll, { passive: true });
  onScroll();

  /* ---------- мобильное меню ---------- */

  const burger = $("#burger");
  const mobileNav = $("#mobileNav");

  function setMenu(open) {
    if (!burger || !mobileNav) return;
    mobileNav.hidden = !open;
    burger.setAttribute("aria-expanded", String(open));
    burger.setAttribute("aria-label", open ? "Закрыть меню" : "Меню");
    document.body.classList.toggle("menu-open", open);
  }

  if (burger && mobileNav) {
    burger.addEventListener("click", () => setMenu(mobileNav.hidden));
    $$("a", mobileNav).forEach((link) => link.addEventListener("click", () => setMenu(false)));
    document.addEventListener("keydown", (event) => {
      if (event.key === "Escape") setMenu(false);
    });
    document.addEventListener("click", (event) => {
      if (!mobileNav.hidden && header && !header.contains(event.target)) setMenu(false);
    });
    window.matchMedia("(min-width: 1121px)").addEventListener?.("change", (event) => {
      if (event.matches) setMenu(false);
    });
  }

  /* ---------- появление блоков ---------- */

  if ("IntersectionObserver" in window) {
    const revealSelectors = [
      ".section-head", ".quote", ".pain-card", ".step", ".contour-stage",
      ".kiosk-copy", ".kiosk-wrap", ".module-note", ".role-card", ".matrix-wrap",
      ".control-item", ".snapshot-card", ".audit-card", ".analyst-card", ".calc-card",
      ".money-visual", ".system-card", ".flow-node", ".terminal-block", ".stats-row",
      ".tl-item", ".compare-wrap", ".term-card", ".contact-copy", ".contact-form"
    ];
    const revealObserver = new IntersectionObserver((entries) => {
      entries.forEach((entry) => {
        if (entry.isIntersecting) {
          entry.target.classList.add("in");
          revealObserver.unobserve(entry.target);
        }
      });
    }, { threshold: 0.08, rootMargin: "0px 0px -6% 0px" });

    $$(revealSelectors.join(",")).forEach((el) => {
      el.classList.add("reveal");
      const parent = el.parentElement;
      if (parent) {
        const group = Array.from(parent.children).filter((child) => child.matches?.(".pain-card, .role-card, .system-card, .term-card, .tl-item, .flow-node"));
        const index = group.indexOf(el);
        if (index > 0) el.classList.add(`d${Math.min(3, index % 3)}`);
      }
      revealObserver.observe(el);
    });
  }

  /* ---------- активный пункт навигации ---------- */

  const navLinks = $$(".nav a[href^='#']");
  if (navLinks.length && "IntersectionObserver" in window) {
    const sections = $$("main section[id]").filter((section) =>
      navLinks.some((link) => link.getAttribute("href") === `#${section.id}`)
    );
    const setCurrent = (id) => {
      navLinks.forEach((link) => {
        const active = link.getAttribute("href") === `#${id}`;
        link.classList.toggle("current", active);
        if (active) link.setAttribute("aria-current", "true");
        else link.removeAttribute("aria-current");
      });
    };
    const navObserver = new IntersectionObserver((entries) => {
      const visible = entries.filter((entry) => entry.isIntersecting);
      if (visible.length) setCurrent(visible[0].target.id);
    }, { rootMargin: "-35% 0px -55% 0px", threshold: 0 });
    sections.forEach((section) => navObserver.observe(section));
  }

  /* ---------- часы ---------- */

  const heroClock = $("#heroClock");
  const kioskClock = $("#kioskClock");
  const kioskDate = $("#kioskDate");
  const timeFmt = new Intl.DateTimeFormat("ru-RU", { hour: "2-digit", minute: "2-digit", second: "2-digit" });
  const dateFmt = new Intl.DateTimeFormat("ru-RU", { weekday: "long", day: "numeric", month: "long" });

  function tickClock() {
    const now = new Date();
    const time = timeFmt.format(now);
    if (heroClock) heroClock.textContent = time;
    if (kioskClock) kioskClock.textContent = time;
    if (kioskDate) {
      const text = dateFmt.format(now);
      kioskDate.textContent = text.charAt(0).toUpperCase() + text.slice(1);
    }
  }
  tickClock();
  setInterval(tickClock, 1000);

  /* ---------- демо-отметка в hero ---------- */

  const heroPunch = $("#heroPunch");
  const demoRow = $(".app-person[data-user='demo']");
  const appBadge = $(".app-badge");
  let punchTimer = null;
  let punchSeconds = 0;
  let punched = false;

  function formatTimer(seconds) {
    const h = Math.floor(seconds / 3600);
    const m = Math.floor((seconds % 3600) / 60);
    const s = seconds % 60;
    if (h > 0) return `${h}:${String(m).padStart(2, "0")}`;
    return `${m}:${String(s).padStart(2, "0")}`;
  }

  if (heroPunch && demoRow) {
    const timerEl = $(".timer", demoRow);
    heroPunch.addEventListener("click", () => {
      if (!punched) {
        punched = true;
        punchSeconds = 0;
        if (timerEl) timerEl.textContent = "0:00";
        if (appBadge) appBadge.textContent = "7 на смене";
        heroPunch.innerHTML = '<svg><use href="#i-out"/></svg>Закончить смену';
        heroPunch.classList.remove("btn-primary");
        heroPunch.classList.add("btn-ghost-dark");
        clearInterval(punchTimer);
        punchTimer = setInterval(() => {
          punchSeconds += 1;
          if (timerEl) timerEl.textContent = formatTimer(punchSeconds);
        }, 1000);
        toast("Демо-отметка: смена началась. В живом приложении время сохранится в базе.");
      } else {
        punched = false;
        clearInterval(punchTimer);
        if (appBadge) appBadge.textContent = "6 на смене";
        heroPunch.innerHTML = '<svg><use href="#i-in"/></svg>Отметиться';
        heroPunch.classList.add("btn-primary");
        heroPunch.classList.remove("btn-ghost-dark");
        toast(`Смена закрыта: ${formatTimer(punchSeconds)}. Это макет — настоящее демо запишет часы.`);
      }
    });
  }

  /* ---------- контуры ---------- */

  const contourTabs = $$(".contour-tab");
  const contourPanels = $$(".contour-panel");

  contourTabs.forEach((tab, index) => {
    tab.tabIndex = index === 0 ? 0 : -1;
    tab.addEventListener("click", () => {
      contourTabs.forEach((item) => {
        const active = item === tab;
        item.classList.toggle("active", active);
        item.setAttribute("aria-selected", String(active));
        item.tabIndex = active ? 0 : -1;
      });
      contourPanels.forEach((panel) => {
        const active = panel.id === tab.getAttribute("aria-controls");
        panel.hidden = !active;
        panel.classList.toggle("active", active);
      });
    });
    tab.addEventListener("keydown", (event) => {
      if (event.key !== "ArrowRight" && event.key !== "ArrowLeft") return;
      event.preventDefault();
      const next = contourTabs[(index + (event.key === "ArrowRight" ? 1 : contourTabs.length - 1)) % contourTabs.length];
      next.focus();
      next.click();
    });
  });

  /* ---------- модули ---------- */

  const moduleTabs = $$(".module-tab");
  const moduleCards = $$(".module-card");
  const moduleGrid = $("#moduleGrid");

  if (moduleGrid) {
    moduleGrid.setAttribute("role", "tabpanel");
    moduleGrid.setAttribute("aria-label", "Модули выбранной группы");
  }

  moduleTabs.forEach((tab, index) => {
    tab.tabIndex = index === 0 ? 0 : -1;
    tab.setAttribute("aria-controls", "moduleGrid");
    const activate = () => {
      const group = tab.dataset.group;
      moduleTabs.forEach((item) => {
        const active = item === tab;
        item.classList.toggle("active", active);
        item.setAttribute("aria-selected", String(active));
        item.tabIndex = active ? 0 : -1;
      });
      moduleCards.forEach((card) => {
        card.hidden = card.dataset.group !== group;
      });
    };
    tab.addEventListener("click", activate);
    tab.addEventListener("keydown", (event) => {
      if (event.key !== "ArrowRight" && event.key !== "ArrowLeft") return;
      event.preventDefault();
      const next = moduleTabs[(index + (event.key === "ArrowRight" ? 1 : moduleTabs.length - 1)) % moduleTabs.length];
      next.focus();
      next.click();
    });
  });

  /* ---------- kiosk ---------- */

  const kiosk = $("#kioskDemo");
  const kioskSub = $("#kioskSub");
  const kioskPinToggle = $("#kioskPin");
  const kioskCamToggle = $("#kioskCam");
  const kioskFlash = $("#kioskFlash");
  const kioskPinPanel = $("#kioskPinPanel");
  const pinInput = $("#pinInput");
  const pinWho = $("#pinWho");
  const themeNames = { steel: "Сталь", mint: "Мята", sunset: "Закат", ocean: "Океан", light: "Светлая" };
  let kioskTheme = "steel";
  let flashTimer = null;
  let pinPending = null;

  function updateKioskSub() {
    if (!kioskSub) return;
    kioskSub.textContent = `тема «${themeNames[kioskTheme]}» · камера ${kioskCamToggle?.checked ? "вкл" : "выкл"}`;
  }

  $$(".theme-dot").forEach((dot) => {
    dot.addEventListener("click", () => {
      kioskTheme = dot.dataset.kioskTheme || "steel";
      if (kiosk) kiosk.dataset.kioskTheme = kioskTheme;
      $$(".theme-dot").forEach((item) => {
        const active = item === dot;
        item.classList.toggle("active", active);
        item.setAttribute("aria-pressed", String(active));
      });
      updateKioskSub();
    });
  });

  kioskCamToggle?.addEventListener("change", updateKioskSub);

  function kioskTime() {
    return new Intl.DateTimeFormat("ru-RU", { hour: "2-digit", minute: "2-digit" }).format(new Date());
  }

  function commitKiosk(card, direction, name) {
    const status = $(".kp-status", card);
    const arrowUse = $(".kp-arrow use", card);
    const isIn = direction === "in";

    card.dataset.status = isIn ? "in" : "out";
    if (status) {
      status.classList.toggle("off", !isIn);
      status.innerHTML = isIn ? "<i></i>на смене" : "не на смене";
    }
    if (arrowUse) arrowUse.setAttribute("href", isIn ? "#i-out" : "#i-in");

    if (kioskFlash) {
      const icon = $("#flashIco");
      const iconUse = icon ? $("use", icon) : null;
      const nameEl = $("#flashName");
      const textEl = $("#flashText");
      const snapEl = $("#flashSnap");
      if (icon) icon.className = `flash-ico${isIn ? "" : " out"}`;
      if (iconUse) iconUse.setAttribute("href", isIn ? "#i-in" : "#i-out");
      if (nameEl) nameEl.textContent = name;
      if (textEl) textEl.textContent = `${isIn ? "Начало смены" : "Конец смены"} · ${kioskTime()}`;
      if (snapEl) snapEl.textContent = kioskCamToggle?.checked ? "снимок сохранён в архив" : "снимок отключён";
      kioskFlash.hidden = false;
      clearTimeout(flashTimer);
      flashTimer = setTimeout(() => { kioskFlash.hidden = true; }, 2800);
    }
  }

  function closePin() {
    if (kioskPinPanel) kioskPinPanel.hidden = true;
    pinPending = null;
    if (pinInput) {
      pinInput.value = "";
      pinInput.classList.remove("err");
    }
  }

  function openPin(card, direction, name) {
    pinPending = { card, direction, name };
    if (pinWho) pinWho.textContent = name;
    if (kioskPinPanel) kioskPinPanel.hidden = false;
    if (pinInput) {
      pinInput.value = "";
      pinInput.classList.remove("err");
      setTimeout(() => pinInput.focus(), 60);
    }
  }

  $$(".kiosk-person").forEach((card) => {
    card.addEventListener("click", () => {
      const name = $(".kp-name", card)?.textContent?.trim() || "Сотрудник";
      const direction = card.dataset.status === "in" ? "out" : "in";
      if (kioskPinToggle?.checked) openPin(card, direction, name);
      else commitKiosk(card, direction, name);
    });
  });

  $("#pinCancel")?.addEventListener("click", closePin);
  $("#pinOk")?.addEventListener("click", () => {
    if (!pinPending || !pinInput) return;
    if (pinInput.value.trim() === "1234") {
      const { card, direction, name } = pinPending;
      closePin();
      commitKiosk(card, direction, name);
    } else {
      pinInput.classList.add("err");
      pinInput.value = "";
      pinInput.focus();
      const card = pinInput.closest(".kiosk")?.querySelector(".pin-card");
      if (card) {
        card.classList.remove("shake");
        void card.offsetWidth;
        card.classList.add("shake");
      }
      toast("Неверный PIN. Подсказка для демо: 1234");
    }
  });
  pinInput?.addEventListener("keydown", (event) => {
    if (event.key === "Enter") {
      event.preventDefault();
      $("#pinOk")?.click();
    }
    if (event.key === "Escape") closePin();
  });

  /* ---------- ИИ-аналитик ---------- */

  const aiAnswers = {
    late: {
      title: "Опоздания: 3 человека",
      text: "Чаще других: Мария (2), Павел (1), Анна (1). Больше всего — в утреннюю смену понедельника. Стоит проверить начало смены и напомнить о графике."
    },
    fot: {
      title: "Прогноз ФОТ: 1 190 272 ₽",
      text: "К концу месяца ожидается рост на 8% к прошлому периоду. Основной вклад — переработки в мясном цехе (4,5 ч) и две внеплановые смены."
    },
    plan: {
      title: "График: 2 конфликта",
      text: "18 ноября Сергей Лебедев вне графика, 21 ноября у Анны Петровой отпуск и ночная смена одновременно. Предлагаю заменить смену или подтвердить переработку."
    },
    best: {
      title: "Лучший по выработке: Дмитрий Волков",
      text: "42 кг филе за смену при норме 35 кг. Средняя выработка цеха — 31 кг. Стоит проверить расценки и распределение задач."
    }
  };
  const aiAnswer = $("#aiAnswer");

  function renderAiAnswer(key) {
    const data = aiAnswers[key] || aiAnswers.late;
    if (!aiAnswer) return;
    aiAnswer.textContent = "";
    const title = document.createElement("b");
    title.textContent = data.title;
    const text = document.createElement("p");
    text.textContent = data.text;
    aiAnswer.append(title, text);
  }

  $$(".q-chip").forEach((chip) => {
    chip.addEventListener("click", () => {
      $$(".q-chip").forEach((item) => item.classList.toggle("active", item === chip));
      renderAiAnswer(chip.dataset.ai);
    });
  });

  $("#aiRefresh")?.addEventListener("click", () => {
    $$("#aiBars span").forEach((bar) => {
      if (bar.classList.contains("weekend")) return;
      const value = 90 + Math.floor(Math.random() * 11);
      bar.style.setProperty("--h", `${value}%`);
    });
    const attendance = $("#aiAtt");
    if (attendance) attendance.textContent = `${92 + Math.floor(Math.random() * 6)}%`;
    toast("Аналитика пересчитана по локальной базе. Данные не покидали устройство.");
  });

  /* ---------- калькулятор ---------- */

  const payTabs = $$(".calc-tab");
  const payPanels = $$("[data-pay-panel]");
  const calcTotal = $("#calcTotal");
  const calcBreakdown = $("#calcBreakdown");
  let payMode = "hour";

  const rubFmt = new Intl.NumberFormat("ru-RU", { maximumFractionDigits: 0 });
  const money = (value) => `${rubFmt.format(Math.round(value))} ₽`;

  function numberValue(selector) {
    const input = $(selector);
    const value = input ? parseFloat(input.value) : 0;
    return Number.isFinite(value) && value > 0 ? value : 0;
  }

  function calculate() {
    let base = 0;
    let night = 0;
    let overtime = 0;
    const fine = numberValue("#calcFine");
    const rows = [];

    if (payMode === "hour") {
      const hours = numberValue("#calcHours");
      const rate = numberValue("#calcRate");
      const nightHours = numberValue("#calcNight");
      const otHours = numberValue("#calcOt");
      base = hours * rate;
      night = nightHours * rate * 0.2;
      overtime = otHours * rate * 1.5;
      rows.push(["База", money(base)], ["Ночные +20%", money(night)], ["Переработка ×1,5", money(overtime)]);
    } else if (payMode === "shift") {
      base = numberValue("#calcShifts") * numberValue("#calcShiftCost");
      rows.push(["Смены", money(base)]);
    } else {
      base = numberValue("#calcQty") * numberValue("#calcPrice");
      rows.push(["Выработка", money(base)]);
    }

    const total = Math.max(0, base + night + overtime - fine);
    rows.push(["Штрафы", `−${money(fine)}`]);

    return { total, rows, base, night, overtime, fine };
  }

  function renderCalc() {
    const result = calculate();
    if (calcTotal) calcTotal.textContent = money(result.total);
    if (calcBreakdown) {
      calcBreakdown.textContent = "";
      result.rows.forEach(([label, value]) => {
        const row = document.createElement("div");
        const name = document.createElement("span");
        const amount = document.createElement("b");
        name.textContent = label;
        amount.textContent = value;
        row.append(name, amount);
        calcBreakdown.append(row);
      });
    }
    return result;
  }

  payTabs.forEach((tab) => {
    tab.addEventListener("click", () => {
      payMode = tab.dataset.pay || "hour";
      payTabs.forEach((item) => {
        const active = item === tab;
        item.classList.toggle("active", active);
        item.setAttribute("aria-selected", String(active));
      });
      payPanels.forEach((panel) => {
        panel.hidden = panel.dataset.payPanel !== payMode;
      });
      renderCalc();
    });
  });

  $$("#calcHours, #calcRate, #calcNight, #calcOt, #calcShifts, #calcShiftCost, #calcQty, #calcPrice, #calcFine")
    .forEach((input) => input.addEventListener("input", renderCalc));
  renderCalc();

  $("#calcCsv")?.addEventListener("click", () => {
    const result = renderCalc();
    const modeName = payMode === "hour" ? "По часам" : payMode === "shift" ? "По сменам" : "Сделка";
    const rows = [
      ["СменаЛАН — демо-табель"],
      ["Дата", new Date().toLocaleDateString("ru-RU")],
      ["Режим оплаты", modeName],
      ["Показатель", "Значение"],
      ...result.rows,
      ["К выплате", money(result.total)]
    ];
    const csv = "\uFEFF" + rows
      .map((row) => row.map((cell) => `"${String(cell).replace(/"/g, '""')}"`).join(";"))
      .join("\r\n");
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = "smenalan-tabel-demo.csv";
    document.body.append(link);
    link.click();
    link.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1500);
    toast("Табель CSV сформирован: smenalan-tabel-demo.csv");
  });

  /* ---------- заявка ---------- */

  /* Настройки приёма заявок. Чтобы заявки уходили на почту автоматически, без почтового
     приложения посетителя: создайте ключ на web3forms.com (или форму на formspree.io),
     впишите endpoint и accessKey. Пока endpoint пуст, форма открывает готовое письмо. */
  const CONTACT = {
    email: "smol0901@gmail.com",
    endpoint: "",   // "/.netlify/functions/lead" (бот Netlify → Telegram) или "https://api.web3forms.com/submit"
    accessKey: ""   // ключ Web3Forms (для Formspree не нужен)
  };

  const contactForm = $("#contactForm");
  const formOk = $("#formOk");

  contactForm?.addEventListener("submit", (event) => {
    event.preventDefault();
    const data = new FormData(contactForm);
    const name = String(data.get("name") || "").trim();
    const contact = String(data.get("contact") || "").trim();
    const nameInput = contactForm.querySelector("[name='name']");
    const contactInput = contactForm.querySelector("[name='contact']");

    if (!name || !contact) {
      toast("Заполните имя и контакт — этого достаточно для заявки.");
      (!name ? nameInput : contactInput)?.focus();
      return;
    }

    if (String(data.get("website") || "").trim()) { contactForm.reset(); return; } /* ловушка для спам-ботов */
    if (!data.get("consent")) {
      toast("Отметьте согласие на обработку персональных данных — без него заявку отправить нельзя.");
      contactForm.querySelector("[name='consent']")?.focus();
      return;
    }

    const lead = {
      name,
      company: String(data.get("company") || "").trim(),
      contact,
      people: String(data.get("people") || "").trim(),
      task: String(data.get("task") || "").trim(),
      consent: true,
      consent_at: new Date().toISOString(),
      page: location.href
    };
    const subject = "Заявка с сайта СменаЛАН" + (lead.company ? " — " + lead.company : "");
    const text = [
      "Имя: " + lead.name,
      "Компания: " + (lead.company || "—"),
      "Контакт: " + lead.contact,
      "Сотрудников: " + (lead.people || "—"),
      "Задача: " + (lead.task || "—"),
      "Согласие на обработку ПД: да (" + lead.consent_at + ")"
    ].join("\n");

    const okTitle = $("#formOkTitle");
    const okText = $("#formOkText");
    const showOk = (title, msg) => {
      if (okTitle) okTitle.textContent = title;
      if (okText) okText.textContent = msg;
      if (formOk) {
        formOk.hidden = false;
        formOk.scrollIntoView({ block: "nearest", behavior: "smooth" });
      }
    };
    /* Запасной путь: письмо в почтовом приложении посетителя + текст в буфер обмена. */
    const viaMailto = () => {
      try { navigator.clipboard?.writeText(subject + "\n\n" + text).catch(() => {}); } catch (_) { /* ignore */ }
      showOk("Осталось отправить письмо",
        "Открылось письмо с заполненной заявкой — нажмите «Отправить». Если не открылось, текст заявки скопирован: вставьте его в Telegram или ВКонтакте.");
      window.location.href = "mailto:" + CONTACT.email + "?subject=" + encodeURIComponent(subject) + "&body=" + encodeURIComponent(text);
    };

    const submitBtn = contactForm.querySelector("[type='submit']");
    if (CONTACT.endpoint) {
      /* Прямая отправка на почту автору (Web3Forms / Formspree и аналоги). */
      if (submitBtn) submitBtn.disabled = true;
      fetch(CONTACT.endpoint, {
        method: "POST",
        headers: { "Content-Type": "application/json", "Accept": "application/json" },
        body: JSON.stringify({ access_key: CONTACT.accessKey, subject, from_name: "Сайт СменаЛАН", ...lead, message: text })
      })
        .then((res) => { if (!res.ok) throw new Error("http " + res.status); contactForm.reset(); showOk("Заявка отправлена", "Спасибо! Ответ придёт на указанный контакт."); })
        .catch(viaMailto)
        .finally(() => { if (submitBtn) submitBtn.disabled = false; });
    } else {
      contactForm.reset();
      viaMailto();
    }
  });

  contactForm?.addEventListener("input", () => {
    if (formOk) formOk.hidden = true;
  });

  $("#printBtn")?.addEventListener("click", () => window.print());

  /* ---------- мелкие подсказки ---------- */

  $$("a[href='demo/index.html']").forEach((link) => {
    link.addEventListener("click", () => {
      try { sessionStorage.setItem("smenalan.site.demoVisited", "1"); } catch (_) { /* ignore */ }
    });
  });
})();

/* Галерея: фильтр и увеличение */
(function(){
  var grid=document.getElementById('shotGrid'),lb=document.getElementById('lightbox');
  if(!grid||!lb)return;
  var tabs=document.querySelectorAll('[data-shot]');
  tabs.forEach(function(t){t.addEventListener('click',function(){
    tabs.forEach(function(x){x.classList.toggle('active',x===t)});
    grid.querySelectorAll('.gshot').forEach(function(f){f.hidden=t.dataset.shot!=='all'&&f.dataset.cat!==t.dataset.shot});
  })});
  var img=lb.querySelector('img'),cap=lb.querySelector('p');
  function close(){lb.hidden=true;img.removeAttribute('src')}
  document.addEventListener('click',function(e){var b=e.target.closest('.shot-btn');if(!b)return;img.src=b.dataset.full;img.alt=b.dataset.cap;cap.textContent=b.dataset.cap;lb.hidden=false});
  lb.addEventListener('click',function(e){if(e.target!==img)close()});
  document.addEventListener('keydown',function(e){if(e.key==='Escape'&&!lb.hidden)close()});
})();

/* Блок «Контроль»: кнопки проверки снимка пишут решение в журнал */
(function(){
  var foot=document.querySelector('.snapshot-foot'),log=document.querySelector('.audit-card');
  if(!foot||!log)return;
  var btns=foot.querySelectorAll('button'),note=foot.querySelector('span'),head=log.querySelector('.audit-head'),mine=null;
  var pad=function(n){return String(n).padStart(2,'0')};
  function decide(ok){
    var d=new Date(),t=pad(d.getHours())+':'+pad(d.getMinutes());
    btns[0].classList.toggle('btn-ok',ok);btns[0].classList.toggle('btn-ghost',!ok);
    btns[1].classList.toggle('btn-ok',false);btns[1].classList.toggle('btn-ghost',true);
    btns[1].setAttribute('aria-pressed',String(!ok));btns[0].setAttribute('aria-pressed',String(ok));
    if(note)note.textContent=ok?'решение записано: тот самый':'решение записано: сомнительно, ушло руководителю';
    if(mine)mine.remove();
    mine=document.createElement('div');mine.className='audit-row';
    mine.innerHTML='<span class="badge '+(ok?'ok':'bad')+'">Камера</span><div><b>Анна Петрова</b><small>'+(ok?'Снимок подтверждён: «тот самый»':'Снимок помечен как «сомнительно»')+'</small></div><span class="mono">'+t+'</span>';
    head.insertAdjacentElement('afterend',mine);
  }
  btns[0].addEventListener('click',function(){decide(true)});
  btns[1].addEventListener('click',function(){decide(false)});
})();
