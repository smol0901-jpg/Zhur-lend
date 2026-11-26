function Ude(){
  const{db:e,botSay:t,runScript:r,addScript:n,updateScript:a,deleteScript:i}=ct(),{toast:s}=It();
  const el=H.createElement;
  const INTRO={from:"bot",text:"Я бот «СменаЛАН». Выберите готовый сценарий выше — я покажу, как работает система, выполняя настоящие команды по вашей базе. Или пишите поручения сами: «напомни ivan 2025-01-20 сдать отчёт», «график anna 2025-01-20 Н», «проверь неделю». Полная справка — «помощь»."};
  const[o,c]=H.useState(()=>window.__smenalanBotChat&&window.__smenalanBotChat.length?window.__smenalanBotChat:[INTRO]);
  const[f,h]=H.useState("");
  const[p,m]=H.useState(null);
  const[run,setRun]=H.useState(null);
  const stopRef=H.useRef(false),tRef=H.useRef(t),rRef=H.useRef(r),eRef=H.useRef(e),boxRef=H.useRef(null),cardRef=H.useRef(null);
  tRef.current=t;rRef.current=r;eRef.current=e;
  const x=Lp(e);
  const add=H.useCallback(msg=>{c(k=>{const nx=[...k,msg].slice(-200);window.__smenalanBotChat=nx;return nx})},[]);
  H.useEffect(()=>{const b=boxRef.current;if(b)b.scrollTop=b.scrollHeight},[o]);
  H.useEffect(()=>()=>{stopRef.current=true},[]);
  const sleep=ms=>new Promise(res=>setTimeout(res,ms));
  const D=n=>Or(xt(),n);
  const WD=n=>{let d=Or(xt(),1),k=0;for(let g=0;g<30;g++){if(_i(d)<5){k++;if(k===n)return d}d=Or(d,1)}return Or(xt(),n)};
  const GO=(tab,label)=>({tab,label});

  const SCENARIOS=[
    {id:"morning",icon:"clock",title:"Утро на проходной",desc:"Кто на смене, кто опоздал, что ждёт решения",steps:[
      {say:"Сотрудники отметились на терминале и в телефонах. Бот собирает утреннюю сводку по базе — за пару секунд.",go:[GO("dashboard","Открыть дашборд")]},
      {cmd:"кто на смене"},
      {cmd:"опоздания"},
      {cmd:"заявки",go:[GO("requests","Открыть заявки")]},
      {say:"Итог: руководитель знает, кто на месте, кто опоздал и что ждёт решения — без тетради, чатов и звонков."}]},
    {id:"unplanned",icon:"warn",title:"Внеплановая смена",desc:"Вышел вне графика — отметка не теряется",steps:[
      {say:"Сергей Лебедев вышел вне графика. Система не потеряла отметку: она ждёт подтверждения руководителя, а в «Заявках» уже лежит запрос.",go:[GO("requests","Заявки"),GO("dashboard","Дашборд")]},
      {cmd:"кто на смене"},
      {cmd:()=>"график sergey "+xt()+" Я",go:[GO("schedule","Открыть график")]},
      {cmd:"личка sergey Смена подтверждена, спасибо, что вышли!",go:[GO("chat","Открыть сообщения")]},
      {say:"Смена внесена в график, сотруднику ушло уведомление и личное сообщение. Всё записано в журнал действий.",go:[GO("audit","Журнал")]}]},
    {id:"discipline",icon:"history",title:"Опоздания и штрафы",desc:"Статистика сотрудника, штраф, оценка месяца",steps:[
      {cmd:"опоздания"},
      {cmd:"статистика anna"},
      {cmd:"штраф dmitry 200 Опоздание на 11 минут",go:[GO("payroll","Открыть расчёты")]},
      {cmd:"оценка dmitry 85"},
      {say:"Штраф сразу попал в расчёт и уведомил сотрудника. Балл месяца виден в карточке сотрудника и в рейтинге смен.",go:[GO("employees","Сотрудники")]}]},
    {id:"swap",icon:"cal",title:"График: отпуск и замена",desc:"Правки графика командой бота",steps:[
      {say:"Заявки сотрудников и ручные правки графика — в одном месте. Бот меняет график одной командой и уведомляет всех участников.",go:[GO("schedule","График")]},
      {cmd:()=>"график elena "+WD(2)+" О"},
      {cmd:()=>"замени pavel igor "+WD(3)},
      {cmd:"заявки",go:[GO("schedule","Посмотреть график"),GO("requests","Заявки")]},
      {say:"Все участники получили уведомление, а изменения подсвечены в графике — кто и когда поменял, видно всегда."}]},
    {id:"reminders",icon:"bell",title:"Поручения цеху",desc:"Напоминание, запись на стене и личное сообщение",steps:[
      {cmd:()=>"напомни all "+D(1)+" Проверить журнал температуры камеры хранения",go:[GO("reminders","Напоминания")]},
      {cmd:"стена Сегодня приёмка птицы к 11:00 — готовим линию и упаковку",go:[GO("feed","Стена")]},
      {cmd:"личка pavel Проверьте, пожалуйста, утренний лист выработки по линии",go:[GO("chat","Сообщения")]},
      {say:"Одно поручение — три канала: напоминание сотрудникам, новость на стене и личное сообщение мастеру. Сотрудники видят их в телефоне и получают уведомление."}]},
    {id:"piece",icon:"box",title:"Выработка и сделка",desc:"Лучший по выработке, расчёт по расценкам",steps:[
      {say:"Обвальщики работают сдельно: выработка по позициям × расценка. Бот считает лучшего за 2 недели и сумму к выплате.",go:[GO("production","Выработка")]},
      {cmd:"лучший"},
      {cmd:"статистика demo"},
      {cmd:"статистика anna",go:[GO("payroll","Расчёты")]},
      {say:"Сделка, ночные, переработки и штрафы считаются из одной базы — пересчитывать вручную не нужно."}]},
    {id:"coverage",icon:"target",title:"Покрытие недели",desc:"Находим «дырку» в графике и закрываем её",steps:[
      {say:"Бот проверяет график на 7 дней вперёд. Если в какой-то день меньше двух человек, он подсвечивает риск.",go:[GO("schedule","График")]},
      {cmd:"неделя"},
      {say:"Через три дня в смене остаётся один мастер. Закрываем дыру: ставим двух обвальщиков на этот день."},
      {cmd:()=>"график dmitry "+D(3)+" Я"},
      {cmd:()=>"график anna "+D(3)+" Я"},
      {cmd:"неделя",go:[GO("schedule","Открыть график")]},
      {say:"Риск снят: на каждый день недели есть минимум два человека. Оба сотрудника уже получили уведомление в телефон."}]},
    {id:"analyst",icon:"brain",title:"ИИ-аналитик: ФОТ и прогноз",desc:"Посещаемость, ФОТ месяца, пульс команды",steps:[
      {say:"Аналитик считает посещаемость, ФОТ и прогноз месяца по вашей базе — локально, без облака.",go:[GO("ai","Открыть аналитика")]},
      {cmd:"анализ стены"},
      {cmd:"лучший"},
      {say:"На странице «ИИ-аналитик»: график посещаемости за 14 дней, ФОТ с прогнозом и карточки-выводы (опоздания, лучший по выработке, дни без смен). Локальную нейросеть Ollama можно подключить по желанию.",go:[GO("ai","К аналитику")]}]},
    {id:"brief",icon:"play",title:"Утренний бриф скриптом",desc:"Несколько проверок одной кнопкой",steps:[
      {say:"Скрипт — это набор команд бота. «Утренний бриф» выполняет четыре проверки подряд и пишет итог в журнал."},
      {cmd:"скрипты"},
      {script:"Утренний бриф",cmd:"▶ Запустить скрипт «Утренний бриф»"},
      {say:"Скрипты можно писать самому (до 100 штук) и запускать по кнопке справа — для планёрок, закрытия смены и еженедельных итогов."}]},
    {id:"tg",icon:"send",title:"Telegram и справка",desc:"Дайджест в мессенджер, список команд",steps:[
      {cmd:"помощь"},
      {cmd:"телеграм Итоги смены: 6 на смене, 2 опоздания, 3 заявки ждут решения"},
      {say:"В демо токен Telegram не задан, поэтому сообщение никуда не уходит — так и должно быть. В рабочей версии токен и chat_id вводятся в «Настройки → Telegram», и дайджест приходит в ваш чат.",go:[GO("settings","Настройки")]}]}
  ];

  const g=y=>{if(!y.trim()||run)return;add({from:"me",text:y});const b=t(y);setTimeout(()=>add({from:"bot",text:b}),150);h("")};
  const play=async sc=>{
    if(run)return;
    stopRef.current=false;
    if(cardRef.current)cardRef.current.scrollIntoView({behavior:"smooth",block:"start"});
    setRun({id:sc.id,step:0,total:sc.steps.length});
    add({from:"sys",text:"▶ Сценарий: "+sc.title});
    for(let k=0;k<sc.steps.length;k++){
      if(stopRef.current)break;
      const st=sc.steps[k];
      setRun({id:sc.id,step:k+1,total:sc.steps.length});
      if(st.say){add({from:"bot",text:st.say,go:st.go});await sleep(1500);continue}
      const cmd=typeof st.cmd==="function"?st.cmd():st.cmd;
      add({from:"me",text:cmd});await sleep(600);
      if(stopRef.current)break;
      let rep;
      if(st.script){const z=eRef.current.scripts.find(q=>q.name===st.script);rep=z?rRef.current(z.id).join("\n\n"):"Скрипт не найден"}
      else rep=tRef.current(cmd);
      add({from:"bot",text:rep,go:st.go});await sleep(1300);
    }
    add({from:"sys",text:stopRef.current?"■ Сценарий остановлен":"✔ Готово. Всё выполнено по-настоящему — изменения видны в разделах системы."});
    setRun(null);
  };
  const resetDemo=()=>{try{localStorage.removeItem("smenalan.db.v7");localStorage.removeItem("smenalan.session.v3");}catch(_){}window.__smenalanBotChat=null;window.location.reload()};
  const goTo=tab=>{if(typeof window.__smenalanGoto==="function")window.__smenalanGoto(tab)};

  const scenarioPanel=el("div",{className:"card p-4 anim-rise sc-panel"},
    el("div",{className:"sc-head"},
      el("span",{className:"w-8 h-8 rounded-lg bg-accent-soft text-accent-deep grid place-items-center"},u.jsx(se,{n:"play",size:16})),
      el("div",{className:"sc-head-text"},el("b",{className:"font-display text-[13px] block"},"Сценарии демо"),el("span",{className:"text-[11.5px] text-mute font-bold"},"Нажмите — бот выполнит команды и объяснит, что происходит")),
      run?el("button",{className:"btn btn-ghost btn-sm !text-bad",onClick:()=>{stopRef.current=true}},u.jsx(se,{n:"stop",size:13}),"Стоп"):el("button",{className:"btn btn-ghost btn-sm",title:"Вернуть исходные демо-данные",onClick:resetDemo},u.jsx(se,{n:"history",size:13}),"Сбросить демо")),
    el("div",{className:"sc-grid"},SCENARIOS.map((sc,ix)=>el("button",{key:sc.id,type:"button",disabled:!!run,className:"sc-card"+(run&&run.id===sc.id?" is-run":""),onClick:()=>play(sc),"data-scenario":sc.id},
      el("span",{className:"sc-ico"},u.jsx(se,{n:sc.icon,size:16})),
      el("span",{className:"sc-body"},el("b",{className:"sc-title"},(ix+1)+". "+sc.title),el("span",{className:"sc-desc"},sc.desc)),
      el("span",{className:"sc-steps"},run&&run.id===sc.id?run.step+"/"+run.total:sc.steps.length+" шаг."))))
  );

  const bubble=(y,b)=>{
    if(y.from==="sys")return el("div",{key:b,className:"sc-sys"},y.text);
    return el("div",{key:b,className:"flex "+(y.from==="me"?"justify-end":"")},
      el("div",{className:"max-w-[85%] rounded-xl px-3.5 py-2.5 text-[13px] leading-relaxed whitespace-pre-wrap "+(y.from==="me"?"bg-steel-900 text-paper rounded-tr-sm":"bg-paper border border-line rounded-tl-sm")},
        y.text,
        y.go&&y.go.length?el("div",{className:"sc-go"},y.go.map((q,w)=>el("button",{key:w,type:"button",className:"sc-go-btn",onClick:()=>goTo(q.tab)},q.label+" →"))):null));
  };

  return u.jsxs("div",{className:"grid lg:grid-cols-[1fr_360px] gap-4 items-start",children:[
    u.jsxs("div",{className:"grid gap-4",children:[
      u.jsx("div",{className:"card p-4 anim-rise",style:{background:P2.g3},children:u.jsxs("div",{className:"flex items-center gap-3",children:[u.jsx("span",{className:"w-10 h-10 rounded-xl bg-ok-soft text-ok grid place-items-center",children:u.jsx(se,{n:"brain",size:19})}),u.jsxs("div",{children:[u.jsx("b",{className:"text-sm block font-display",children:"ИИ наблюдает за стеной"}),u.jsx("p",{className:"text-[12px] font-bold text-mute",children:x.lines.join(" ")})]})]})}),
      scenarioPanel,
      u.jsxs("div",{ref:cardRef,className:"card flex flex-col min-h-[52vh] sc-chatcard",children:[
        u.jsxs("div",{className:"px-4 py-3 border-b border-line flex items-center gap-2",children:[u.jsx("span",{className:"w-8 h-8 rounded-lg bg-accent-soft text-accent-deep grid place-items-center",children:u.jsx(se,{n:"bot",size:16})}),u.jsx("b",{className:"font-display text-[13px]",children:"Бот-помощник"}),u.jsx("span",{className:"badge bg-ok-soft text-ok ml-auto",children:"30+ команд"})]}),
        el("div",{ref:boxRef,className:"flex-1 overflow-y-auto p-4 grid gap-3 content-start sc-chat"},o.map(bubble)),
        u.jsxs("div",{className:"p-3 border-t border-line",children:[
          u.jsx("div",{className:"flex gap-1.5 mb-2 flex-wrap",children:["кто на смене","проверь неделю","опоздания","анализ стены","лучший","помощь"].map(y=>u.jsx("button",{className:"chip !h-6 !text-[10.5px]",disabled:!!run,onClick:()=>g(y),children:y},y))}),
          u.jsxs("form",{className:"flex gap-2",onSubmit:y=>{y.preventDefault(),g(f)},children:[u.jsx("input",{className:"input flex-1",placeholder:run?"Идёт сценарий…":"Поручение боту…",value:f,disabled:!!run,onChange:y=>h(y.target.value)}),u.jsx("button",{className:"btn btn-pri",type:"submit",disabled:!!run,children:u.jsx(se,{n:"send",size:16})})]})]})]})]}),
    u.jsxs("div",{className:"card p-4",children:[
      u.jsxs("div",{className:"flex items-center gap-2 mb-3",children:[u.jsxs("b",{className:"font-display text-[13px]",children:["Скрипты бота (",e.scripts.length,"/100)"]}),u.jsxs("button",{className:"btn btn-soft btn-sm ml-auto",onClick:()=>{n("Скрипт "+(e.scripts.length+1)),s("Скрипт создан","ok")},children:[u.jsx(se,{n:"plus",size:13}),"Новый"]})]}),
      u.jsxs("div",{className:"grid gap-3",children:[e.scripts.map(y=>u.jsxs("div",{className:"border border-line rounded-xl p-3",children:[
        u.jsxs("div",{className:"flex items-center gap-2",children:[u.jsx("input",{className:"input !h-8 !text-[12.5px] font-bold flex-1",value:y.name,onChange:b=>a(y.id,{name:b.target.value})}),u.jsx(mi,{checked:y.enabled,onChange:b=>a(y.id,{enabled:b}),label:""})]}),
        p===y.id?u.jsx("textarea",{className:"input mt-2 font-mono !text-[11.5px]",rows:5,value:y.lines.join("\n"),onChange:b=>a(y.id,{lines:b.target.value.split("\n")}),placeholder:"каждая строка — команда:\nкто на смене\nнеделя"}):u.jsx("p",{className:"text-[11px] font-bold text-mute mt-2 font-mono truncate",children:y.lines.length?y.lines.join(" · "):"пусто — добавьте команды"}),
        u.jsxs("div",{className:"flex gap-1.5 mt-2",children:[
          u.jsxs("button",{className:"btn btn-pri btn-sm",onClick:()=>{const b=r(y.id);add({from:"sys",text:"▶ Скрипт «"+y.name+"»"});b.forEach(k=>add({from:"bot",text:k}));s("Выполнено команд: "+b.length,"ok")},children:[u.jsx(se,{n:"play",size:12}),"Запустить"]}),
          u.jsxs("button",{className:"btn btn-ghost btn-sm",onClick:()=>m(p===y.id?null:y.id),children:[u.jsx(se,{n:"edit",size:12}),p===y.id?"Готово":"Редактировать"]}),
          u.jsx("button",{className:"btn btn-ghost btn-sm !text-bad",onClick:()=>{i(y.id),s("Скрипт удалён")},children:u.jsx(se,{n:"trash",size:12})})]})]},y.id)),
        e.scripts.length===0&&u.jsx("p",{className:"text-[12px] font-bold text-mute text-center py-4",children:"Скриптов нет"})]}),
      u.jsx("p",{className:"text-[11px] font-bold text-mute mt-3 leading-relaxed",children:"Скрипт — последовательность команд бота (напомнить, записать на стену, изменить график, написать в личку, проверить неделю…). До 100 скриптов, редактирование и удаление в любой момент."})]})]});
}
