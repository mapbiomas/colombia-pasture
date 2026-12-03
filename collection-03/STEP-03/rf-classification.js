/**
 * ==============================================================================
 * MAPBIOMAS COLOMBIA - COLLECTION 3 - CROSS-CUTTING: PASTURE
 * STEP 03: RANDOM FOREST CLASSIFICATION
 * ==============================================================================
 * @version       1.0
 * @update        December 2026
 * @attribution   MapBiomas Colombia (Fundacion Gaia Amazonas)
 * @description   Trains a Random Forest classifier with the Step 2 samples and
 *                classifies the annual mosaics to extract pastures (Class 15).
 *                Supports additional samples and mask geometries.
 * @inputs        - Region vector (RegClass_pastos_2025_ciclo2)
 *                - Step 2 training samples (PASTOS/STEP_02/)
 *                - Pasture integration image (Integracionpastos-)
 *                - Mosaic ImageCollections (mosaics_col)
 *                - Auxiliary layers (slppost, shademask, Planet NICFI)
 * @outputs       - Earth Engine Asset: classified multiband image
 *                  saved to PASTOS/clasificacion-ciclo2/
 * ==============================================================================
 */

var param = {
  regionId: 30112,
  country: 'COLOMBIA',
  trees: 75,
  mascara_id_12_13:true, // false
  yearsPreview: [
    1985, 1986, 1987, 1988, 
    1989, 1990, 1991, 1992, 
    1993, 1994, 1995, 1996, 
    1997, 1998, 1999, 2000, 
    2001, 2002, 2003, 2004, 
    2005, 2006, 2007, 2008, 
    2009, 2010, 2011, 2012, 
    2013, 2014, 2015, 2016, 
    2017, 2018, 2019, 2020,
    2021,2022, 2023, 2024
    ],
  samples_start_end:[1985,2025],
  _print: true,
  tileScale: 8,
  inputVersionSample: '1',
  outVersionClass: '1',
  GlobalSurfaceWater: 1,
  additionalSamples: {
    polygons: [ geometry_15, geometry_27],
    classes: [ 15, 27 ], // clases en orden de las geometrias
    points: [2000, 100]   //Numero de muestras a agregar en cada clase
  },
  additionalSamplesNoStable: { // MUESTRAS NO ESTABLES Muestra24_1985_1990, Muestra27_1985_1990, Muestra27_1985
    polygons: [
      
      M27_1996_2024,M27_2003_2024,M15_2021_2024,M15_2023_2024,M15_2024,M15_2016_2024,M15_2015_2024,
      
      // m27_1985, m27_1986, m27_1987, m27_1988, m27_1989, m27_1990,
                // m27_1991, m27_1992, m27_1993, m27_1994, m27_1995, m27_1996,
                // m27_1997, m27_1998, m27_1999, m27_2000, m27_2001, m27_2002, 
                // m27_2003, m27_2004, m27_2005, m27_2006, m27_2007, m27_2008, 
                // m27_2009, m27_2010, m27_2011, m27_2012, m27_2013, m27_2014, 
                // m27_2015,  m27_2016, m27_2017, m27_2018, m27_2019, m27_2020,
                 m27_2021, m27_2022, m27_2023,m27_2024,
               
                // m15_1985, m15_1986, m15_1987, m15_1988, m15_1989, m15_1990,
                // m15_1991, m15_1992, m15_1993, m15_1994, m15_1995, m15_1996,
                // m15_1997, m15_1998 ,m15_1999, m15_2000, m15_2001, m15_2002,
                // m15_2003 ,m15_2004 ,m15_2005, m15_2006, m15_2007, m15_2008,
                // m15_2009, m15_2010, m15_2011, m15_2012, m15_2013, m15_2014,
                // m15_2015, m15_2016, m15_2017, m15_2018, m15_2019, m15_2020,
                 m15_2021, m15_2022, m15_2023, m15_2024
      
      
      
      ],  // El Numero de Muestras no estables es el total de pixeles que interceptan con el mosaico (no se hace sorteo)
  },
  exclusionRangoAnios: [exclusion_2015_2021],
  classificationArea : {   // Para Incluir o exluir el Area de clasificacion con el Buffer 
        inclusion: inclusion,
        exclusion: exclusion,
      shapefile : {
        useshp: false,   // Usar geometrias ya creadas en pasos posteriores usado para ciclo2
        col: 'COLECCION1', // COLECCION1, COLECCION2
        step: 'step3',  // 'step2', 'step3'
        shpVersion: '1',
             }
  }
};
// featureSpace
var featureSpace = [
    // top 40 
'gli_max',
'ndsi_median',
'blue_median',
'green_median',
'green_min',
'nir_dry',
'swir1_wet',
'ndvi_dry',
'swir1_wet_qmo',
'ndwi_mcfeeters_median',
'nuaci_median',
'ndvi_median',
'altitude',
'green_wet_qmo',
'ndsi_min',
'nir_median',
'mndwi_median',
'gli_min',
'evi2_dry',
'evi2_median',
'swir1_min',
'gli_dry',
'savi_median',
'gli_median',
'mndwi_dry',
];

var Pastos = function(param){
  
  this.param = param;
  
  this.inputs = {
    _regions : 'projects/mapbiomas-colombia/assets/DATOS_AUXILIARES/VECTORES/PASTOS/RegClass_pastos_2025_ciclo2',
    samples: 'projects/mapbiomas-colombia/assets/LULC/COLECCION3/TRANSVERSALES/PASTOS/STEP_02/',
    result: 'projects/mapbiomas-colombia/assets/LULC/COLECCION3/TRANSVERSALES/PASTOS/clasificacion-ciclo2/',
    years: [
      1985, 1986, 
      //1987, 1988, 
      // 1989, 1990, 1991, 1992, 
      // 1993, 1994, 1995, 1996, 
      // 1997, 1998, 1999, 2000, 
      // 2001, 2002, 2003, 2004, 
      // 2005, 2006, 2007, 2008, 
      // 2009, 2010, 2011, 2012, 
      // 2013, 2014, 2015, 2016, 
      // 2017, 2018, 2019,
      2020,2021,2022, 2023, 2024,
      2025
    ],
    palette: require('users/mapbiomas/modules:Palettes.js').get('classification2')
  };
  
  this.init = function(param){
    
    // Set satellite as default view
    Map.setOptions({
      mapTypeId: 'SATELLITE'
    });
    
    // Inputs and parms
    var _this = this;
    var regionId = param.regionId;
    var regionAsset = _this.inputs._regions;
    var country = param.country;
    var thesGSW = param.GlobalSurfaceWater
    var assetclassArea = _this.inputs._clasificacionArea;
    
    
    var additionalSamples = param.additionalSamples;
    
    var variables = featureSpace;
    var trees = param.trees;
    var _print = param._print;
    var version_input = param.inputVersionSample.toString();
    var version_out = param.outVersionClass.toString();
    var palette = _this.inputs.palette;
    
    var samplesPath = _this.inputs.samples;
    var assetMosaics = _this.inputs.mosaics;
    var years = _this.inputs.years;
    var outputPath = _this.inputs.result;
    
    var exclusionAreas = param.exclusionRangoAnios 
    // Region
    var region = _this._getRegion(regionAsset, regionId);
    var regionMask = region.rasterMask;
    var regionLayer = region.vector;
    print(regionLayer)
    Map.addLayer(regionLayer,{}, 'region',false)
    
    var integracion_pastos = 'projects/mapbiomas-colombia/assets/LULC/COLECCION3/TRANSVERSALES/PASTOS/Integracionpastos-1'
    integracion_pastos = ee.Image(integracion_pastos)
                            .eq(15)
                            .selfMask()
    // Mosaics
      //// SE CARGAN LOS MOSAICOS 
    var paths_col3 = require('users/kahuertas/mapbiomas-colombia:mapbiomas-colombia/collection-3/modules/CollectionDirectories.js').paths;
    var integrate_col2 = ee.Image(paths_col3.integrate_col2)
    var urbana_col2 = integrate_col2.eq(24)
    var herbazal_col2 = integrate_col2.eq(12)
    var ofnf_col2 = integrate_col2.eq(13)
    
    var mosaicCollections = paths_col3.mosaics_col.map(function(path){
      return ee.ImageCollection(path)
    })
    var mosaicCollections = mosaicCollections[0]
                            .merge(mosaicCollections[1])
                            .merge(mosaicCollections[2])
                            .merge(mosaicCollections[3])
                            .filter(ee.Filter.eq('country','COLOMBIA'))
                            
    var mosaic = this.getMosaic(paths_col3, mosaicCollections, regionLayer);
    
    print(mosaic.size())
    

    //print('assetclassArea',assetclassArea)
    var classArea = regionMask
    //var classArea = ee.Image(assetclassArea).updateMask(regionMask)
    classArea = _this.inclus_exclu(classArea, param.classificationArea.inclusion, param.classificationArea.exclusion);
    
    if(param.classificationArea.shapefile.useshp){
      var inclusionSHP = ee.FeatureCollection(AssetSHPIncluExclu).filter(ee.Filter.eq('type', 'inclusion'));
      var exclusionSHP = ee.FeatureCollection(AssetSHPIncluExclu).filter(ee.Filter.eq('type', 'exclusion'));
      classArea = _this.inclus_exclu(classArea, inclusionSHP, exclusionSHP);
      Map.addLayer(inclusionSHP,{},'inclusionSHP',false)
      Map.addLayer(exclusionSHP,{},'exclusionSHP',false)
    }
     var fixOverLap = function(fea){
          return fea.union(fea)
        }
    
    /// exclusion por años
    if(exclusionAreas && exclusionAreas.length > 0 ) {
      exclusionAreas = exclusionAreas.map(fixOverLap)
      var allExclusionAreas = ee.FeatureCollection(exclusionAreas)//.merge(exclusion_table);;
        //.map(function(item) { return item.set('version', 1) });
      
      var exclusionStartingMask = allExclusionAreas
        .reduceToImage(['t0'], ee.Reducer.min())
        .clipToBoundsAndScale({
          geometry: allExclusionAreas.geometry(),
          scale: 30
        });
        
      var exclusionFinishMask = allExclusionAreas
        .reduceToImage(['t1'], ee.Reducer.max())
        .clipToBoundsAndScale({
          geometry: allExclusionAreas.geometry(),
          scale: 30
        });
    }
    //classArea = _this.inclus_exclu(classArea, param.classificationArea.inclusion, param.classificationArea.exclusion);
    var start_samples = param.samples_start_end[0]
    var end_samples = param.samples_start_end[1]
    // All-years training polygons
    var samplesAsset = 'samples-'+ country + '-PASTOS-CICLO-2-'+ regionId + '-' + start_samples + '-' + end_samples + '-p03-' + param.inputVersionSample
    var trainingSamples = ee.FeatureCollection(samplesPath + samplesAsset);
    print('trainingSamples',trainingSamples.limit(100))
    
    // Define classifier
    var classifier = ee.Classifier.smileRandomForest({
        numberOfTrees: trees, 
        variablesPerSplit: 1
    });
    
    // Terrain
    var dem = ee.Image('JAXA/ALOS/AW3D30_V1_1').select("AVE");  
    var slope = ee.Terrain.slope(dem).rename('slope');
    var slppost = ee.Image('projects/mapbiomas-raisg/MOSAICOS/slppost2_30_v1').rename('slppost')
    var shadeMask2 = ee.Image("projects/mapbiomas-raisg/MOSAICOS/shademask2_v1").rename('shade_mask2')
    var water = ee.Image("JRC/GSW1_2/GlobalSurfaceWater")
              .select('occurrence')
              .gte(thesGSW)
    
    var classifiedImage = ee.Image().byte();
    
     var geom = ee.FeatureCollection(
        regionLayer.geometry().bounds()
      )
      .map(function(item) {
        return item.set('version', 1);
      })
      .reduceToImage(['version'], ee.Reducer.first());
    
      // merges all polygons
    var regionsNoStableSample = ee.FeatureCollection(param.additionalSamplesNoStable.polygons).flatten()
    var yearst0 = regionsNoStableSample.aggregate_min('t0').getInfo();
    var yearst1 = regionsNoStableSample.aggregate_max('t1').getInfo();
    
    var nicfi = ee.ImageCollection('projects/planet-nicfi/assets/basemaps/americas');
    var dataset_hansen = ee.Image("UMD/hansen/global_forest_change_2023_v1_11")
    // Iterate by years
    years.forEach(function(year) {
      
      // Mosaics
      var yearMosaic = mosaic.filter(ee.Filter.eq('year', year))
                            .filterBounds(regionLayer)
                            .median()
                            .addBands(dem.rename('elevation'))
                            .addBands(slope)
                            .addBands(slppost)
                            .addBands(shadeMask2)
                            .updateMask(regionMask);
                            
       
      var yearMosaicSel = yearMosaic.select(featureSpace)
      
      yearMosaicSel = yearMosaicSel.updateMask(yearMosaicSel.select('blue_median'))//.updateMask(classArea);
      
      

        
      // Samples
      var yearSamples = trainingSamples.filterMetadata('year', 'equals', year)
        .map(function(feature){
          return _this.removeProperty(feature, 'year');
        });
        
      // Here we put additional samples
      if(additionalSamples.polygons.length > 0){
        
        var insidePolygons = ee.FeatureCollection(additionalSamples.polygons)
          .flatten()
          .reduceToImage(['id'], ee.Reducer.first());
        
        var outsidePolygons = insidePolygons.mask().eq(0).selfMask();
        outsidePolygons = geom.updateMask(outsidePolygons);
  
        
        var outsideVector = outsidePolygons.reduceToVectors({
          reducer: ee.Reducer.countEvery(),
          geometry: regionLayer.geometry().bounds(),
          scale: 30,
          maxPixels: 1e13
        });
  
        
        var newSamples = _this.resampleCover(yearMosaicSel, additionalSamples);
        
        
        yearSamples = yearSamples.filterBounds(outsideVector)
                                 .merge(newSamples);
      }
      
      // Here we put additional samples no stable
      if(param.additionalSamplesNoStable.polygons.length > 0 & year >= yearst0 & year <= yearst1){
         // filter by user defined region "userRegion" if exists
        var PolygonsYear = regionsNoStableSample
                              .filterBounds(regionLayer)
                              .filter(ee.Filter.and(ee.Filter.lte('t0', year), 
                                                    ee.Filter.gte('t1', year)
                              ));
                              
        var newNoStableSamples =  yearMosaicSel.sampleRegions(PolygonsYear, ['reference'], 30, null, 4)
        
        print(year)
        // Map.addLayer(newNoStableSamples,{},'addNssample',false)
        print(newNoStableSamples.aggregate_histogram('reference'))
        yearSamples = yearSamples.merge(newNoStableSamples);
      } 
      
      // Classification
      var classified = _this.classifyRandomForests(
        yearMosaicSel, classifier, yearSamples
      );
      
      var name = 'classification_' + year.toString();
      var name_col2 = (year == 2024 || year == 2025) ? 'classification_2023' : 'classification_'+ year.toString() 
      
      if(exclusionAreas && exclusionAreas.length > 0 ){
        classified = classified.where(exclusionStartingMask.lte(year).and(exclusionFinishMask.gte(year)), 27);
      }
      
      classified = classified.where(urbana_col2.select(name_col2),27)
      
      if(param.mascara_id_12_13){
        classified = classified.where(herbazal_col2.select(name_col2),27)
        classified = classified.where(ofnf_col2.select(name_col2),27)
      }


      classifiedImage = classifiedImage.addBands(classified.rename(name));
      
      if(param.yearsPreview.indexOf(year) > -1) {
      Map.addLayer(yearMosaic, {
          bands: ['swir1_median', 'nir_median', 'red_median'],
          gain: [0.08, 0.06, 0.2]
        }, 
        'MosaicGreen ' + year, 
        false
      )
      
      Map.addLayer(
        yearMosaic,
        {
          bands: ['nir_median', 'swir1_median', 'red_median'],
          gain: [0.06, 0.08, 0.2]
        },
        'MosaicRed ' + year, false
      );
      // if(year>2015){
      //     var basemap= nicfi.filter(ee.Filter.date(year+'-01-01', year+'-12-31')).median().clipToCollection(regionLayer);
      //     var vis = {"bands":["R","G","B"],"min":94,"max":1150,"gamma":0.74};
      //     // Map.addLayer(basemap, vis, "NICFI "+year, false);
      // }
      if(year>2000 & year<2024 ){
        var str_year = ee.Number.parse(year.toString().slice(2))
        //print('str_year',str_year.slice(2))
        Map.addLayer(dataset_hansen.select('lossyear').eq(str_year).selfMask().updateMask(regionMask),
        {min:0,max:1,palette:['#ff4d4d']},'deforestacion hansen'+' '+year,false);
      }
      
      var classified_check = classified.eq(15).selfMask().multiply(15)
      
      Map.addLayer(integracion_pastos.select(name), {
          palette: 'red'
        }, 
        'CLASIFICACION CICLO 1-' + year, 
        false
      );
      // Display and exports
      Map.addLayer(classified_check.rename(name).updateMask(classArea), {
          palette: 'purple'
        }, 
        'CLASIFICACION CICLO 2-' + year, 
        false
      );
        
      }

      
      

      
      
    });
    // Export image to asset
    var siteName = country +'-PASTOS-CICLO-2-'+regionId + '-' + version_out

    classifiedImage = classifiedImage.slice(1).updateMask(classArea).byte()
      .set({
        region: regionId,
        country: country,
        metodo: 'Random forest',
        version: version_out
      });
      
    if(_print) print(classifiedImage);

    Export.image.toAsset({
      image: classifiedImage,
      description: siteName,
      assetId: outputPath + siteName,
      region: regionLayer.geometry().bounds(),
      scale: 30,
      maxPixels: 1e13,
      pyramidingPolicy: {'.default': 'mode'},
    });
    
  };
  
  /**
 * Inclu exclu
 */
  this.inclus_exclu = function(capa, inclu, exclu){
             var inclusionRegions=  ee.FeatureCollection(inclu).reduceToImage(['value'], ee.Reducer.first())
             inclusionRegions =     inclusionRegions.clipToBoundsAndScale({geometry: ee.FeatureCollection(inclu).geometry(),scale: 30 })
                                    .eq(1)
             var exclusionRegions=  ee.FeatureCollection(exclu).reduceToImage(['value'], ee.Reducer.first())
             exclusionRegions =     exclusionRegions.clipToBoundsAndScale({geometry: ee.FeatureCollection(exclu).geometry(),scale: 30 })
                                    .eq(1)
             capa = capa.where(exclusionRegions.eq(1), 0).selfMask()        
             capa = ee.Image(0).where(capa.eq(1), 1)
                               .where(inclusionRegions.eq(1), 1).selfMask()
                               
      return capa
    };
    
    /**
   * Function for taking additional samples
   */
  this.resampleCover = function(mosaic, additionalSamples) {
    
    var polygons = additionalSamples.polygons,
        classIds = additionalSamples.classes,
        points = additionalSamples.points,
        newSamples = [];
    
    polygons.forEach(function(polygon, i) {
      
      var newSample = mosaic.sample({
        numPixels: points[ i ],
        region: polygon,
        scale: 30,
        projection: 'EPSG:4326',
        seed: 1,
        geometries: true,
        tileScale:param.tileScale
      })
      .map(function(item) { return item.set('reference', classIds[ i ]) });
      
      newSamples.push(newSample);
  
    });
    
    return ee.FeatureCollection(newSamples).flatten();
  
  };

  /**
   * Get mosaics
   * Get mosaics from collection3 asset. Then compute
   */
  this.getMosaic = function(rutas,mosaicCollections, SelRegion) {
  // Importar datos de altitud
      var altitude = ee.Image('JAXA/ALOS/AW3D30_V1_1')
    .select('AVE')
    .rename('altitude');
      
  var slope = ee.Terrain.slope(altitude).int8()
    .rename('slope');
  
  var region_mosaics = ee.FeatureCollection(rutas.regiones_mosaicos)
  
  var mosaics_filtered = mosaicCollections
                              .filterBounds(SelRegion)
                              .map(function(img){
                                return img.clip(region_mosaics.filter(ee.Filter.eq('id_region',img.get('region_code'))))
                                        .clip(SelRegion)
                                        .addBands([altitude])
                              })
                              //.filter(ee.Filter.eq('region_code', Number(mosaicRegion)))
                              
  return mosaics_filtered
  };

  /**
 * Función para generar region de interés (ROI) con base en
 * las región de clasificación o una grilla millonésima contenida en ella
 */
  this._getRegion = function(regionPath, regionIds){
  
    var setVersion = function(item) { return item.set('version', 1) };
    
    var region = ee.FeatureCollection(regionPath)
                   .filter(ee.Filter.eq('id_regionc', regionIds));
    
    var regionMask = region
      .map(setVersion)
      .reduceToImage(['version'], ee.Reducer.first());
      
    return {
      vector: region,
      rasterMask: regionMask
    };
  
 };
  
  /**
   * RandomForests classifier
   */
  this.classifyRandomForests = function(mosaic, classifier, samples) {

    var bands = mosaic.bandNames();
    
    var nBands = bands.size();
    
    var points = samples.size();
    
    var nClassSamples = samples
      .reduceColumns(ee.Reducer.toList(), ['reference'])
      .get('list');
      
      
    nClassSamples = ee.List(nClassSamples)
      .reduce(ee.Reducer.countDistinct());
    
    
    var _classifier = ee.Classifier(
      ee.Algorithms.If(
        ee.Algorithms.IsEqual(nBands, 0),
        null, 
        ee.Algorithms.If(
          ee.Algorithms.IsEqual(nClassSamples, 1),
          null,
          classifier.train(samples, 'reference', bands)
        )
      )
    );

    var classified = ee.Image(
      ee.Algorithms.If(
        ee.Algorithms.IsEqual(points, 0),
        ee.Image().rename('classification'),
        ee.Algorithms.If(
          ee.Algorithms.IsEqual(nBands, 0),
          ee.Image().rename('classification'),
          ee.Algorithms.If(
            ee.Algorithms.IsEqual(nClassSamples, 1),
            ee.Image().rename('classification'),
            mosaic.classify(_classifier)
          )
        )
      )
    ).unmask(27).toByte();
    

    classified = classified
      .where(classified.neq(15), 27)
      .where(classified.eq(15), 15);

    
    return classified;
    
  };
  

  /**
   * utils methods
   */
  this.setVersion = function(item){ return item.set('version', 1) };
  
  
  
  this.removeProperty = function(feature, property) {
    var properties = feature.propertyNames();
    var selectProperties = properties.filter(ee.Filter.neq('item', property));
    return feature.select(selectProperties);
  };
  

  
  return this.init(param);
  
};




var Pastos = new Pastos(param);


// Módulo de Capas de Apoyo. 

// var CultivosSINCHI = ee.FeatureCollection('projects/mapbiomas-raisg/DATOS_AUXILIARES/VECTORES/COLOMBIA/CultivosSINCHI2022').filterBounds(param.reg)
// Map.addLayer(CultivosSINCHI, {color:'fffe61',fillColor: '77942E'} , "CultivosSINCHI",false);

// var BosquesSINCHI = ee.FeatureCollection('projects/mapbiomas-raisg/DATOS_AUXILIARES/VECTORES/COLOMBIA/BosqueSINCHI2022').filterBounds(param.reg)
// Map.addLayer(BosquesSINCHI, {color:'00a91c',fillColor: '77942E'} , "BosqueSINCHI",false);

//var PastosSINCHI2023 = ee.FeatureCollection('projects/ee-mapmiomasorinoquia/assets/DATOS_AUXILIARES_PASTOS/PASTOS_SINCHI_2023').filterBounds(regionLayer)
//Map.addLayer(PastosSINCHI2023, {color:'4dff6a',fillColor: '77942E'} , "PastosSINCHI2023",false);



// var Plantaciones = ee.FeatureCollection('projects/mapbiomas-raisg/DATOS_AUXILIARES/VECTORES/COLOMBIA/PlantacionesForestales2020').filterBounds(param.reg)
// Map.addLayer(Plantaciones, {color:'lightgreen',fillColor: '77942E'} , "Plantaciones",false);

// var Palma = ee.FeatureCollection("users/kahuertas/PalmaAceiteColombia2018").filterBounds(param.reg)
// Map.addLayer(Palma, {color: 'blue'},'Palma de Aceite',false);

// var Coca2021 = ee.FeatureCollection("projects/mapbiomaspacificodos/assets/Grillas_1k_coca_2021").filterBounds(param.reg)
// Map.addLayer(Coca2021, {color:'Khaki',fillColor: '77942E'} , "Coca año 2021",false);