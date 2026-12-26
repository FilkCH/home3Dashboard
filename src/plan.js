/* ---------- Grundriss (Meter). x nach rechts, z nach unten wie im Plan ---------- */
const H = 1.25; // Wandhöhe im Modell (aufgeschnitten)
// Wände: x0,z0,x1,z1
const WALLS = [
  [2.97,-8.80,4.05,-8.425],[5.05,-8.80,6.08,-8.425],[7.08,-8.80,9.055,-8.425],[10.855,-8.80,11.23,-8.425],
  [2.97,-8.425,3.23,-3.505],[2.97,-2.525,3.23,-2.28],[2.36,-2.28,3.23,-2.04],[2.36,-2.04,2.6,-0.24],
  [-0.26,-0.24,2.6,0],[-0.26,0,0,5.80],
  [5.05,-8.425,5.35,-5.175],[4.14,-5.175,6.17,-5.025],
  [7.08,-8.425,7.23,-4.965],[7.08,-4.085,7.23,-3.42],[7.08,-2.54,7.23,-0.15],
  [7.23,-3.63,10.855,-3.48],
  [3.23,-2.46,5.10,-2.31],[4.95,-2.31,5.10,-1.96],[4.95,-1.08,5.10,-0.15],
  [2.6,-0.15,5.10,0],[6.45,-0.15,10.855,0],
  [10.855,-8.425,11.23,-5.185],[10.855,-4.185,11.23,-2.78],[10.855,-0.98,11.23,4.32],
  [10.15,3.945,10.855,4.32],[10.56,0,10.855,0.28],
  [0,5.42,2.19,5.80],[-0.23,5.80,-0.03,7.26],[-0.03,7.06,2.39,7.26],[2.19,6.73,2.39,7.06],
];
// Fenster in Wänden (Brüstung + Glas)
const WINDOWS = [
  [4.05,-8.72,5.05,-8.50],[6.08,-8.72,7.08,-8.50],[9.055,-8.72,10.855,-8.50],
  [10.95,-5.185,11.15,-4.185],[10.95,-2.78,11.15,-0.98],
];
// Raumhohe Verglasung zum Balkon
const GLAZING = [[2.19,5.54,5.09,5.54],[5.09,5.54,6.58,4.08],[6.58,4.08,10.15,4.08]];
const COLUMNS = [[4.99,5.32],[6.55,3.85]];
const RAIL = [[2.39,7.22,11.2,7.22],[11.2,7.22,11.2,4.32]];
// Bodenbelag k: 1 Holz, 2 Fliesen (hellgrau, ausser c gesetzt), 3 Holzdielen Balkon
const TILE_DARK=[.15,.165,.185]; // Badezimmer
const FLOORS = [
  {id:'z2',k:1,p:[[7.23,-8.425],[10.855,-8.425],[10.855,-3.63],[7.23,-3.63]]},
  {id:'z1',k:1,p:[[7.23,-3.48],[10.855,-3.48],[10.855,-0.15],[7.23,-0.15]]},
  {id:'eingang',k:2,p:[[3.23,-5.025],[7.08,-5.025],[7.08,-2.46],[3.23,-2.46]]},
  {id:'flur',k:2,p:[[5.10,-2.46],[7.08,-2.46],[7.08,-0.15],[6.45,-0.15],[6.45,0],[5.10,0]]},
  {id:'wohnen',k:2,p:[[0,0],[10.855,0],[10.855,3.945],[10.15,3.945],[10.15,4.08],[6.58,4.08],[5.09,5.54],[2.19,5.54],[2.19,5.42],[0,5.42]]},
  {id:'balkon',k:3,p:[[2.39,5.62],[5.13,5.62],[6.62,4.16],[10.15,4.16],[10.15,4.32],[11.23,4.32],[11.23,7.26],[2.39,7.26]]},
  {id:'bad',k:2,c:TILE_DARK,p:[[3.23,-8.425],[5.05,-8.425],[5.05,-5.175],[3.23,-5.175]]},
  {id:'du',k:2,c:TILE_DARK,p:[[5.35,-8.425],[7.08,-8.425],[7.08,-5.175],[5.35,-5.175]]},
  {id:'reduit',k:2,p:[[2.6,-2.04],[3.23,-2.04],[3.23,-2.31],[4.95,-2.31],[4.95,-0.15],[2.6,-0.15]]},
  {id:'geraete',k:2,p:[[-0.03,5.80],[2.19,5.80],[2.19,7.06],[-0.03,7.06]]},
  // Türschwellen
  {k:2,p:[[3.23,-5.175],[4.14,-5.175],[4.14,-5.025],[3.23,-5.025]]},{k:2,p:[[6.17,-5.175],[7.08,-5.175],[7.08,-5.025],[6.17,-5.025]]},
  {k:2,p:[[7.08,-4.965],[7.23,-4.965],[7.23,-4.085],[7.08,-4.085]]},{k:2,p:[[7.08,-3.42],[7.23,-3.42],[7.23,-2.54],[7.08,-2.54]]},
  {k:2,p:[[4.95,-1.96],[5.10,-1.96],[5.10,-1.08],[4.95,-1.08]]},{k:2,p:[[2.97,-3.505],[3.23,-3.505],[3.23,-2.525],[2.97,-2.525]]},
  {k:3,p:[[2.19,5.80],[2.39,5.80],[2.39,6.73],[2.19,6.73]]},
];
const SLAB = [[2.97,-8.8,11.23,-2.28],[2.36,-2.28,11.23,0],[-0.26,-0.24,11.23,7.26]];
const WHITE=[.62,.66,.7], DARK=[.16,.19,.23], CER=[.8,.82,.84], STEEL=[.4,.44,.48], TOP=[.3,.33,.36];
// Feste Einbauten laut Plan: x0,z0,x1,z1,y0,y1,farbe
const FIXED = [
  [7.99,0,8.61,.64,0,1.2,WHITE],[8.61,0,10.24,.58,0,.8,WHITE],[8.61,0,10.24,.62,.8,.86,TOP],[9.27,.16,9.76,.5,.855,.87,STEEL],
  [10.28,.28,10.855,3.16,0,.8,WHITE],[10.24,.28,10.855,3.16,.8,.86,TOP],[10.33,1.46,10.8,2.2,.86,.875,DARK],[10.21,3.16,10.855,3.8,0,1.2,WHITE],
  [8.03,1.67,8.96,2.85,0,.8,WHITE],[7.99,1.63,9.0,2.89,.8,.87,TOP],
  [6.46,-2.44,7.08,-.17,0,1.2,WHITE],
  [3.25,-8.42,5.04,-7.60,0,.5,CER],[3.4,-8.28,4.9,-7.74,.48,.505,STEEL],
  [4.47,-7.34,5.04,-6.97,0,.4,CER],[4.57,-6.7,5.04,-6.12,.55,.75,CER],[4.39,-5.83,4.99,-5.25,0,.8,CER],
  [5.36,-8.42,7.07,-7.47,0,.05,CER],[5.36,-7.2,5.9,-6.2,.5,.75,CER],[5.36,-5.8,5.92,-5.45,0,.4,CER],
  [2.64,-1.88,3.12,-1.33,0,1.1,WHITE],
];
/* Räume mit Hue. slug = Präfix der Entitäten. zone wird für Büro/Schlafzimmer getauscht. */
const ROOMS = [
  {id:'wohnzimmer',name:'Wohnzimmer',slug:'wohnzimmer',zone:'wohnen',at:[4.7,4.1]},
  {id:'buero',name:'Büro',slug:'buro',zone:'z2'},
  {id:'schlafzimmer',name:'Schlafzimmer',slug:'schlafzimmer',zone:'z1'},
  {id:'eingangsbereich',name:'Eingangsbereich',slug:'eingangsbereich',zone:'eingang',at:[4.3,-3.3]},
  {id:'flur',name:'Flur',slug:'flur',zone:'flur',at:[5.75,-1.0]},
  {id:'balkon',name:'Balkon',slug:'balkon',zone:'balkon',at:[7.6,5.9]},
];
/* Leuchten: Entität ohne "light.", Raum, Bauform, u/v im Raum (0..1). Positionen sind Startwerte. */
const LAMPS = [
  ['wohnzimmer_halo_lamp','wohnzimmer','halo',.05,.12],['wohnzimmer_pilzlampe','wohnzimmer','mushroom',.395,.13],
  ['wohnzimmer_signe_gradient_links','wohnzimmer','tower',.022,.71],['wohnzimmer_signe_gradient_rechts','wohnzimmer','tower',.022,.24],
  ['wohnzimmer_go','wohnzimmer','go',.80,.33],['wohnzimmer_tv_gradient_strip','wohnzimmer','strip',.012,.475,1.5,1],
  ['wohnzimmer_go_tischlampe_schwarz','wohnzimmer','table',.585,.33],['wohnzimmer_lightstrip_sofa','wohnzimmer','strip',.40,.475,2.0,1],
  ['wohnzimmer_ringleuchte','wohnzimmer','ring',.585,.50],['wohnzimmer_tropfenlampe','wohnzimmer','drop',.20,.90],
  ['wohnzimmer_stehlampe','wohnzimmer','floor',.36,.88],
  ['buro_hue_lightstrip_plus_1','buero','strip',.5,.985,2.4,0],['buro_go_1','buero','go',.93,.62],
  ['buro_signe_gradient_rechts','buero','tower',.95,.20],['buro_hue_play_philip_left','buero','play',.09,.05],
  ['buro_hue_play_philip_right','buero','play',.40,.05],['buro_hue_play_sara_left','buero','play',.56,.05],['buro_hue_play_sara_right','buero','play',.87,.05],
  ['buro_pilzlampe','buero','mushroom',.93,.45],['buro_halo_mini','buero','halo',.06,.42],['buro_hue_lightguide_bulb','buero','drop',.5,.5],
  ['buro_go_lampe_weiss','buero','table',.48,.12],['buro_hue_color_floor_1','buero','floor',.92,.92],
  ['schlafzimmer_signe_gradient','schlafzimmer','tower',.05,.93],['schlafzimmer_hue_smart_plug_1','schlafzimmer','bulb',.86,.90],
  ['schlafzimmer_hue_lightstrip','schlafzimmer','strip',.5,.97,1.7,0],
  ['eingangsbereich_hue_white_spot_4','eingangsbereich','spot',.2,.27],['eingangsbereich_hue_white_spot_5','eingangsbereich','spot',.2,.75],
  ['eingangsbereich_hue_white_spot_6','eingangsbereich','spot',.75,.27],['eingangsbereich_hue_white_spot_7','eingangsbereich','spot',.75,.75],
  ['flur_hue_white_spot_2','flur','spot',.34,.25],['flur_hue_white_spot_3','flur','spot',.34,.78],
  ['balkon_balkon_hangeleuchte','balkon','drop',.32,.72],['balkon_festavia_kette','balkon','chain',.5,.97,8.2,0],
].map(([e,room,type,u,v,len,rot])=>({id:e,entity:'light.'+e,room,type,u,v,len:len||0,rot:rot||0}));
const SOFT=[.30,.34,.42], WOOD=[.36,.27,.2], LINEN=[.55,.57,.62];
/* Lose Möbel (Vorschlag, verschiebbar): w = Breite, d = Tiefe; parts relativ 0..1 + Höhen */
const FURN = [
  {id:'sofa',type:'cornerR',name:'Sofa',room:'wohnzimmer',u:.3105,v:.475,w:1.7,d:2.7,rot:0,parts:[[0,0,1,1,.06,.38,SOFT],[.74,0,1,1,.38,.72,SOFT],[0,0,.74,.09,.38,.55,SOFT],[0,.91,.74,1,.38,.55,SOFT]]},
  {id:'tv',type:'tv',name:'TV',room:'wohnzimmer',u:.024,v:.475,w:.42,d:1.9,rot:0,parts:[[0,0,1,1,.1,.42,WOOD],[.25,.12,.36,.88,.46,1.12,[.05,.06,.07]]]},
  {id:'tisch',type:'table',name:'Esstisch',room:'wohnzimmer',u:.585,v:.42,w:.95,d:1.9,rot:0,parts:[[0,0,1,1,.68,.74,WOOD],[.08,.04,.16,.1,0,.68,DARK],[.84,.04,.92,.1,0,.68,DARK],[.08,.9,.16,.96,0,.68,DARK],[.84,.9,.92,.96,0,.68,DARK]]},
  {id:'desk1',type:'desk',name:'Tisch 1',room:'buero',u:.245,v:.085,w:1.5,d:.72,rot:0,parts:[[0,0,1,1,.68,.74,WOOD],[.02,.05,.06,.95,0,.68,DARK],[.94,.05,.98,.95,0,.68,DARK],[.28,.2,.72,.25,.8,1.12,[.05,.06,.07]]]},
  {id:'desk2',type:'desk',name:'Tisch 2',room:'buero',u:.715,v:.085,w:1.5,d:.72,rot:0,parts:[[0,0,1,1,.68,.74,WOOD],[.02,.05,.06,.95,0,.68,DARK],[.94,.05,.98,.95,0,.68,DARK],[.28,.2,.72,.25,.8,1.12,[.05,.06,.07]]]},
  {id:'bett',type:'bed',name:'Bett',room:'schlafzimmer',u:.5,v:.68,w:1.7,d:2.05,rot:0,parts:[[0,0,1,1,.08,.3,WOOD],[.02,0,.98,.95,.3,.5,LINEN],[.07,.74,.47,.93,.5,.6,CER],[.53,.74,.93,.93,.5,.6,CER],[0,.96,1,1,.3,.9,WOOD]]},
];

/* Möbelkatalog zum Hinzufügen: Namen, Startgrösse, Teile */
const P_=i=>FURN[i].parts,GREEN=[.2,.38,.24],RUG=[.42,.4,.46];
const CATALOG={
  sofa:{de:'Sofa',en:'Sofa',w:.95,d:2.3,parts:P_(0)},
  cornerR:{de:'Ecksofa rechts',en:'Corner sofa right',w:1.7,d:2.7,parts:[[.45,0,1,1,.06,.38,SOFT],[0,0,.45,.34,.06,.38,SOFT],[.85,0,1,1,.38,.72,SOFT],[0,0,.85,.09,.38,.72,SOFT]]},
  corner:{de:'Ecksofa links',en:'Corner sofa left',w:1.7,d:2.7,parts:[[.45,0,1,1,.06,.38,SOFT],[0,.66,.45,1,.06,.38,SOFT],[.85,0,1,1,.38,.72,SOFT],[0,.91,.85,1,.38,.72,SOFT]]},
  chair:{de:'Sessel',en:'Armchair',w:.85,d:.85,parts:[[0,0,1,1,.08,.36,SOFT],[.75,0,1,1,.36,.75,SOFT],[0,0,.75,.17,.36,.52,SOFT],[0,.83,.75,1,.36,.52,SOFT]]},
  stool:{de:'Stuhl',en:'Chair',w:.45,d:.45,parts:[[0,0,1,1,.42,.47,WOOD],[.9,0,1,1,.47,.88,WOOD],[.04,.04,.14,.14,0,.42,DARK],[.86,.04,.96,.14,0,.42,DARK],[.04,.86,.14,.96,0,.42,DARK],[.86,.86,.96,.96,0,.42,DARK]]},
  table:{de:'Esstisch',en:'Dining table',w:.95,d:1.9,parts:P_(2)},
  coffee:{de:'Couchtisch',en:'Coffee table',w:.6,d:1.1,parts:[[0,0,1,1,.33,.38,WOOD],[.12,.08,.88,.92,.08,.12,DARK],[.08,.05,.16,.1,0,.33,DARK],[.84,.05,.92,.1,0,.33,DARK],[.08,.9,.16,.95,0,.33,DARK],[.84,.9,.92,.95,0,.33,DARK]]},
  desk:{de:'Schreibtisch',en:'Desk',w:1.5,d:.72,parts:P_(3)},
  bed:{de:'Bett',en:'Bed',w:1.7,d:2.05,parts:P_(5)},
  night:{de:'Nachttisch',en:'Nightstand',w:.45,d:.4,parts:[[0,0,1,1,.06,.48,WOOD]]},
  tv:{de:'TV',en:'TV',w:.42,d:1.9,parts:P_(1)},
  low:{de:'Sideboard',en:'Sideboard',w:1.6,d:.42,parts:[[0,0,1,1,.1,.75,WOOD]]},
  shelf:{de:'Regal',en:'Shelf',w:1.0,d:.32,parts:[[0,0,1,1,1.12,1.16,WOOD],[0,0,.04,1,0,1.12,WOOD],[.96,0,1,1,0,1.12,WOOD],[.04,0,.96,1,.05,.09,WOOD],[.04,0,.96,1,.4,.44,WOOD],[.04,0,.96,1,.76,.8,WOOD]]},
  closet:{de:'Schrank',en:'Wardrobe',w:1.8,d:.6,parts:[[0,0,1,1,0,1.2,WHITE]]},
  plant:{de:'Pflanze',en:'Plant',w:.4,d:.4,parts:[[.25,.25,.75,.75,0,.3,CER],[.1,.2,.9,.8,.42,.72,GREEN],[.25,.05,.75,.95,.36,.88,GREEN]]},
  rug:{de:'Teppich',en:'Rug',w:2.4,d:1.7,parts:[[0,0,1,1,.004,.016,RUG]]},
};
