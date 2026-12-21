// App settings. Edit this file to change map views, layer buttons, labels.
export default {
  title: 'India Exam Atlas',
  dataPath: 'data/',

  // How lat/lon become screen coordinates:  x=(lon-lon0)*xs   y=(lat0-lat)*ys.   view = initial [x, y, width, height]
  modes: {
    india: { lon0: 60,   xs: 9.4, lat0: 40, ys: 10, view: [62, 0, 330, 350], shapes: ['states'], gridStep: 5 },
    world: { lon0: -180, xs: 1,   lat0: 90, ys: 1,  view: [0, 5, 360, 160],  shapes: ['world'],  gridStep: 30 }
  },

  // Layer buttons. 'modes' = where the button appears. Chapters choose their starting layers in tools/chapters.config.json.
  layers: [
    { id: 'names',      label: 'Names',          modes: ['india', 'world'] },
    { id: 'neighbours', label: 'Neighbours',     modes: ['india'] },
    { id: 'points',     label: 'Extreme points', modes: ['india'] },
    { id: 'toc',        label: 'Tropic',         modes: ['india'] },
    { id: 'ist',        label: 'IST',            modes: ['india'] },
    { id: 'rivers',     label: 'Rivers',         modes: ['india'] },
    { id: 'grid',       label: 'Lat/Lon grid',   modes: ['india', 'world'] }
  ],
  defaultLayers: { india: ['names', 'neighbours'], world: ['names'] },

  // Short labels for states shown on the India map
  abbr: {
    'Andhra Pradesh':'AP','Arunachal Pradesh':'AR','Assam':'AS','Bihar':'BR','Chhattisgarh':'CG','Gujarat':'GJ','Haryana':'HR',
    'Himachal Pradesh':'HP','Jammu and Kashmir':'J&K','Jharkhand':'JH','Karnataka':'KA','Kerala':'KL','Ladakh':'LADAKH',
    'Madhya Pradesh':'MP','Maharashtra':'MH','Manipur':'MN','Meghalaya':'ML','Mizoram':'MZ','Nagaland':'NL','Odisha':'OD',
    'Punjab':'PB','Rajasthan':'RJ','Sikkim':'SK','Tamil Nadu':'TN','Telangana':'TG','Tripura':'TR','Uttar Pradesh':'UP',
    'Uttarakhand':'UK','West Bengal':'WB','Andaman and Nicobar Islands':'A&N','Lakshadweep':'LD'
  },
  // Show full state names instead of short labels once zoomed in past this width (smaller = more zoomed in)
  fullNameBelowWidth: 90,
  // Neighbouring countries that get a label on the India map
  countryLabels: ['Pakistan','China','Nepal','Bhutan','Bangladesh','Myanmar','Sri Lanka','Afghanistan','Maldives']
};
