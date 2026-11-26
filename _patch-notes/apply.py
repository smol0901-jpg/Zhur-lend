import re, os, shutil, sys
SRC='/home/claude/patch/orig-bundle.js'
DEMO='/home/claude/site/demo'
s=open(SRC,encoding='utf-8').read()

def sub1(old,new,label):
    global s
    n=s.count(old)
    if n!=1:
        print('PATCH FAIL',label,'matches=',n); sys.exit(1)
    s=s.replace(old,new); print('ok',label)

# 1. стартовая база -> с демо-данными
sub1('function D2(){const e=new Date,t=c=>c.toISOString(),r=xt(),n={id:"u-root"',
     'function D2(){return typeof window!=="undefined"&&window.__smenalanDemoSeed?window.__smenalanDemoSeed(D2_base()):D2_base()}function D2_base(){const e=new Date,t=c=>c.toISOString(),r=xt(),n={id:"u-root"','seed')

# 2. старая пустая база в localStorage -> пересоздать
sub1('if(t&&(t.v===7||t.v===6||t.v===5)&&Array.isArray(t.users)&&t.users.some(r=>r.id==="u-root"))return qP(t)',
     'if(t&&(t.v===7||t.v===6||t.v===5)&&Array.isArray(t.users)&&t.users.some(r=>r.id==="u-root")&&(!window.__smenalanDemoSeedVersion||t.demoSeed===window.__smenalanDemoSeedVersion))return qP(t)','reseed-check')

# 3. навигация по разделам из бота
sub1('A=L=>{o(L),x(!1),p(!1)},N=(()=>{switch(s){',
     'A=L=>{o(L),x(!1),p(!1)},__gt=(window.__smenalanGoto=A),N=(()=>{switch(s){','goto')

# 3a. автозакрытие: смена ТЕКУЩЕГО дня не должна закрываться посреди дня; ночная смена живёт до 10:00
sub1('N=A.filter(M=>M.date<_||M.date===_&&E>=240)',
     'N=A.filter(M=>{if(M.date>=_)return!1;const V=t.schedule.find(q=>q.userId===M.userId&&q.date===M.date);return!(V&&V.type==="night"&&M.date===Or(_,-1)&&E<Xt.night.end+120)})','autoclose')

# 3b. бот: «заявки» считает только заявки, а внеплановые — отдельно (как на дашборде)
sub1('if(f==="заявки"){const x=e.requests.filter(g=>g.status==="pending").length;return x?`Ожидают решения: ${x} заявок. Раздел «Заявки».`:"Ожидающих заявок нет."}',
     'if(f==="заявки"){const x=e.requests.filter(g=>g.status==="pending"&&g.kind!=="resolution").length,y=e.requests.filter(g=>g.status==="pending"&&g.kind==="resolution").length,pl=(n,a,b,c)=>{const m=n%100,k=n%10;return m>10&&m<20?c:k===1?a:k>1&&k<5?b:c};return x||y?`Ожидают решения: ${x} ${pl(x,"заявка","заявки","заявок")}`+(y?`; ждут подтверждения: ${y} ${pl(y,"внеплановая смена","внеплановые смены","внеплановых смен")}`:"")+". Раздел «Заявки».":"Ожидающих заявок нет."}','bot-requests')

# 3c. киоск: учётки руководства/бухгалтерии без цеха не показываем как «сотрудников»
sub1('N=t.users.filter(Y=>Y.active&&!Y.archived),P=t.settings.kioskFree',
     'N=t.users.filter(Y=>Y.active&&!Y.archived&&(Y.role==="employee"||Y.workshopId)),P=t.settings.kioskFree','kiosk-users')

# 3d. карточка внеплановой смены: у открытой отметки нет времени ухода
sub1('" · приход ",$t(g.tin)," · авто ",$t(g.tout)]','" · приход ",$t(g.tin),g.tout==null?" · смена идёт":" · авто "+$t(g.tout)]','unsched-card')

# 4. новый бот со сценариями
i=s.index('function Ude(){'); j=s.index('function Wde(){')
new=open('/home/claude/patch/ude_new.js',encoding='utf-8').read().strip()
s=s[:i]+new+s[j:]
print('ok bot, bundle size',len(s))

out=os.path.join(DEMO,'assets','index-demo8.js')
open(out,'w',encoding='utf-8').write(s)
old=os.path.join(DEMO,'assets','index-CXyHO5IZ.js')
if os.path.exists(old): os.remove(old)

# index.html
h=open('/home/claude/orig/site/demo/index.html',encoding='utf-8').read()
h=h.replace('<script type="module" crossorigin src="./assets/index-CXyHO5IZ.js"></script>',
            '<script src="./demo-seed.js"></script>\n    <script type="module" crossorigin src="./assets/index-demo8.js"></script>')
h=h.replace('<link rel="stylesheet" crossorigin href="./assets/index-ZbKcrjnv.css">',
            '<link rel="stylesheet" crossorigin href="./assets/index-ZbKcrjnv.css">\n    <link rel="stylesheet" href="./demo-extra.css" />')
open(os.path.join(DEMO,'index.html'),'w',encoding='utf-8').write(h)

# sw
sw=open('/home/claude/orig/site/demo/sw.js',encoding='utf-8').read()
sw=sw.replace('smenalan-v7','smenalan-v8').replace('"./icon.svg"]','"./icon.svg", "./demo-seed.js", "./demo-extra.css"]')
open(os.path.join(DEMO,'sw.js'),'w',encoding='utf-8').write(sw)
print('done')
