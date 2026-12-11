/* 旬彩 こよみ 予約デモ 共通の仕組み
   予約データはこのブラウザの localStorage にだけ保存されます(サーバーには送りません)。
   index.html(店舗トップ)・reserve.html(お客様の予約画面)・admin.html(店側の管理画面)で共有します。 */
(function(){
'use strict';
var KEY='koyomi-demo-v1';
var SHOP={name:'旬彩 こよみ',tel:'098-000-0000',address:'沖縄県那覇市松山0-0-0(架空)'};

/* 席: カウンター8席・テーブル3卓・個室2室 */
var RESOURCES=[];
for(var i=1;i<=8;i++)RESOURCES.push({id:'C'+i,type:'counter',label:'カウンター '+i});
RESOURCES.push({id:'T1',type:'table',label:'テーブル 1'},{id:'T2',type:'table',label:'テーブル 2'},{id:'T3',type:'table',label:'テーブル 3'});
RESOURCES.push({id:'R1',type:'room',label:'個室「松」(〜6名)'},{id:'R2',type:'room',label:'個室「竹」(〜4名)'});

var SEATS={
  counter:{name:'カウンター席',short:'カウンター',desc:'白木のカウンターで、料理を仕上げる手元をご覧いただけます。',range:'1〜3名様',min:1,max:3,fee:0,img:'counter'},
  table:{name:'テーブル席',short:'テーブル',desc:'落ち着いた半個室風のテーブル席。5名様以上はテーブルをつなげてご用意します。',range:'1〜8名様',min:1,max:8,fee:0,img:'table'},
  room:{name:'個室',short:'個室',desc:'庭の見える個室。接待や顔合わせ、記念日に。',range:'2〜6名様',min:2,max:6,fee:2200,img:'room'}
};

var PLANS=[
  {id:'koyomi',name:'季節のおまかせ「暦」',price:9900,count:'全8品',items:'先付・八寸・お椀・お造り・焼物・炊合せ・お食事・甘味',meal:'dinner',stay:150,deadline:1,min:1,img:'course-koyomi',tag:'いちばん人気'},
  {id:'irodori',name:'旬菜コース「彩」',price:6600,count:'全6品',items:'先付・お造り・焼物・揚物・お食事・甘味',meal:'dinner',stay:120,deadline:1,min:1,img:'course-irodori'},
  {id:'kinenbi',name:'記念日プラン',price:12100,count:'全8品+特典',items:'「暦」に乾杯酒・お名前入りの甘味・記念写真のプリントをお付けします',meal:'dinner',stay:150,deadline:2,min:2,img:'dessert',tag:'2日前まで'},
  {id:'seat',name:'お席のみ(アラカルト)',price:0,count:'',items:'当日のお品書きから、お好きな料理とお酒をお選びください',meal:'dinner',stay:120,deadline:0,min:1,img:'sake'},
  {id:'lunch',name:'昼の御膳',price:3300,count:'土日のみ',items:'焼魚・小鉢二品・ご飯・お椀・香の物',meal:'lunch',stay:90,deadline:0,min:1,img:'lunch'}
];

/* 写真: images/ に同じ名前のファイルを置けば差し替わる。ないときは仮の写真(Unsplash)を表示 */
var IMG={exterior:'1771877538970-a8273438df6b','chef-counter':'1522701025355-3b334358d451',noren:'1780110157539-bc0b9c12f17b',sake:'1781000640723-8143b066f2cc',chef:'1583394293211-45718f7eb6b0',tempura:'1570078362689-c57c33cca104',shime:'1547559101-69ffc8762cb2',counter:'1783192485621-b62485f37c19',table:'1635321594488-2d38af11ed03',room:'1759310706794-b8a350561d93','course-koyomi':'1754291815869-6474f5b3c365','course-irodori':'1740982931610-9309b6e88f30',dessert:'1783192485699-618ba677e671',lunch:'1653220329192-ce4d725d352a'};
function img(name,w,alt){return '<img src="images/'+name+'.jpg" data-u="'+IMG[name]+'" data-w="'+(w||800)+'" alt="'+(alt||'')+'" loading="lazy">'}

var SLOTS={lunch:['11:30','12:00','12:30','13:00'],dinner:['17:30','18:00','18:30','19:00','19:30','20:00','20:30']};
var PURPOSES=['お食事','記念日・誕生日','接待・会食','顔合わせ・お祝い','家族のお食事','その他'];
var SEEDP=['お食事','お食事','お食事','お食事','接待・会食','接待・会食','家族のお食事','家族のお食事','記念日・誕生日','顔合わせ・お祝い'];
function isCeleb(r){return r.plan==='kinenbi'||/記念|誕生/.test(r.purpose)}
var ALLERGENS=['えび','かに','小麦','そば','卵','乳','落花生','魚卵','貝類','生もの'];

/* ---- 日付 ---- */
function pad(n){return (n<10?'0':'')+n}
function ymd(d){return d.getFullYear()+'-'+pad(d.getMonth()+1)+'-'+pad(d.getDate())}
function parse(s){var a=s.split('-');return new Date(+a[0],a[1]-1,+a[2])}
function addDays(s,n){var d=parse(s);d.setDate(d.getDate()+n);return ymd(d)}
function today(){return ymd(new Date())}
function diffDays(a,b){return Math.round((parse(b)-parse(a))/864e5)}
function t2m(t){var a=t.split(':');return a[0]*60+ +a[1]}
function m2t(m){return Math.floor(m/60)+':'+pad(m%60)}
var WD=['日','月','火','水','木','金','土'];
function jdate(s,withYear){var d=parse(s);return (withYear?d.getFullYear()+'年':'')+(d.getMonth()+1)+'月'+d.getDate()+'日('+WD[d.getDay()]+')'}
function yen(n){return n.toLocaleString('ja-JP')+'円'}
function isWeekend(s){var w=parse(s).getDay();return w===0||w===6}
function mealOf(time){return t2m(time)<15*60?'lunch':'dinner'}
function slotsFor(s){return (isWeekend(s)?SLOTS.lunch:[]).concat(SLOTS.dinner)}
function plan(id){for(var i=0;i<PLANS.length;i++)if(PLANS[i].id===id)return PLANS[i];return PLANS[3]}
function resLabel(id){for(var i=0;i<RESOURCES.length;i++)if(RESOURCES[i].id===id)return RESOURCES[i].label;return id}

/* ---- 保存 ---- */
function load(){
  var st=null;
  try{st=JSON.parse(localStorage.getItem(KEY))}catch(e){}
  if(!st||!st.res||!st.seeded||diffDays(st.seeded,today())>2){st=seed(st)}
  return st;
}
function save(st){st.updated=Date.now();try{localStorage.setItem(KEY,JSON.stringify(st))}catch(e){}}
function reset(){try{localStorage.removeItem(KEY)}catch(e){}return load()}

/* ---- 空き判定 ---- */
function active(r){return r.status==='booked'||r.status==='visited'}
function isClosed(st,s){return parse(s).getDay()===1||!!(st.closed&&st.closed[s])}
function free(st,date,id,start,end,ex){
  for(var i=0;i<st.res.length;i++){var r=st.res[i];
    if(r.date!==date||r.id===ex||!active(r)||r.seats.indexOf(id)<0)continue;
    var s=t2m(r.time),e=s+r.stay;if(start<e&&s<end)return false}
  return true}
/* 指定の席種で座れる席を探す(なければ null) */
function findSeats(st,q){
  var start=t2m(q.time),end=start+(q.stay||plan(q.plan).stay),p=q.people,ex=q.exclude,date=q.date,i,j,ok;
  function f(id){return free(st,date,id,start,end,ex)}
  if(q.type==='counter'){
    if(p>3)return null;
    for(i=1;i+p-1<=8;i++){ok=true;for(j=i;j<i+p;j++)if(!f('C'+j)){ok=false;break}
      if(ok){var a=[];for(j=i;j<i+p;j++)a.push('C'+j);return a}}
    return null}
  if(q.type==='table'){
    if(p<=4){var t=['T1','T2','T3'];for(i=0;i<3;i++)if(f(t[i]))return [t[i]];return null}
    if(p<=8){if(f('T1')&&f('T2'))return ['T1','T2'];if(f('T2')&&f('T3'))return ['T2','T3']}
    return null}
  if(q.type==='room'){
    if(p<2||p>6)return null;
    if(p<=4&&f('R2'))return ['R2'];
    if(f('R1'))return ['R1'];return null}
  return null}
/* その時間にどの席種が空いているか */
function typesFree(st,date,time,people,planId){
  var out={},k;for(k in SEATS){out[k]=!!findSeats(st,{date:date,time:time,people:people,type:k,plan:planId})}
  return out}
function slotOpen(st,date,time,people,planId){
  if(isClosed(st,date))return false;
  var d=diffDays(today(),date);if(d<0)return false;
  if(d===0){var now=new Date();if(t2m(time)<now.getHours()*60+now.getMinutes()+60)return false}
  var f=typesFree(st,date,time,people,planId);return f.counter||f.table||f.room}
/* 残り具合: 'many' | 'few' | 'none' */
function slotLevel(st,date,time,people){
  if(!slotOpen(st,date,time,people))return 'none';
  var n=0,k;var f=typesFree(st,date,time,people);for(k in f)if(f[k])n++;
  return n>=2?'many':'few'}
/* カレンダー用: 'closed' | 'past' | 'far' | 'stop' | 'ok' | 'few' | 'full' */
function dayStatus(st,date,people){
  var d=diffDays(today(),date);
  if(d<0)return 'past';
  if(d>60)return 'far';
  if(isClosed(st,date))return 'closed';
  if(st.stop&&st.stop[date])return 'stop';
  var s=slotsFor(date),n=0,dn=0,i;
  for(i=0;i<s.length;i++)if(slotOpen(st,date,s[i],people)){n++;if(mealOf(s[i])==='dinner')dn++}
  if(n===0)return 'full';
  /* 夜の枠が半分以上埋まっていたら「残りわずか」 */
  return dn/SLOTS.dinner.length>=.5?'ok':'few'}
/* プランがその日時・人数で選べるか(選べないときは理由を返す) */
function planReason(p,date,time,people){
  if(time&&mealOf(time)!==p.meal)return p.meal==='lunch'?'昼(土日)のみのプランです':'夜のみのプランです';
  if(people<p.min)return p.min+'名様からのプランです';
  if(diffDays(today(),date)<p.deadline)return p.deadline===1?'前日までのご予約が必要です':p.deadline+'日前までのご予約が必要です';
  return ''}

/* ---- 予約の作成・更新 ---- */
function newId(st){var id;do{id='KY-'+(1000+Math.floor(Math.random()*9000))}while(st.res.some(function(r){return r.id===id}));return id}
function create(st,r){
  var p=plan(r.plan);r.stay=p.stay;
  var seats=findSeats(st,r);if(!seats)return null;
  r.id=newId(st);r.seats=seats;r.status='booked';r.created=Date.now();r.memo=r.memo||'';
  st.res.push(r);save(st);return r}
function get(st,id){for(var i=0;i<st.res.length;i++)if(st.res[i].id===id)return st.res[i];return null}
function visits(st,tel){var n=0;st.res.forEach(function(r){if(r.tel===tel&&r.status==='visited')n++});return n}
function total(r){var p=plan(r.plan);return p.price*r.people+(r.type==='room'?SEATS.room.fee:0)}

/* ---- デモ用の予約を自動で入れる(日付は今日から見て前後) ---- */
var NAMES=[['比嘉','ひが'],['金城','きんじょう'],['宮城','みやぎ'],['大城','おおしろ'],['新垣','あらかき'],['玉城','たまき'],['島袋','しまぶくろ'],['上原','うえはら'],['佐藤','さとう'],['鈴木','すずき'],['高橋','たかはし'],['田中','たなか'],['伊藤','いとう'],['山本','やまもと'],['中村','なかむら'],['小林','こばやし'],['加藤','かとう'],['吉田','よしだ'],['山田','やまだ'],['仲宗根','なかそね'],['知念','ちねん'],['外間','ほかま']];
var GIVEN=[['美咲','みさき'],['健太','けんた'],['陽子','ようこ'],['大輔','だいすけ'],['真由美','まゆみ'],['翔','しょう'],['恵','めぐみ'],['誠','まこと'],['さくら','さくら'],['隆','たかし'],['由紀','ゆき'],['悠斗','ゆうと']];
var NOTES=['','','','','結婚記念日です。甘味にメッセージをお願いします','父の古希のお祝いです','窓側の席だと嬉しいです','少し遅れるかもしれません','車椅子で伺います','取引先との会食です','日本酒のペアリングを希望','子ども用の取り皿をお願いします'];
var CALM=[NOTES[6],NOTES[7],NOTES[8],NOTES[10]];
function rng(seed){var s=0;for(var i=0;i<seed.length;i++)s=(s*31+seed.charCodeAt(i))>>>0;return function(){s=(s*1664525+1013904223)>>>0;return s/4294967296}}
function seed(prev){
  var st={v:1,seeded:today(),res:[],closed:{},stop:{},seen:Date.now()};
  if(prev&&prev.res){prev.res.forEach(function(r){if(r.mine&&diffDays(today(),r.date)>=-3)st.res.push(r)})}
  var R=rng('koyomi'+today()),t0=today();
  for(var d=-4;d<=24;d++){
    var date=addDays(t0,d);if(parse(date).getDay()===1)continue;
    var wk=isWeekend(date)||parse(date).getDay()===5;
    var near=d<=3?1:(d<=10?.7:.4);
    var n=Math.round((wk?24:13)*near*(0.75+R()*0.5));
    for(var k=0;k<n*2&&n>0;k++){
      var slots=slotsFor(date),time=slots[Math.floor(R()*slots.length)],meal=mealOf(time);
      var people=[1,2,2,2,2,3,4,4,5,6][Math.floor(R()*10)];
      var pid=meal==='lunch'?'lunch':['koyomi','koyomi','irodori','irodori','seat','kinenbi'][Math.floor(R()*6)];
      if(pid==='kinenbi'&&people<2)people=2;
      var type=people<=2&&R()<.6?'counter':(people>=3&&R()<.45?'room':'table');
      if(type==='counter'&&people>3)type='table';
      var nm=NAMES[Math.floor(R()*NAMES.length)],gv=GIVEN[Math.floor(R()*GIVEN.length)];
      var r={date:date,time:time,people:people,plan:pid,type:type,stay:plan(pid).stay,
        name:nm[0]+' '+gv[0],kana:nm[1]+' '+gv[1],tel:'090-0000-'+(1000+Math.floor(R()*9000)),email:'',
        purpose:pid==='kinenbi'?'記念日・誕生日':SEEDP[Math.floor(R()*SEEDP.length)],
        allergy:R()<.18?[ALLERGENS[Math.floor(R()*ALLERGENS.length)]]:[],allergyNote:'',
        note:'',source:R()<.62?'web':'tel',memo:''};
      var nr=R();r.note=isCeleb(r)?(nr<.5?NOTES[4]:NOTES[5]):(r.purpose==='接待・会食'?(nr<.5?NOTES[9]:''):(r.purpose==='家族のお食事'?(nr<.5?NOTES[11]:''):(nr<.45?CALM[Math.floor(nr*CALM.length/.45)]:'')));
      if(meal==='lunch'&&r.note===NOTES[10])r.note='';
      var seats=findSeats(st,r);if(!seats)continue;
      r.id=newId(st);r.seats=seats;r.created=Date.now()-Math.floor(R()*20)*864e5;
      r.status=d<0?(R()<.06?'noshow':(R()<.08?'cancel':'visited')):(R()<.05?'cancel':'booked');
      st.res.push(r);if(--n<=0)break}
  }
  /* 常連のお客様(来店回数の表示用) */
  st.res.forEach(function(r,i){if(i%9===0)r.tel='090-0000-2525'});
  save(st);return st}

/* ---- カレンダー登録用ファイル ---- */
function ics(r){
  var d=r.date.replace(/-/g,''),s=t2m(r.time),e=s+r.stay;
  function hm(m){return pad(Math.floor(m/60))+pad(m%60)+'00'}
  return ['BEGIN:VCALENDAR','VERSION:2.0','PRODID:-//koyomi-demo//JA','BEGIN:VEVENT','UID:'+r.id+'@koyomi-demo',
    'DTSTART:'+d+'T'+hm(s),'DTEND:'+d+'T'+hm(e),'SUMMARY:'+SHOP.name+' ご予約('+r.people+'名)',
    'DESCRIPTION:予約番号 '+r.id+' / '+plan(r.plan).name,'LOCATION:'+SHOP.address,'END:VEVENT','END:VCALENDAR'].join('\r\n')}

window.Koyomi={isCeleb:isCeleb,SHOP:SHOP,IMG:IMG,img:img,RESOURCES:RESOURCES,SEATS:SEATS,PLANS:PLANS,SLOTS:SLOTS,PURPOSES:PURPOSES,ALLERGENS:ALLERGENS,
  load:load,save:save,reset:reset,findSeats:findSeats,typesFree:typesFree,slotOpen:slotOpen,slotLevel:slotLevel,dayStatus:dayStatus,
  planReason:planReason,create:create,get:get,visits:visits,total:total,plan:plan,resLabel:resLabel,isClosed:isClosed,
  ymd:ymd,parse:parse,addDays:addDays,today:today,diffDays:diffDays,t2m:t2m,m2t:m2t,jdate:jdate,yen:yen,slotsFor:slotsFor,mealOf:mealOf,isWeekend:isWeekend,WD:WD,ics:ics,pad:pad};
})();
