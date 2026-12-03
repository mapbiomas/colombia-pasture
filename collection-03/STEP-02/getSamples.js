/**
 * ==============================================================================
 * MAPBIOMAS COLOMBIA - COLLECTION 3 - CROSS-CUTTING: PASTURE
 * STEP 02: EXTRACT TRAINING SAMPLES
 * ==============================================================================
 * @version       1.0
 * @update        December 2026
 * @attribution   MapBiomas Colombia (Fundacion Gaia Amazonas)
 * @description   Generates stratified random samples for training the Random Forest
 *                classifier from stable pixels accumulated from the pasture
 *                integration image (cantPixeleEstables), using annual mosaic
 *                variables.
 * @inputs        - Region vector (RegClass_pastos_2025_ciclo2)
 *                - Collection 6 integration image
 *                - Pasture integration image (Integracionpastos-)
 *                - Pasture reference raster (PastosSINCHI2022)
 *                - Mosaic ImageCollections (mosaics_col)
 * @outputs       - Earth Engine Asset: FeatureCollection of training samples
 *                  saved to PASTOS/STEP_02/
 * ==============================================================================
 */

/** 
 * PARAMETROS DE USUARIO:
 * Ajuste los parámetros a continuacón para generar la imagen de pixeles estables correspondiente
 * ----------------------------------------------------------------------------------------------
 */
 
 var param = {
  pais:'COLOMBIA',
  regionId: 30123,
  cantPixeleEstables:30,
  yearsPreview: [1985,2021,2022],
  versionoutput: 1, // versión de salida de pixeles estables 
  AssetMaskRaster:'projects/mapbiomas-raisg/DATOS_AUXILIARES/RASTERS/COLOMBIA/PastosSINCHI2022',
  remapStablePixel : {
    polygons: [ to_pastos, to_27],  // para REMAP pixeles estables. Pastos:15, No pastos:27
  },
  samples: [
    500,              // pastos
    500               // no pastos
  ],
    variables: [
    // bandas espectrales:
    // bandas derivadas del SMA:
    // **indices:
    // Aquí establecemos el orden de variables de acuerdo al resultado de 
    // importancia de variables realizado previamente
    // Top 40 
    /*
    'altitude',
    'slope',
    'ndsi_median',
    'gli_min',
    'ndsi_min',
    'gli_median',
    'gli_dry',
    'mndwi_median',
    'ndwi_mcfeeters_median',
    'nuaci_median',
    'hand30_5000',
    'savi_median',
    'gli_max',
    'hand30_100',
    'evi2_median',
    'ndvi_median',
    'mndwi_wet',
    'evi2_dry',
    'savi_dry',
    'swir1_wet_qmo',
    'shade_median',
    'hand90_1000',
    'hand30_1000',
    'mndwi_max',
    'ndvi_dry',
    'mndwi_dry',
    'ndvi_amp',
    'ndmir_stdDev',
    'green_median',
    'swir1_wet',
    'nir_median',
    'swir1_wet_min',
    'evi2_amp',
    'savi_wet',
    'swir1_min',
    'green_min',
    'green_wet_qmo',
    'ndvi_wet',
    'blue_median',
    'nir_dry'
    */
  ],
};



/**
 * Años a procesar
 * //COMENTAR AÑOS SIN MOSAICO 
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
      2025
  ]




var paths = require('users/kahuertas/mapbiomas-colombia:mapbiomas-colombia/collection-3/modules/CollectionDirectories.js').paths;
var regions =  'projects/mapbiomas-colombia/assets/DATOS_AUXILIARES/VECTORES/PASTOS/RegClass_pastos_2025_ciclo2'
var collection6 ='projects/mapbiomas-public/assets/amazon/lulc/collection6/mapbiomas_collection60_integration_v1'
var integracion_pastos = 'projects/mapbiomas-colombia/assets/LULC/COLECCION3/TRANSVERSALES/PASTOS/Integracionpastos-1'
var palette = require('users/kahuertas/mapbiomas-colombia:mapbiomas-colombia/collection-3/modules/Palettes.js').get('ColombiaCol1');
var outputs =  "projects/mapbiomas-colombia/assets/LULC/COLECCION3/TRANSVERSALES/PASTOS/STEP_02/"
var nSamples = param.samples;

palette[27]='#bbbbb7'


regions = ee.FeatureCollection(regions)
              .filter(ee.Filter.eq('id_regionc',param.regionId))
              .map(function(fea){
                return fea.set('value',1)
              })

var regionMask = regions.reduceToImage({
                      properties: ['value'],
                      reducer: ee.Reducer.first()
                  })
                  .selfMask()
                  
                
Map.addLayer(regions,{},'regions',false)

integracion_pastos = ee.Image(integracion_pastos)
                          .selfMask()
                          .clip(regions)
                          .eq(15)
                          

var acumulado = integracion_pastos.reduce('sum').selfMask()                      
var pastos_all_ref_raster = acumulado

var classArea = regionMask//ee.Image(assetclassArea).updateMask(regionMask)

var pastos = pastos_all_ref_raster.gte(param.cantPixeleEstables)
                                          .rename("reference")
                                          .updateMask(classArea);

var stats = pastos_all_ref_raster.reduceRegion({
  reducer: ee.Reducer.minMax(),
  geometry: pastos_all_ref_raster.geometry(),
  scale: 30,
  bestEffort: true
});                               
print('stats',stats)                                     
var notPastos = ee.Image(0).where(classArea.eq(1),27).selfMask()

var stableReference = ee.Image(0)
                    .where(notPastos, 27)
                    .where(pastos.eq(1), 15)
                    .updateMask(regionMask)
                    .rename("reference")
                    // .selfMask()
                    
                    
var polygons = param.remapStablePixel.polygons;
stableReference = remapWithPolygons(stableReference, polygons);

var t
if (param.AssetMaskRaster.length >0){
  t = ee.Image(param.AssetMaskRaster)
  regionMask = regionMask.mask(t.eq(0))
}

stableReference = stableReference.updateMask(regionMask)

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
      classValues: [15, 27], 
      classPoints: [ nSamples[0], nSamples[1] ]
});
  
  
//// SE CARGAN LOS MOSAICOS 
var mosaicCollections = paths.mosaics_col.map(function(path){
  return ee.ImageCollection(path)
})
var mosaicCollections = mosaicCollections[0]
                        .merge(mosaicCollections[1])
                        .merge(mosaicCollections[2])
                        .merge(mosaicCollections[3])
                        .filter(ee.Filter.eq('country','COLOMBIA'))
                    

var mosaics = getMosaic() ;
var visualization1 = {bands: ['nir_median', 'swir1_median', 'red_median'],gain: [0.06, 0.08, 0.2]};
var visualization2 = {bands:['swir1_median', 'nir_median', 'red_median'],gain: [0.08, 0.06, 0.2]};

if (param.variables.length >0 ){
  mosaics = mosaics.select(param.variables)
}

var SamplesList = ee.List([]);

years.forEach(function(year){
  
  var mosaic_year = mosaics
                .filter(ee.Filter.eq('year', year))
                .median()
                
                
  var mosaic_samples = mosaic_year.updateMask(regionMask)
  
  var trainingSamples = getSamples(stableReference, mosaic_samples, points);
  var training = trainingSamples.training;
  
  SamplesList = SamplesList.add(training.map(function(feature){
              return feature.set('year', year);
            }));
            
  if(param.yearsPreview.indexOf(year) > -1) {
    
    Map.addLayer(mosaic_year,visualization1,'Mosaic Red ' + year, false);
    Map.addLayer(mosaic_year,visualization2,'Mosaic Green ' + year, false);
    

  }
})

SamplesList = ee.FeatureCollection(SamplesList).flatten()
print(SamplesList.limit(2))
print('SamplesList',SamplesList.size())

// Export samples to asset

var styledPoints = ee.FeatureCollection(
SamplesList.filter(ee.Filter.eq('reference',15))
);

var styledPoints2 = ee.FeatureCollection(
SamplesList.filter(ee.Filter.eq('reference',27))
);


print(palette)

Map.addLayer(pastos_all_ref_raster,{},'referencia pastos estables')
Map.addLayer(pastos,{},'pastos estables filtrados')
Map.addLayer(stableReference,{min:0,max:75,palette:palette},'stableReference')


Map.addLayer(styledPoints.style({
                          styleProperty: "style",
                          width: 1.5,
                          color: '#bbbbb7'
                          }),{},'puntos 15')
      
      
Map.addLayer(styledPoints2.style({
                          styleProperty: "style",
                          width: 1.5,
                          color: 'ffd966'
                          }),{},'puntos 27')
                          
                          

var fileName = 'samples-COLOMBIA-PASTOS-CICLO-2-' + param.regionId + '-1985-2025-p03-'  + param.versionoutput;
var assetId = outputs + fileName;
Export.table.toAsset(SamplesList, fileName, assetId);


function remapWithPolygons(stablePixels, polygons) {
  
  if(polygons.length > 0) {
    polygons.forEach(function( polygon ) {
      
      var excluded = polygon.map(function( layer ){
        
        var area = stablePixels.clip( layer );
        var from = ee.String(layer.get('original')).split(',');
        var to = ee.String(layer.get('new')).split(',');
        
        from = from.map( function( item ){
          return ee.Number.parse( item );
        });
        to = to.map(function(item){
          return ee.Number.parse( item );
        });
        
        return area.remap(from, to);
      });
        
      excluded = ee.ImageCollection( excluded ).mosaic();
      stablePixels = excluded.unmask( stablePixels ).rename('reference');
      stablePixels = stablePixels.mask( stablePixels.neq(0) );
    });
  } else stablePixels = stablePixels;
  
  return stablePixels;
  
}

function getSamples(reference, mosaic, points) {
  
    var training = reference
      .addBands(mosaic)
      .sampleRegions({
          collection: points,
          properties: ['reference'],
          scale: 30,
          geometries: true,
          tileScale: 4
    });
    
    return {
      points: points, 
      training: training 
    };
    
};


function getMosaic(regionId){
  
  var terrain = ee.call('Terrain', ee.Image('USGS/SRTMGL1_003'));
  terrain = terrain.clip(regions);
  var elevacion = terrain.select('elevation').rename('altitude');
  var pendiente = terrain.select('slope').rename('slope');
  // Seleccionando capas Hand 
  var hand30_100 = ee.ImageCollection("users/gena/global-hand/hand-100"),
    hand30_1000 = ee.Image("users/gena/GlobalHAND/30m/hand-1000"),
    hand90_1000 = ee.Image("users/gena/GlobalHAND/90m-global/hand-1000"),
    hand30_5000 = ee.Image("users/gena/GlobalHAND/30m/hand-5000"),
    swbd = ee.Image("MODIS/MOD44W/MOD44W_005_2000_02_24"),
    altitude = ee.Image("JAXA/ALOS/AW3D30_V1_1"),
    // slppost = ee.Image("projects/mapbiomas-raisg/MOSAICOS/slppost2_30_v1"),
    // shademask2_v1 = ee.Image("projects/mapbiomas-raisg/MOSAICOS/shademask2_v1"),
    
    srtm = ee.Image("USGS/SRTMGL1_003");
    altitude = ee.Image("JAXA/ALOS/AW3D30_V1_1"),
    
  altitude = altitude.select('AVE').rename('altitude');
  // slppost = slppost.updateMask(regionMask).rename('slppost');
  var slope = ee.Terrain.slope(altitude).int8().rename('slope');
  // potential water (valleys)
  var thresholds = [0, 1, 2, 5, 10];
  /**
  * Compute hands and shade mask 2 layers
  */
  // smoothen HAND a bit, scale varies a little in the tiles
  hand30_100 = hand30_100.mosaic().focal_mean(0.1);
  swbd = swbd.select('water_mask');
  var swbdMask = swbd.unmask().not().focal_median(1);
  
  
  var HANDm = ee.List([]);
  thresholds.map(function(th) {
    var water = hand30_100.lte(th)
      .focal_max(1)
      .focal_mode(2, 'circle', 'pixels', 5).mask(swbdMask);
      
    HANDm = HANDm.add(water.mask(water)
      .set('hand', 'water_HAND_<_' + th + 'm'));
  });
  
  // water_hand	water (HAND < 5m)
  var HAND_water = ee.ImageCollection(HANDm);
  
  // exports hands
  hand30_100  = hand30_100.rename('hand30_100');
  hand30_1000 = hand30_1000.rename('hand30_1000');
  hand30_5000 = hand30_5000.rename('hand30_5000');
  hand90_1000 = hand90_1000.rename('hand90_1000');
  HAND_water  = HAND_water.toBands()
    .rename([
      'water_HAND_0m', 'water_HAND_1m', 'water_HAND_2m', 
      'water_HAND_5m', 'water_HAND_10m'
    ]);
  
  HAND_water = ee.ImageCollection([ee.Image(0),ee.Image(0),ee.Image(0),ee.Image(0),ee.Image(0)]).toBands().rename([
      'water_HAND_0m', 'water_HAND_1m', 'water_HAND_2m', 
      'water_HAND_5m', 'water_HAND_10m'
    ]).where(HAND_water.gte(0), HAND_water)
    
  var hands = hand30_100
    .addBands(hand30_1000).addBands(hand30_5000)
    .addBands(hand90_1000).addBands(HAND_water);
  
  var region_mosaics = ee.FeatureCollection(paths.regiones_mosaicos)
  
  var mosaics_filtered = mosaicCollections
                              .filterBounds(regions)
                              .map(function(img){
                                return img.clip(region_mosaics.filter(ee.Filter.eq('id_region',img.get('region_code'))))
                                        .clip(regions)
                                        .addBands([altitude,hands,pendiente])
                              })

  
  return mosaics_filtered
}