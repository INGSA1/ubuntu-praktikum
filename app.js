const $=s=>document.querySelector(s), modal=$('dialog'), start=$('#start'),end=$('#end'), place=$('#place'), statusBox=$('#status');
const money=n=>n.toLocaleString('ru-RU')+' ₽', date=d=>d.split('-').reverse().join('.'), iso=d=>d.toISOString().slice(0,10), day=86400000;
const today=iso(new Date(Date.now()+10800000));
start.min=today;
start.value=iso(new Date(+new Date(today)+day));
end.value=iso(new Date(+new Date(today)+4*day));
function limits(){
 end.min=iso(new Date(start.valueAsNumber+day));
 end.max=iso(new Date(start.valueAsNumber+30*day));
 if(end.value<end.min||end.value>end.max)end.value=end.min;
}
limits();
let cars=[],kind='Все авто',busy=[],favorites=JSON.parse(localStorage.cdtFav||'[]'),onlyFav=false,filtered=false,revision=0;
const icon=id=>'<svg><use href="#'+id+'"/></svg>';
const days=()=>Math.round((end.valueAsNumber-start.valueAsNumber)/day);
const period=()=>date(start.value)+' — '+date(end.value);
const fields=()=>({from:start.value,to:end.value,place:place.selectedIndex});
const specs=c=>c.kind+'　·　'+c.hp+' л. с.　·　'+c.seats+' мест'+(c.seats===5?'':'а');
async function api(action,params={}){
 const r=await fetch('api.php',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({action,...params})});
 const data=await r.json().catch(()=>({error:'Не удалось получить ответ сервера'}));
 if(!r.ok||data.error)throw Error(data.error||'Ошибка сервера');
 return data;
}
function panel(html){
 $('article').innerHTML=html;
 if(!modal.open)modal.showModal();
 modal.scrollTop=0;
}
$('.close').onclick=()=>modal.close();
modal.onclick=e=>{if(e.target===modal)modal.close()};
document.querySelectorAll('.rules').forEach(el=>el.onclick=()=>panel('<h3>Условия аренды</h3><p>Учебная аренда на срок от 1 до 30 суток. Расчёт по московскому времени, с 12:00 до 12:00. Получение и возврат в одном пункте.</p><p>Лимит пробега — 250 км в сутки. Страхование включено, топливо оплачивается отдельно. Отмена бесплатная.</p><small>Демонстрационные тарифы. Оплата и выдача машин не предусмотрены.</small>'));
function render(){
 const term=$('#query').value.toLowerCase().trim();
 const list=cars.filter(c=>c.name.toLowerCase().includes(term)&&(kind==='Все авто'||kind===c.kind)&&(!onlyFav||favorites.includes(c.id))&&!busy.includes(c.id));
 const order=$('#sort').selectedIndex;
 if(order)list.sort((a,b)=>order===3?b.hp-a.hp:(a.rate-b.rate)*(order===1?1:-1));
 $('#count').textContent=list.length;
 $('#likes').classList.toggle('on',onlyFav);
 $('.filters').innerHTML=['Все авто',...new Set(cars.map(c=>c.kind))].map(k=>'<button class="'+(k===kind?'active':'')+'">'+k+'</button>').join('');
 statusBox.textContent=[onlyFav?'Избранное':'',filtered?place.value+' · '+period():'',!list.length?'Нет подходящих авто':''].filter(Boolean).join(' · ');
 if(onlyFav||filtered||!list.length||term)statusBox.insertAdjacentHTML('beforeend','<button id="reset">Сбросить фильтры</button>');
 $('.grid').innerHTML=list.map(c=>`<div class="card" data-id="${c.id}"><img src="${c.img}" alt="${c.name}" loading="eager"><button class="fav ${favorites.includes(c.id)?'on':''}" aria-pressed="${favorites.includes(c.id)}" aria-label="В избранное">${icon('heart')}</button><div class="details"><h3>${c.name}</h3><p>${specs(c)}</p><div class="flex"><div><strong>${money(c.rate)}</strong> <small>/ сутки</small></div><button class="go" aria-label="Выбрать ${c.name}">${icon('arrow')}</button></div></div></div>`).join('');
}
function clearSearch(){revision++;filtered=false;busy=[];render()}
$('#search').onchange=()=>{if(start.value)limits();clearSearch()};
$('.filters').onclick=e=>{if(e.target.tagName==='BUTTON'){kind=e.target.textContent;render()}};
$('#sort').onchange=render;
$('#query').oninput=render;
statusBox.onclick=e=>{if(e.target.id==='reset'){$('#query').value='';onlyFav=false;kind='Все авто';clearSearch()}};
const scroll=()=>$('#fleet').scrollIntoView();
$('#likes').onclick=()=>{$('#query').value='';onlyFav=!onlyFav;kind='Все авто';clearSearch();scroll()};
async function search(e){
 e?.preventDefault();
 const rev=++revision;
 try{
 const results=await api('search',fields());
 if(rev!==revision)return;
 busy=results.map(Number);filtered=true;
 if(e){$('#query').value='';onlyFav=false;kind='Все авто'}
 render();if(e)scroll();
 }catch(err){panel('<h3>Поиск недоступен</h3><p>'+err.message+'</p>')}
}
$('#search').onsubmit=search;
$('.grid').onclick=e=>{
 const id=Number(e.target.closest('.card')?.dataset.id);
 if(!id)return;
 if(e.target.closest('.fav')){
 favorites=favorites.includes(id)?favorites.filter(n=>n!==id):[...favorites,id];
 localStorage.cdtFav=JSON.stringify(favorites);render();
 }else choose(cars[id-1]);
};
$('#featured').onclick=()=>choose(cars[0]);
function choose(c){
 if(!c||!$('#search').reportValidity())return;
 panel(`<img src="${c.img}" alt=""><h3>${c.name}</h3><p>${specs(c)}</p><p>${place.value} · 12:00<br>${period()}</p><div class="flex"><span>${money(c.rate)} × ${days()} сут.</span><strong>${money(c.rate*days())}</strong></div><button id="change" class="outline">Изменить даты и место</button><small>Учебная бронь без оплаты и выдачи автомобиля.</small><button class="primary" id="book">Подтвердить бронь</button><p role="alert"></p>`);
 $('#change').onclick=()=>{modal.close();$('#search').scrollIntoView({block:'center'});start.focus({preventScroll:true})};
 $('#book').onclick=async e=>{
 const btn=e.currentTarget;btn.disabled=true;
 try{
 const result=await api('book',{...fields(),car:c.id});
 panel('<h3>Бронь №'+result.id+' оформлена</h3><p>'+c.name+'<br>'+place.value+' · '+period()+'</p><button class="primary" id="see">Мои брони</button>');
 $('#see').onclick=mine;
 if(filtered)search();
 }catch(err){btn.disabled=false;const alert=$('article [role=alert]');if(alert)alert.textContent=err.message}
 };
}
async function mine(){
 try{
 const rows=await api('mine');
 panel('<h3>Мои брони</h3><small>Учебные брони в этом браузере</small>'+(rows.length?rows.map(r=>`<div class="booking"><strong>№${r.id} · ${cars[r.car-1].name}</strong><p>${place.options[r.place].text} · 12:00<br>${date(r.pickup)} — ${date(r.dropoff)}</p>${money(Number(r.total))}<button data-cancel="${r.id}">Отменить бронь</button></div>`).join(''):'<p>Пока нет бронирований.</p><button id="browse" class="primary">Выбрать автомобиль</button>'));
 if($('#browse'))$('#browse').onclick=()=>{modal.close();scroll()};
 document.querySelectorAll('[data-cancel]').forEach(btn=>btn.onclick=async()=>{
 if(!confirm('Отменить бронь №'+btn.dataset.cancel+'?'))return;
 try{await api('cancel',{id:Number(btn.dataset.cancel)});await mine();if(filtered)search()}catch(err){panel(err.message)}
 });
 }catch(err){panel('<p>'+err.message+'</p>')}
}
$('#mine').onclick=mine;
fetch('cars.json').then(r=>r.json()).then(data=>{cars=data;render()}).catch(()=>statusBox.textContent='Не удалось загрузить каталог. Обновите страницу.');
