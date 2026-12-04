'use strict';
const data = window.FIELDNOTES;
const $ = id => document.getElementById(id);
const element = (tag, text, cls) => {
  const node = document.createElement(tag);
  if (text) node.textContent = text;
  if (cls) node.className = cls;
  return node;
};
const setDownload = (link, record) => {
  link.href = record.file;
  link.download = record.filename;
};
function renderText(target, text) {
  const fragment = document.createDocumentFragment();
  for (const piece of text.split(/(〔T03[^〕]+〕)/g)) {
    if (!piece) continue;
    fragment.append(piece.startsWith('〔T03') ? element('strong', piece, 'source-line') : document.createTextNode(piece));
  }
  target.replaceChildren(fragment);
  target.scrollTop = 0;
}
const coords = v => ol.proj.fromLonLat([v.longitude, v.latitude]);
const points = data.villages.map(coords);
const extent = ol.extent.boundingExtent(points);
const base = new ol.source.OSM({transition: 150});
let seenTile = false;
base.on('tileloadend', () => { seenTile = true; $('offline').hidden = true; });
base.on('tileloaderror', () => { if (!seenTile) $('offline').hidden = false; });
const coastline = new ol.layer.Vector({
  source: new ol.source.Vector({features:new ol.format.GeoJSON().readFeatures(data.coast,{featureProjection:'EPSG:3857'})}),
  style: feature => new ol.style.Style({stroke:new ol.style.Stroke({
    color: Number(feature.get('year')) === 1978 ? '#6745aa' : '#237d76', width:2.5, lineDash:[7,4]})})
});
const map = new ol.Map({
  target: 'map',
  layers: [new ol.layer.Tile({source:base, opacity:.72}),coastline],
  controls: ol.control.defaults.defaults({attribution:false}),
  interactions: ol.interaction.defaults.defaults({mouseWheelZoom:false}),
  view: new ol.View({center:ol.extent.getCenter(extent),zoom:13,minZoom:11,maxZoom:18})
});
const fit = () => map.getView().fit(extent,{size:map.getSize(),padding:[32,35,32,35],maxZoom:15});
requestAnimationFrame(fit);
$('reset').addEventListener('click',fit);
$('coast').addEventListener('change', event => coastline.setVisible(event.target.checked));
const toggles = [];
function selectVillage(village) {
  toggles.forEach(({id,node}) => node.setAttribute('aria-pressed',String(id===village.id)));
  const panel = $('village-info');
  const title = element('h3', village.place_tc);
  const english = element('p',village.place_en,'place-en');
  const keywords = element('div',null,'terms');
  for(const word of (village.keywords || '資料不足').split('、')) keywords.append(element('span',word,'term'));
  const pairs = element('ul',null,'pairs');
  for(const line of village.collocates.split('｜')) pairs.append(element('li',line));
  const actions = element('div',null,'info-actions');
  if(village.vos_url) {
    const link = element('a','查看 VOSviewer 網絡','network');
    link.href=village.vos_url;
    link.target='_blank';
    link.rel='noopener';
    actions.append(link);
  }
  const jump=element('a','閱讀轉錄稿','outline');
  jump.href='#village-reader';
  actions.append(jump);
  panel.replaceChildren(title,english,element('p','Keywords 關鍵詞','label'),keywords,
    element('p','Collocates 搭配詞','label'),pairs,actions);
  const source = element('p',null,'notes');
  source.append(village.transcript_page+' ／ ');
  const provenance = element('a',village.coordinate_source);
  provenance.href=village.source_url;
  provenance.target='_blank';
  provenance.rel='noopener';
  source.append(provenance);
  if(village.notes) source.append('。'+village.notes);
  panel.append(source);
  $('reader-title').textContent=village.place_tc+'轉錄稿';
  setDownload($('village-download'),village);
  renderText($('village-text'),village.text);
}
data.villages.forEach((village,i) => {
  const control = element('button',village.place_tc);
  control.type='button';
  control.addEventListener('click',() => {
    selectVillage(village);
    if(!ol.extent.containsCoordinate(map.getView().calculateExtent(map.getSize()),points[i]))
      map.getView().animate({center:points[i],duration:180});
  });
  $('village-list').append(control);
  const pin = element('button',null,'map-pin');
  pin.type='button';
  pin.title=village.place_tc;
  pin.setAttribute('aria-label',village.place_tc);
  pin.append(element('span',village.place_tc[0]));
  pin.addEventListener('click',() => selectVillage(village));
  map.addOverlay(new ol.Overlay({element:pin,position:points[i],positioning:'center-center',stopEvent:true}));
  toggles.push({id:village.id,node:control},{id:village.id,node:pin});
});
selectVillage(data.villages[0]);
for(const doc of data.documents) {
  const card=element('details',null,'document');
  const summary=element('summary',doc.id);
  if(doc.bonus) summary.append(element('small','選做'));
  const download=element('a','下載 TXT','outline');
  setDownload(download,doc);
  const body=element('div',null,'paper-text');
  card.append(summary,download,body);
  card.addEventListener('toggle',() => {
    if(card.open && !body.childNodes.length) renderText(body,doc.text);
  });
  $('documents').append(card);
}
