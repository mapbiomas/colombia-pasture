/**
 * ==============================================================================
 * MAPBIOMAS COLOMBIA - COLLECTION 4 - CROSS-CUTTING: PASTURE
 * STEP 03: RANDOM FOREST CLASSIFICATION
 * ==============================================================================
 * @version       1.0
 * @update        December 2026
 * @attribution   MapBiomas Colombia (Fundacion Gaia Amazonas)
 * @description   Trains a Random Forest classifier with the Step 2 samples and
 *                classifies the annual mosaics to extract pastures (Class 15).
 *                Supports additional manual samples.
 * @inputs        - Region vector (regiones_pastos)
 *                - Step 2 training samples (step_02)
 *                - Pasture integration image (integracion_pastos)
 *                - Previous collection (last_collection)
 * @outputs       - Earth Engine Asset: classified multiband image
 *                  saved to pastos_class
 * ==============================================================================
 */
// ==============================================================================================
// 1. PARÁMETROS DE CONFIGURACIÓN
// ==============================================================================================
var param = {
  regionId: 30112,
  country: 'COLOMBIA',
  trees: 75,
  transversal_id: 15,
  yearsPreview: [2025, 2023, 2022, 2021, 2020, 2019],
  mascara_id_12_13: true,
  _print: true,
  tileScale: 8,
  inputVersionSample: '1',
  outVersionClass: 1,
  GlobalSurfaceWater: 1, //
  
  // MUESTRAS ESTABLES 
  additionalSamples: { 
    polygons: [geometry_15, geometry_27], // [
    classes: [15, 27], 
    points: [1000, 1000] 
  },
  
  // MUESTRAS NO ESTABLES (Temporales)
  additionalSamplesNoStable: { 
    polygons: [M15_2024_2025], //
  },
  
  // ÁREA DE CLASIFICACIÓN (ROI)
  classificationArea: { 
    versionClassArea: '1',
    inclusion: inclusion, // 
    exclusion: exclusion, //  
    exclusionRangoAnios: [exclusion_2020_2023], // 
    exclusionRangoAniosAsset: [],
    useshp: true,
    shpVersion: '1'
  }
};

var transversales = {
  15: 'PASTOS',
  18: 'AGRICULTURA',
  24: 'URBANO',
  30: 'MINERIA',
};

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

// ==============================================================================================
// 2. IMPORTACIÓN DE MÓDULOS Y VARIABLES
// ==============================================================================================

// Rutas a los scripts del repositorio
var paths_directory = require('users/kahuertas/mapbiomas-colombia:mapbiomas-colombia/collection-4/modules/CollectionDirectories.js').paths;
var paths_functions = require('users/kahuertas/mapbiomas-colombia:mapbiomas-colombia/collection-4/modules/CollectionFunctions.js');
var palette = require('users/kahuertas/mapbiomas-colombia:mapbiomas-colombia/collection-4/modules/Palettes.js').get('colombiaCol4');

// Funciones importadas
var getRegion = paths_functions.getRegion;
var getMosaic = paths_functions.getMosaic;
var excludeAreas = paths_functions.excludeAreas;
var removeProperty = paths_functions.removeProperty;
var resampleCover  = paths_functions.resampleCover;
var classifyRFTransversal = paths_functions.classifyRFTransversal;
var duplicateBands = paths_functions.duplicateBands;

// Rutas derivadas
var regionAsset = paths_directory.regiones_pastos;
var samplesPath = paths_directory.step_02;
var resultPath = paths_directory.pastos_class; 
var integracionPath = paths_directory.integracion_pastos;
var lastCollectionPath = paths_directory.last_collection;

// Variables Globales
var transversal_id = param.transversal_id;
var transversal_name = transversales[transversal_id];
var country = param.country;
var regionId = param.regionId;
var versionClassArea = param.classificationArea.versionClassArea;
var outVersionClass  = param.outVersionClass; 
var inputVersionSample = param.inputVersionSample;
var trees        = param.trees;
var thesGSW = param.GlobalSurfaceWater;
var additionalSamples = param.additionalSamples;

// Configuración de Región
var region = getRegion(regionAsset, '', regionId); // 
var regionMask = region.rasterMask;
var regionLayer = region.vector;

var mosaics        = getMosaic(regionLayer);
var transversal_ref = ee.Image(integracionPath);

// Assets Construidos
var samplesAsset = 'samples-' + country + '-' + transversal_name + '-CICLO-1-' + regionId + '-1985-2026-p03-'+versionClassArea

Map.setOptions({ mapTypeId: 'SATELLITE' });

// ==============================================================================================
// 3. DEFINICIÓN DE FEATURES Y MÁSCARAS
// ==============================================================================================

// 3.1. Feature Space 
var featureSpace = [
  'gli_max', 'ndsi_median', 'blue_median', 'green_median', 'green_min',
  'nir_dry', 'swir1_wet', 'ndvi_dry', 'swir1_wet_qmo', 'ndwi_mcfeeters_median',
  'nuaci_median', 'ndvi_median', 'altitude', 'green_wet_qmo', 'ndsi_min',
  'nir_median', 'mndwi_median', 'gli_min', 'evi2_dry', 'evi2_median',
  'swir1_min', 'gli_dry', 'savi_median', 'gli_median', 'mndwi_dry',
];

var integrate_last_col = ee.Image(lastCollectionPath);
integrate_last_col = duplicateBands(integrate_last_col, 2);

var urbana_col3 = integrate_last_col.eq(24).selfMask();
var herbazal_col3 = integrate_last_col.eq(12).selfMask();
var ofnf_col3 = integrate_last_col.eq(13).selfMask();


// 3.2. Procesamiento de Áreas de Exclusión
var fixOverLap = function(fea) {
  return fea.union(fea);
};

var exclusionAreas = param.classificationArea.exclusionRangoAnios;
var allExclusionAreas, exclusionStartingMask, exclusionFinishMask;

if (exclusionAreas && exclusionAreas.length > 0) {
  exclusionAreas = exclusionAreas.map(fixOverLap);
  allExclusionAreas = ee.FeatureCollection(exclusionAreas);
  
  exclusionStartingMask = allExclusionAreas
    .reduceToImage(['t0'], ee.Reducer.min())
    .clipToBoundsAndScale({
      geometry: allExclusionAreas.geometry(),
      scale: 30
    });
    
  exclusionFinishMask = allExclusionAreas
    .reduceToImage(['t1'], ee.Reducer.max())
    .clipToBoundsAndScale({
      geometry: allExclusionAreas.geometry(),
      scale: 30
    });
}

// ==============================================================================================
// 4. DATOS AUXILIARES Y VISUALIZACIÓN DE REFERENCIA
// ==============================================================================================

// Visualización Referencias
var vis = { min: 0, max: palette.length -1 , palette: palette };


// Preparación del ROI (Area de Clasificación)
var classArea = regionMask//ee.Image(assetclassArea).updateMask(regionMask);
classArea = excludeAreas(classArea, param.classificationArea.inclusion, param.classificationArea.exclusion);

Map.addLayer(regionLayer.style({fillColor: '00000000'}), {}, "Region");
Map.addLayer(classArea, {opacity: 0.2, palette: '00FFFF',  width: 2 }, 'ClassArea (ROI)', false);

// ==============================================================================================
// 5. CLASIFICACIÓN (PROCESAMIENTO PRINCIPAL)
// ==============================================================================================

// Carga de Muestras de Entrenamiento
var trainingSamples = ee.FeatureCollection(samplesPath + samplesAsset);
print('Muestras de Entrenamiento (Originales):', trainingSamples.limit(5));

// Definición del Clasificador
var classifier = ee.Classifier.smileRandomForest({
    numberOfTrees: trees, 
});

// Variables de Terreno y Agua
var dem = ee.Image('JAXA/ALOS/AW3D30_V1_1').select("AVE");  
var slope = ee.Terrain.slope(dem).rename('slope');
var slppost = ee.Image('projects/mapbiomas-raisg/MOSAICOS/slppost2_30_v2').rename('slppost');
var shadeMask2 = ee.Image("projects/mapbiomas-raisg/MOSAICOS/shademask2_v2").rename('shade_mask2');

var water = ee.Image("JRC/GSW1_2/GlobalSurfaceWater")
                .select('occurrence')
                .gte(thesGSW).updateMask(regionMask);

// Preparación para muestras no estables
var regionsNoStableSample = ee.FeatureCollection(param.additionalSamplesNoStable.polygons).flatten();
var yearst0 = regionsNoStableSample.aggregate_min('t0').getInfo();
var yearst1 = regionsNoStableSample.aggregate_max('t1').getInfo();

// Referencia de la colección anterior
var transversal = ee.Image(transversal_ref).eq(transversal_id).updateMask(regionMask);
var acumulado = transversal.reduce('max').multiply(transversal_id).selfMask();


transversal = transversal
                   .addBands(transversal.select('classification_2024').rename('classification_2025'))
                   .addBands(transversal.select('classification_2024').rename('classification_2026'))
print('transversal',transversal)
// Imagen resultante vacía
// var classifiedImage = ee.Image().byte();
var classifiedStack = [];

// Visualizaciones
var visualization1 = {bands: ['swir1_median', 'nir_median', 'red_median'], gain: [0.08, 0.06, 0.2]};
var visualization2 = {bands: ['nir_median', 'swir1_median', 'red_median'], gain: [0.08, 0.06, 0.2]};
var visualization3 = {bands: ['nir_median', 'red_median', 'green_median'], gain: [0.08, 0.06, 0.2]};


years.forEach(function(year) {
  
  var yearMosaic = mosaics.filter(ee.Filter.eq('year', year))
                      .median()
                      .addBands(dem.rename('altitude'))
                      .addBands(slope)
                      .addBands(slppost)
                      .addBands(shadeMask2)
                      .updateMask(regionMask);
                      
  // yearMosaic = newIndex(yearMosaic);  
  
  var yearMosaicSel = yearMosaic.select(featureSpace);
  
  // Enmascarar mosaico con ROI
  yearMosaicSel = yearMosaicSel.updateMask(yearMosaicSel.select('blue_median').gte(0)).updateMask(classArea);

  // Filtrar muestras del año correspondiente
  var yearSamples = trainingSamples.filterMetadata('year', 'equals', year)
    .map(function(feature){
      return removeProperty(feature, 'year');
    });
  
  // A. Agregar muestras adicionales ESTABLES (Polígonos fijos)
  if(additionalSamples.polygons.length > 0){
    
    var insidePolygons = ee.FeatureCollection(additionalSamples.polygons)
                              .flatten()
                              .reduceToImage(['id'], ee.Reducer.first());
    
    var outsidePolygons = insidePolygons.mask().eq(0).selfMask();
    outsidePolygons = regionMask.updateMask(outsidePolygons);

    var outsideVector = outsidePolygons.reduceToVectors({
                            reducer: ee.Reducer.countEvery(),
                            geometry: regionLayer.geometry().bounds(),
                            scale: 30,
                            maxPixels: 1e13
                          });

    var newSamples = resampleCover(yearMosaicSel, additionalSamples);
    
    yearSamples = yearSamples.filterBounds(outsideVector)
                             .merge(newSamples);
  }
  
  // B. Agregar muestras adicionales NO ESTABLES (Rango de años)
  if(param.additionalSamplesNoStable.polygons.length > 0 & year >= yearst0 & year <= yearst1){
    var PolygonsYear = regionsNoStableSample
                          .filterBounds(regionLayer)
                          .filter(ee.Filter.and(ee.Filter.lte('t0', year), 
                                                ee.Filter.gte('t1', year)
                          ));
                          
    var newNoStableSamples =  yearMosaicSel.sampleRegions(PolygonsYear, ['reference'], 30, null, 4);
    yearSamples = yearSamples.merge(newNoStableSamples);
  }

  // Clasificación
  var classified = classifyRFTransversal(yearMosaicSel, classifier, yearSamples, [transversal_id]);

  // classified = classified.where(water.eq(1), 27);
  var name = 'classification_' + year;
  
  if(exclusionAreas && exclusionAreas.length > 0 ){
    classified = classified.where(exclusionStartingMask.lte(year).and(exclusionFinishMask.gte(year)), 27);
  }
  
  var name_col3 = (year == 2026 || year == 2025) ? 'classification_2024' : 'classification_' + year.toString();
  classified = classified.where(urbana_col3.select(name_col3), 27);
  if (param.mascara_id_12_13) {
    classified = classified.where(herbazal_col3.select(name_col3), 27);
    classified = classified.where(ofnf_col3.select(name_col3), 27);
  }
  Map.addLayer(herbazal_col3.select(name_col3),{},'herbazal_col3 '+name_col3,false)
  Map.addLayer(ofnf_col3.select(name_col3),{},'ofnf_col3 '+name_col3,false)
  classifiedStack.push(classified.rename('classification_'+year))
  // classifiedImage = classifiedImage.addBands(classified.rename(name));
  
  // Visualización del Año (Solo Preview)
  if(param.yearsPreview.indexOf(year) > -1) {
      
      Map.addLayer(yearMosaic, visualization1, 'MosaicGreen ' + year, false);
      Map.addLayer(yearMosaic, visualization2, 'MosaicRed ' + year, false);
      Map.addLayer(yearMosaic, visualization3, 'Mosaico N,R,G ' + year, false);
      

      // Referencia anterior para comparar
      var year_filter = (year >= 2025) ? 2024 : year; // Ajuste si año > última colección disponible
      // if (year < 2025){
      Map.addLayer(transversal.select('classification_' + year_filter), {palette:'blue'}, 'Col3 Ref ' + year, false);
      // }
      
      var classified_ver = classified.eq(transversal_id).selfMask().multiply(transversal_id);
      Map.addLayer(classified_ver.rename(name).updateMask(classArea), {
          palette: 'purple'
        }, 
        'Clasificación ' + year, 
        false
      );  
  }  
});

// ==============================================================================================
// 6. EXPORTACIÓN
// ==============================================================================================

var fileName = country + '-'+transversal_name+'-CICLO-1-' + regionId + '-' + outVersionClass;

// Preparar imagen final (quitar primera banda dummy 'constant' generada por ee.Image().byte())
var classifiedImage = ee.ImageCollection.fromImages(classifiedStack).toBands();
var cleanNames = classifiedImage.bandNames().map(function(n){ return ee.String(n).replace('^\\d+_', '') });

classifiedImage = classifiedImage
                      .rename(cleanNames)
                      .updateMask(classArea).byte()
                      .set({
                        region: regionId,
                        country: country,
                        metodo: 'Random forest',
                        descripcion:'Random forest',
                        version: outVersionClass
                      });
                     
print('OUTPUT NAME:', fileName);
print('OUTPUT IMAGE:', classifiedImage);

Export.image.toAsset({
  image: classifiedImage,
  description: fileName,
  assetId: resultPath + '/' + fileName,
  region: regionLayer.geometry().bounds(),
  scale: 30,
  maxPixels: 1e13
});                      


// ==============================================================================================
// 6. CAPAS DE APOYO (REFERENCIA)
// ==============================================================================================

// var CultivosSINCHI = ee.FeatureCollection('projects/mapbiomas-raisg/DATOS_AUXILIARES/VECTORES/COLOMBIA/CultivosSINCHI2022').filterBounds(param.reg)
// Map.addLayer(CultivosSINCHI, {color:'fffe61',fillColor: '77942E'} , "CultivosSINCHI",false);

// var BosquesSINCHI = ee.FeatureCollection('projects/mapbiomas-raisg/DATOS_AUXILIARES/VECTORES/COLOMBIA/BosqueSINCHI2022').filterBounds(param.reg)
// Map.addLayer(BosquesSINCHI, {color:'00a91c',fillColor: '77942E'} , "BosqueSINCHI",false);

// var PastosSINCHI2023 = ee.FeatureCollection('projects/ee-mapmiomasorinoquia/assets/DATOS_AUXILIARES_PASTOS/PASTOS_SINCHI_2023').filterBounds(regionLayer)
// Map.addLayer(PastosSINCHI2023, {color:'4dff6a',fillColor: '77942E'} , "PastosSINCHI2023",false);

// var Plantaciones = ee.FeatureCollection('projects/mapbiomas-raisg/DATOS_AUXILIARES/VECTORES/COLOMBIA/PlantacionesForestales2020').filterBounds(param.reg)
// Map.addLayer(Plantaciones, {color:'lightgreen',fillColor: '77942E'} , "Plantaciones",false);

// var Palma = ee.FeatureCollection("users/kahuertas/PalmaAceiteColombia2018").filterBounds(param.reg)
// Map.addLayer(Palma, {color: 'blue'},'Palma de Aceite',false);

// var Coca2021 = ee.FeatureCollection("projects/mapbiomaspacificodos/assets/Grillas_1k_coca_2021").filterBounds(param.reg)
// Map.addLayer(Coca2021, {color:'Khaki',fillColor: '77942E'} , "Coca año 2021",false);