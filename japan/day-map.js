// The route and its numbers use the same segments as the phone guide.
const trip = window.pocketTrip;
const dayLayer = L.layerGroup().addTo(map);
const daySelect = $('map-day');
const tripDate = new Intl.DateTimeFormat('en-US', {timeZone:'Asia/Tokyo',year:'numeric',month:'numeric',day:'numeric'}).format(new Date()).split('/');
let selectedDay = tripDate[0]==='12' && tripDate[2]==='2026' && trip.days[tripDate[1]] ? tripDate[1] : '15';
daySelect.innerHTML = Object.entries(trip.days).map(([n,d])=>'<option value="'+n+'">'+esc(d.weekday+' Dec '+n+' · '+d.headline)+'</option>').join('');
const pointsByRow = new Map();
function foodAtStop(stop, hits) {
  return hits.map(hit=>{
    const p=trip.pins[hit.id];
    const pick=hit.id===stop.mealPick;
    const from=trip.anchors[pick && stop.walkFrom!=null ? stop.walkFrom : hit.anchor];
    const walking=new URL(p.go);
    if(from && String(from.pin)!==String(p.id)){
      walking.searchParams.set('origin',from.lat+','+from.lon);
      walking.searchParams.set('travelmode','walking');
    }
    const label=pick ? stop.mealLabel+' pick' : hit.planned ? 'Planned café stop' : p.type || 'Food & snacks';
    return '<div class="map-food" data-food-id="'+p.id+'"><span class="food-type">'+esc(label)+'</span><strong>'+esc(p.name)+'</strong><p>'+esc(pick?stop.action:p.try||p.why)+'</p>'+
      (p.fit?'<p>'+esc(p.fit)+'</p>':'')+(p.caution?'<p>'+esc(p.caution)+'</p>':'')+
      external(walking.href,'Directions')+'</div>';
  }).join('');
}
function areaAtStop(entry) {
  const {s, foods, shops, snacks} = entry;
  const foodRows = foodAtStop(s,foods.filter(hit=>hit.id!==s.mealPick && !hit.planned))+
    snacks.map(snack=>'<div class="map-food"><strong>'+esc(snack.name)+'</strong><p>'+esc(snack.text)+'</p>'+
      (snack.url ? external(snack.url,'Details') : '')+'</div>').join('');
  const shopRows = shops.map(hit=>{
    const shop=trip.pins[hit.id];
    const description=s.shopNote?.id===hit.id ? s.shopNote.text : shop.why;
    return '<div class="map-food" data-shop-id="'+shop.id+'"><strong>'+esc(shop.name)+'</strong><p>'+
      esc(description)+'</p>'+external(shop.go,'Directions')+'</div>';
  }).join('');
  if(!foodRows && !shopRows) return '';
  return '<section aria-label="In this area"><h3>In this area</h3>'+
    (foodRows ? '<h4>Food &amp; snacks</h4>'+foodRows : '')+
    (shopRows ? '<h4>Shops</h4>'+shopRows : '')+'</section>';
}
function onwardRoute(s, day) {
  const j=s.onward;
  return j ? '<section class="map-food"><span class="food-type">When you leave · '+esc(j.mode)+'</span><strong>'+esc(j.title)+'</strong><p>'+esc(j.text)+'</p>'+(j.rain?'<p><strong>If it rains</strong><br>'+esc(j.rain)+'</p>':'')+(j.url?external(j.url,'Open this route in Maps'):'')+
    (j.skip ? '<p><strong>'+esc(j.skip.label)+'</strong></p><p>'+esc(j.skip.text)+'</p>'+
      external(j.skip.url,'Walking directions')+' · <a href="./#day/'+day+'/'+j.skip.step+'">Open Stop '+j.skip.step+'</a>' : '')+
    '</section>' : '';
}
function placeNoteAtStop(stop, anchor) {
  const note = stop.placeNote;
  if (!note || (note.at ?? stop.anchor) !== anchor.key) return '';
  const place = trip.pins[note.id];
  return '<section class="map-food"><span class="food-type">'+esc(note.label)+'</span><strong>'+
    esc(place.name)+'</strong><p>'+esc(note.text)+'</p>'+external(place.go,'Directions')+'</section>';
}
function stopPopup(point, day) {
  return '<div class="stop-popup"><strong>'+esc(point.a.name)+'</strong>'+external(point.a.go,'Directions to this stop')+point.entries.map(entry=>
    '<section><p><b>'+entry.label+' · '+esc(entry.s.title)+'</b><br>'+esc(entry.s.time)+' · <a href="./#day/'+day+'/'+(entry.i+1)+'">Open in pocket guide</a></p>'+
    (entry.s.bookedMeal ? '<p><b>Booked '+esc(entry.s.bookedMeal.toLowerCase())+'</b> · '+esc(entry.s.action)+'</p>' :
      entry.s.booking ? '<p><b>Booked</b></p>' : '')+
    (entry.s.showMapAction && point.a.key===entry.s.anchor ? '<p>'+esc(entry.s.action)+'</p>' : '')+
    placeNoteAtStop(entry.s,point.a)+foodAtStop(entry.s,entry.foods.filter(hit=>hit.id===entry.s.mealPick || hit.planned))+areaAtStop(entry)+onwardRoute(entry.s,day)+'</section>').join('')+'</div>';
}
function showDay(n) {
  selectedDay = n;
  daySelect.value = n;
  document.querySelector('.guideLink').href='./#day/'+n+'/1';
  const day = trip.days[n];
  const points = new Map();
  const path = [];
  pointsByRow.clear();
  const cards = day.segments.map((s,i)=>{
    const keys = [...new Set([s.anchor ?? s.anchors[0], ...s.visits])];
    const links = keys.map((key,j)=>{
      const a = trip.anchors[key];
      const label = String(i+1)+(j?String.fromCharCode(96+j):'');
      const coord = a.lat+','+a.lon;
      if(!points.has(coord)) points.set(coord,{a, entries:[]});
      const pt = points.get(coord);
      // Sub-stops on the same walk share the segment's assignments. Put each
      // option at its own mapped anchor, or at the main number for the walk.
      const onMarker=hit=>keys.includes(hit.anchor)?hit.anchor===key:j===0;
      const foods=s.foodOptions.filter(onMarker);
      const shops=(s.nearbyShops || []).filter(onMarker);
      const snacks=j===0 ? s.snackNotes || [] : [];
      pt.entries.push({label,s,i,foods,shops,snacks});
      pointsByRow.set(label,pt);
      if (!s.mapBreak) path.push([a.lat,a.lon]);
      return '<button class="row" data-locate="'+label+'"><b class="seqnum">'+label+'</b><span><strong>'+esc(j?a.name:s.title)+'</strong><span class="meta">'+esc(j?'':s.time+' · ')+esc(a.name)+'</span></span></button>';
    });
    return '<article>'+links.join('')+'</article>';
  });
  $('results').innerHTML = cards.join('');
  $('count').textContent = day.segments.length+' stops in order · '+day.city+' · Dotted line shows sequence';
  // Offset the labels of neighboring storefronts, keeping route coordinates exact.
  const labelAnchors = String(n)==='22' ? {266:[30,15],26:[0,15],50:[30,30],268:[0,30],263:[0,25],271:[30,5],62:[27,30],74:[3,0]} : {};
  for(const pt of points.values()){
    const {a,entries}=pt;
    const label=entries.map(e=>e.label).join('/');
    const marker=L.marker([a.lat,a.lon],{title:label+' · '+a.name,icon:L.divIcon({className:'daymarker',html:label,iconAnchor:labelAnchors[a.key] || null,iconSize:[Math.max(30,10+label.length*8),30]})}).addTo(dayLayer);
    pt.marker=marker;
    marker.bindPopup(()=>stopPopup(pt,n),{maxWidth:320,minWidth:205,autoPanPadding:[15,15]});
  }
  if(path.length>1)L.polyline(path,{color:'#385f5c',weight:2,dashArray:'4 6',interactive:false}).addTo(dayLayer);
  map.fitBounds(L.latLngBounds(path),{padding:[30,30],maxZoom:16,animate:false});
}
function mapView(){
  dayLayer.clearLayers();
  const h=location.hash;
  const match=h.match(/^#day=(\d+)$/);
  const pin=h.match(/^#pin=(\d+)$/);
  view=(h==='#places'||pin)?'places':h==='#saves'?'saves':'days';
  document.querySelectorAll('.tab').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.view===view)));
  $('day-picker').hidden=view!=='days';
  $('kind').hidden=view!=='places';$('city').hidden=view!=='places';$('folder').hidden=view!=='saves';
  $('search').hidden=view==='days';$('todo').style.display=view==='places'?'':'none';
  $('key').hidden=view==='days';
  $('results').scrollTop=0;
  if(view==='days'){redrawPins([],false);showDay(match&&trip.days[match[1]]?match[1]:selectedDay);}
  else if(view==='saves')saveList(true);
  else{
    if(pin){$('city').value='All Japan';$('kind').value='All categories';$('search').value='';$('unseen').checked=false;}
    placeList(true);
    if(pin&&byId.has(+pin[1]))openPin(+pin[1]);
    else if(pin)$('count').textContent='This pin is outside your current collection.';
  }
}
daySelect.onchange=()=>{location.hash='day='+daySelect.value;};
document.querySelectorAll('.tab').forEach(b=>b.onclick=()=>{location.hash=b.dataset.view==='days'?'day='+selectedDay:b.dataset.view;});
document.addEventListener('click',e=>{
  const b=e.target.closest('button');if(!b)return;
  if(b.dataset.locate){const pt=pointsByRow.get(b.dataset.locate);map.setView(pt.marker.getLatLng(),String(selectedDay)==='22' && [26,266,267,268,50,263,271,62,74].includes(pt.a.key) ? 18 : 16);pt.marker.openPopup();}
  if(b.dataset.spot!==undefined)openPin(+b.dataset.spot);
  if(b.dataset.visit!==undefined){const id=+b.dataset.visit;visits.has(id)?visits.delete(id):visits.add(id);try{localStorage.setItem('omarJapanVisited20261205',JSON.stringify([...visits]));}catch{}mapView();openPin(id);}
});
for(const id of ['city','kind','folder','unseen'])$(id).onchange=mapView;
$('search').oninput=mapView;
$('enlarge').onclick=()=>{const large=document.querySelector('.mapbox').classList.toggle('large');$('enlarge').textContent=large?'Reduce map':'Expand map';map.invalidateSize();};
new ResizeObserver(()=>{document.documentElement.style.setProperty('--head',document.querySelector('header').offsetHeight+'px');map.invalidateSize();}).observe(document.querySelector('header'));
window.addEventListener('hashchange',mapView);
mapView();
