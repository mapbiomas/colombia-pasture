/**
 * ==============================================================================
 * MAPBIOMAS COLOMBIA - COLLECTION 4 - CROSS-CUTTING: PASTURE
 * STEP 02: EXTRACT TRAINING SAMPLES
 * ==============================================================================
 * @version       1.0
 * @update        December 2026
 * @attribution   MapBiomas Colombia (Fundacion Gaia Amazonas)
 * @description   Generates stratified random samples for training the Random Forest
 *                classifier from stable pixels accumulated from the pasture
 *                integration image (cantPixeleEstables), using annual mosaic
 *                variables.
 * @inputs        - Region vector (regiones_pastos)
 *                - Pasture integration image (integracion_pastos)
 *                - Pasture reference raster (PastosSINCHI2022)
 * @outputs       - Earth Engine Asset: FeatureCollection of training samples
 *                  saved to step_02
 * ==============================================================================
 */


/**
 * ==============================================================================================
 * PARÁMETROS DE USUARIO
 * ==============================================================================================
 */
var param = {
  pais: 'COLOMBIA',
  regionId: 30112,
  cantPixeleEstables: 30,
  yearsPreview: [1985, 2021, 2022],
  versionoutput: 1,

  AssetMaskRaster:
    'projects/mapbiomas-raisg/DATOS_AUXILIARES/RASTERS/COLOMBIA/PastosSINCHI2022',

  remapStablePixel: {
    polygons: [to_pastos, to_27]
  },

  classValues: [15, 27],

  samples: [
    50, // pastos
    50  // no pastos
  ],

  variables: [
    // (opcional) selección de variables del mosaico
  ]
};


/**
 * ==============================================================================================
 * AÑOS A PROCESAR
 * ==============================================================================================
 */
var years = [
  1985, 1986, 1987, 1988,
  1989, 1990, 1991, 1992,
  1993, 1994, 1995, 1996,
  1997, 1998, 1999, 2000,
  2001, 2002, 2003, 2004,
  2005, 2006, 2007, 2008,
  2009, 2010, 2011, 2012,
  2013, 2014, 2015, 2016,
  2017, 2018, 2019, 2020,
  2021, 2022, 2023, 2024,
  2025, 2026
];


/**
 * ==============================================================================================
 * IMPORTACIÓN DE MÓDULOS
 * ==============================================================================================
 */
var paths_directory = require(
  'users/kahuertas/mapbiomas-colombia:mapbiomas-colombia/collection-4/modules/CollectionDirectories.js'
).paths;

var paths_functions = require(
  'users/kahuertas/mapbiomas-colombia:mapbiomas-colombia/collection-4/modules/CollectionFunctions.js'
);

var palette = require(
  'users/kahuertas/mapbiomas-colombia:mapbiomas-colombia/collection-4/modules/Palettes.js'
).get('colombiaCol4');


/**
 * ==============================================================================================
 * VARIABLES GLOBALES
 * ==============================================================================================
 */
var regionsPath        = paths_directory.regiones_pastos;
var integracion_pastos = paths_directory.integracion_pastos;
var outputs            = paths_directory.step_02;

var getRegion         = paths_functions.getRegion;
var getMosaic         = paths_functions.getMosaic;
var remapWithPolygons = paths_functions.remapWithPolygons;
var getSamples       = paths_functions.getSamples;
var pointsYearSet     = paths_functions.pointsYearSet;

var nSamples = param.samples;


/**
 * ==============================================================================================
 * DEFINICIÓN DE REGIÓN
 * ==============================================================================================
 */
var regions_   = getRegion(regionsPath, '', param.regionId);
var regions    = regions_.vector;
var regionMask = regions_.rasterMask;

Map.addLayer(regions, {}, 'regions', false);


/**
 * ==============================================================================================
 * PREPROCESAMIENTO – INTEGRACIÓN PASTOS
 * ==============================================================================================
 */
integracion_pastos = ee.Image(integracion_pastos)
  .selfMask()
  .clip(regions)
  .eq(15);

var acumulado = integracion_pastos
  .reduce('sum')
  .selfMask();

var pastos_all_ref_raster = acumulado;

var classArea = regionMask;


/**
 * ==============================================================================================
 * CÁLCULO DE PÍXELES ESTABLES
 * ==============================================================================================
 */
var pastos = pastos_all_ref_raster
  .gte(param.cantPixeleEstables)
  .rename('reference')
  .updateMask(classArea);

var stats = pastos_all_ref_raster.reduceRegion({
  reducer: ee.Reducer.minMax(),
  geometry: pastos_all_ref_raster.geometry(),
  scale: 30,
  bestEffort: true
});

print('stats', stats);


var notPastos = ee.Image(0)
  .where(classArea.eq(1), 27)
  .selfMask();


var stableReference = ee.Image(0)
  .where(notPastos, 27)
  .where(pastos.eq(1), 15)
  .updateMask(regionMask)
  .rename('reference');


/**
 * ==============================================================================================
 * REMAP CON POLÍGONOS
 * ==============================================================================================
 */
stableReference = remapWithPolygons(
  stableReference,
  param.remapStablePixel.polygons
);


/**
 * ==============================================================================================
 * APLICAR MÁSCARA EXTERNA (SINCHI)
 * ==============================================================================================
 */
if (param.AssetMaskRaster.length > 0) {
  var t = ee.Image(param.AssetMaskRaster);
  regionMask = regionMask.mask(t.eq(0));
}

stableReference = stableReference.updateMask(regionMask);

Map.addLayer(stableReference, {}, 'stableReference');


/**
 * ==============================================================================================
 * GENERACIÓN DE PUNTOS ESTRATIFICADOS
 * ==============================================================================================
 */
var points = stableReference
  .addBands(ee.Image.pixelLonLat())
  .stratifiedSample({
    numPoints: 0,
    classBand: 'reference',
    region: regions.geometry().bounds(),
    scale: 30,
    seed: 1,
    geometries: true,
    dropNulls: true,
    classValues: param.classValues,
    classPoints: [nSamples[0], nSamples[1]]
  });

print('points', points);


/**
 * ==============================================================================================
 * VARIABLES TOPOGRÁFICAS (TERRAIN + HAND)
 * ==============================================================================================
 */
var terrain = ee.call('Terrain', ee.Image('USGS/SRTMGL1_003'))
  .clip(regions);

var elevacion = terrain.select('elevation').rename('altitude');
var pendiente = terrain.select('slope').rename('slope');


var hand30_100  = ee.ImageCollection('users/gena/global-hand/hand-100');
var hand30_1000 = ee.Image('users/gena/GlobalHAND/30m/hand-1000');
var hand90_1000 = ee.Image('users/gena/GlobalHAND/90m-global/hand-1000');
var hand30_5000 = ee.Image('users/gena/GlobalHAND/30m/hand-5000');
var swbd        = ee.Image('MODIS/MOD44W/MOD44W_005_2000_02_24');
var altitude    = ee.Image('JAXA/ALOS/AW3D30_V1_1');


altitude = altitude.select('AVE').rename('altitude');

var slope = ee.Terrain
  .slope(altitude)
  .int8()
  .rename('slope');


hand30_100 = hand30_100.mosaic().focal_mean(0.1);

swbd = swbd.select('water_mask');

var swbdMask = swbd
  .unmask()
  .not()
  .focal_median(1);


var thresholds = [0, 1, 2, 5, 10];
var HANDm = ee.List([]);

thresholds.map(function(th) {

  var water = hand30_100
    .lte(th)
    .focal_max(1)
    .focal_mode(2, 'circle', 'pixels', 5)
    .mask(swbdMask);

  HANDm = HANDm.add(water.mask(water));
});


var HAND_water = ee.ImageCollection(HANDm);

hand30_100  = hand30_100.rename('hand30_100');
hand30_1000 = hand30_1000.rename('hand30_1000');
hand30_5000 = hand30_5000.rename('hand30_5000');
hand90_1000 = hand90_1000.rename('hand90_1000');

HAND_water = HAND_water.toBands();

var hands = hand30_100
  .addBands(hand30_1000)
  .addBands(hand30_5000)
  .addBands(hand90_1000)
  .addBands(HAND_water);


/**
 * ==============================================================================================
 * MUESTREO SOBRE MOSAICOS
 * ==============================================================================================
 */
var mosaics = getMosaic(regions);

if (param.variables.length > 0) {
  mosaics = mosaics.select(param.variables);
}
mosaics = mosaics.map(function(img){
  return img.addBands([altitude,hands,pendiente])
})
var training = getSamples(
  stableReference,
  mosaics,
  param.classValues,
  [nSamples[0], nSamples[1]],
  years,
  regions
);

var allPoints = pointsYearSet(training, years);
var points = training.points;

print('training.data',training.data)

print('points',points)

print('allPoints',allPoints)

var styledPoints = ee.FeatureCollection(points)
  .map(function(pt) {

    var classId = pt.get('reference');
    var color   = ee.List(palette).get(classId);

    return pt.set({
      style: { color: color }
    });

  });


Map.addLayer(
  styledPoints.style({ styleProperty: 'style', width: 1.5 }),
  {},
  'MUESTRAS DE ENTRENAMIENTO'
);

print('styledPoints',styledPoints.size());


/**
 * ==============================================================================================
 * EXPORTACIÓN
 * ==============================================================================================
 */
var fileName =
  'samples-COLOMBIA-PASTOS-CICLO-1-' +
  param.regionId +
  '-1985-2026-p03-' +
  param.versionoutput;

Export.table.toAsset(
  allPoints,
  fileName,
  outputs + fileName
);


var nClassSamples = allPoints
  .reduceColumns(ee.Reducer.toList(), ['reference'])
  .get('list');

nClassSamples = ee.List(nClassSamples)
  .reduce(ee.Reducer.countDistinct());

print('nClassSamples', nClassSamples);
