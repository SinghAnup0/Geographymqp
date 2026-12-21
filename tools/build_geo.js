// Builds data/geo/*.json from open datasets (run once; the output files are already in the repo).
//  states: github.com/udit-001/india-maps-data (topojson)   countries/rivers: Natural Earth (public domain)
// usage: node tools/build_geo.js <folder-with-downloads>   (npm i topojson-client topojson-simplify)
const tc=require('topojson-client'),ts=require('topojson-simplify'),fs=require('fs'),D=process.argv[2]||'.',O=__dirname+'/../data/geo/';
const r=c=>Array.isArray(c[0])?c.map(r):[+c[0].toFixed(2),+c[1].toFixed(2)];
const feat=(name,g)=>({type:'Feature',properties:{name},geometry:{type:g.type,coordinates:r(g.coordinates)}});
const save=(f,a)=>{fs.writeFileSync(O+f,JSON.stringify({type:'FeatureCollection',features:a}));console.log(f,a.length,fs.statSync(O+f).size)};
let t=JSON.parse(fs.readFileSync(D+'/ind.topo.json'));t=ts.presimplify(t);t=ts.simplify(t,ts.quantile(t,0.35));
save('states.json',tc.feature(t,t.objects.states).features.map(f=>feat(f.properties.st_nm,f.geometry)));
const near=['Pakistan','Afghanistan','China','Nepal','Bhutan','Bangladesh','Myanmar','Sri Lanka','Maldives','Tajikistan','Uzbekistan','Kazakhstan','Kyrgyzstan','Turkmenistan','Iran','Thailand','Laos','Oman','Saudi Arabia','Indonesia','Malaysia','Cambodia','Vietnam','Mongolia','Yemen','United Arab Emirates'];
const c50=JSON.parse(fs.readFileSync(D+'/ne_50m_admin_0_countries.geojson'));
save('neighbours.json',c50.features.filter(f=>near.includes(f.properties.NAME)).map(f=>feat(f.properties.NAME,f.geometry)));
const w=JSON.parse(fs.readFileSync(D+'/w110.json'));
save('world.json',w.features.filter(f=>f.properties.NAME!=='Antarctica').map(f=>feat(f.properties.NAME,f.geometry)));
const want=/Ganges|Brahmaputra|Indus|Godavari|Krishna|Yamuna|Narmada|Mahanadi|Cauvery|Sutlej|Tapi|Chenab|Jhelum|Ravi|Beas|Son|Gandak|Luni|Tungabhadra|Bhima/i;
const rv=JSON.parse(fs.readFileSync(D+'/rv10.json'));
save('rivers.json',rv.features.filter(f=>{const b=f.geometry.coordinates.flat(Infinity),x=b.filter((v,i)=>i%2==0),y=b.filter((v,i)=>i%2==1);return want.test(f.properties.name||'')&&Math.min(...x)>60&&Math.max(...x)<100&&Math.min(...y)>5&&Math.max(...y)<40}).map(f=>feat(f.properties.name,f.geometry)));
