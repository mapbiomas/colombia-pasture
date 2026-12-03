/**
 * ==============================================================================
 * MAPBIOMAS COLOMBIA - COLLECTION 3 - CROSS-CUTTING: PASTURE
 * STEP 04: FREQUENCY FILTER (CLASS 27)
 * ==============================================================================
 * @version       1.0
 * @update        December 2026
 * @attribution   MapBiomas Colombia (Fundacion Gaia Amazonas)
 * @description   Applies a frequency filter to stabilize Class 27 across the time
 *                series. Supports year exclusions, spatial area restrictions and
 *                polygon-based class remapping.
 * @inputs        - Classification image (clasificacion-ciclo2/ or clasificacion-ciclo2-ft/)
 *                - Region vector (RegClass_pastos_2025_ciclo2)
 *                - Mosaic ImageCollections (mosaics_col)
 * @outputs       - Earth Engine Asset: filtered classification image
 *                  saved to PASTOS/clasificacion-ciclo2-ft/
 * ==============================================================================
 */

var param = {
  regionId: 30112,
  inputVersion: '24',
  outputVersion: '27',
  country: 'COLOMBIA',
  year: 2010,
  inputCollection: 'clasificacion-ciclo2-ft', // clasificacion-ft
  outputCollection: 'clasificacion-ciclo2-ft',

//Se anexan solamente los años en los cuáles no se desea ejecutar el filtro. Vacio significa que se ejecuta en toda la serie
  excludeYears: [
    
  ],
  
  
//Inclusión de polígonos para Remap, funciona para id 27 y 11
  remaps: [
    remap_to_27
  ],
  

  applyArea: apply_area,
  
// Frecuencia de la presencia de la clase. Puede oscilar entre 1 y 100, donde 1 es la existencia de un sólo pixel 
// de la clase en la serie, y 100 significa que la clase se encuentra en todos los años de la serie

  majorityPercent: 70,
};

// params
var regionId = param.regionId;
var mosaicRegion = param.mosaicRegion;
var country = param.country;
var cover = param.cover;
var year = param.year;
var coverPercent = param.coverPercent;
var majorityPercent = param.majorityPercent;
var inputCollection = param.inputCollection;
var outputCollection = param.outputCollection;
var inputVersion = param.inputVersion;
var outputVersion = param.outputVersion;
var excludeYears = param.excludeYears;
var remap = param.remaps;
var applyArea = param.applyArea || null;
var classId = 27;
var majorityPercent = param.majorityPercent;
var t0 = 1985;
var t1 = 2025;


/**
 * Imports
 */

// colors
var paths =require('users/kahuertas/mapbiomas-colombia:mapbiomas-colombia/collection-3/modules/CollectionDirectories.js').paths;
var palette = require('users/raisgmb01/projects-mapbiomas:mapbiomas-colombia/collection-5/modules/Palettes.js').get('ColombiaCol1');

// regions
var regionsLayer =  ee.FeatureCollection('projects/mapbiomas-colombia/assets/DATOS_AUXILIARES/VECTORES/PASTOS/RegClass_pastos_2025_ciclo2')
                  .filterMetadata("id_regionc","equals",param.regionId)
                  .map(function(item) { return item.set('version', 1) });

var regionsRaster = regionsLayer
  .reduceToImage(['version'], ee.Reducer.first());


var path = 'projects/mapbiomas-colombia/assets/LULC/COLECCION3/TRANSVERSALES/PASTOS';


// input collection
var fileName = 'PASTOS-'+country+ '-' +regionId;   // nombre de salida

// input collection
var fullRegion = 'COLOMBIA-PASTOS-CICLO-2-'+ regionId+ '-' + inputVersion ;

if(inputCollection=='clasificacion-ciclo2-ft'){
  
  fullRegion = 'PASTOS-'+ country+'-'+regionId+ '-' + inputVersion ;
  
}

var inputDir = 'projects/mapbiomas-colombia/assets/LULC/COLECCION3/TRANSVERSALES/PASTOS/' + inputCollection;
var classification = ee.Image(inputDir+'/'+fullRegion);

var image = classification;



// mosaics
//// SE CARGAN LOS MOSAICOS
var mosaicCollections = paths.mosaics_col.map(function(path){
return ee.ImageCollection(path)
})


var mosaicCollections = mosaicCollections[0]
                      .merge(mosaicCollections[1])
                      .merge(mosaicCollections[2])
                      .merge(mosaicCollections[3])
                      .filter(ee.Filter.eq('country','COLOMBIA'))

var mosaics = getMosaic(paths, mosaicCollections, regionsLayer)
                    .select(['swir1_median', 'nir_median', 'red_median']);


var years = [
  1985, 1986, 1987, 1988, 1989, 1990, 1991, 1992, 1993, 1994, 1995, 1996, 
  1997, 1998, 1999, 2000, 2001, 2002, 2003, 2004, 2005, 2006, 2007, 2008, 
  2009, 2010, 2011, 2012, 2013, 2014, 2015, 2016, 2017, 2018, 2019, 2020,
  2021, 2022, 2023, 2024, 2025
];

var mosaic =  mosaics
      .filterMetadata('year', 'equals', year);

/**
 * Setup masked bands to original image
 */
var bandnameReg = image.bandNames();
var bands = bandnameReg.getInfo();
var classif = ee.Image(0);

var bandNames = ee.List(
  years.map(function (year) {
    return 'classification_' + String(year);
  })
);

if(bands[0] === 'constant') bands = bands.slice(1);

bands.forEach(
  function (bandName) {
    var year = parseInt(bandName.split('_')[1], 10);
    
    var nodata = ee.Image(27);
    

    
    var mosaicBand = mosaic
      .select('swir1_median')
      .mosaic()
      .updateMask(regionsRaster);
    
    if(inputVersion === 1) nodata = nodata.updateMask(mosaicBand);

    var newImage = ee.Image(0)
      .updateMask(regionsRaster)
      .where(nodata.eq(27), 27)
      .where(
        image.select(bandName).eq(classId), classId
      );
    
    var band0 = newImage.updateMask(newImage.unmask().neq(0));

    classif = classif.addBands(band0.rename(bandName));
  }
);

image = classif.select(bandnameReg);


// generate a histogram dictionary of [bandNames, image.bandNames()]
var bandsOccurrence = ee.Dictionary(
    bandNames.cat(image.bandNames()).reduce(ee.Reducer.frequencyHistogram())
);


// insert a masked band 
var bandsDictionary = bandsOccurrence
  .map( function (key, value) {
    return ee.Image(
      ee.Algorithms.If(
        ee.Number(value).eq(2),
        image.select([key]).byte(),
        ee.Image().rename([key]).byte().updateMask(image.select(0))
      )
  )}
);

// convert dictionary to image
var imageAllBands = ee.Image(
  bandNames.iterate(
    function (band, image) {
      return ee.Image(image).addBands(bandsDictionary.get(ee.String(band)));
    },
    ee.Image().select()
  )
);



var frequencyFilter = function(inputImage){
  var bands = inputImage.bandNames();
  var mainImage = inputImage;
  
  if(excludeYears && excludeYears.length > 0) {
    var excludedBands = excludeYears.map(function(yr) {
      return 'classification_' + yr;
    });
    
    bands = bands.removeAll(excludedBands);
    inputImage = inputImage.select(bands);
    print('EXCLUDED YEARS: ', excludeYears.join(', '));
  }
    
  
  // Get frequency percent
  var usedBands = bands.size().getInfo();
  
  var frequency = inputImage.eq(classId)
    .reduce('sum')
    .divide(bands.size())
    .multiply(100);

  // Frequency image based on freq > majorityPercent 
  var frequencyMap = ee.Image(0).where(frequency.gt(majorityPercent), classId);
  frequencyMap = frequencyMap.updateMask(frequencyMap.neq(0));
  
  
  // apply frequency mask over the multiband input image
  var filtered = inputImage.where(frequencyMap, frequencyMap);
  
  if(excludeYears && excludeYears.length > 0) {
    filtered = filtered
      .addBands(mainImage.select(excludedBands))
      .select(mainImage.bandNames());
  }
  
  
  // Display frequency image
  // Map.addLayer(
  //   frequency,
  //   {
  //     min: 0,
  //     max: 100,
  //     palette: 'dadada,ff6f2b,97cbff,3590ff,230aff'
  //   },
  //   'FREQUENCY (' + usedBands + ' bands)',
  //   false
  // );
  
  return filtered;
};



// implementation
var inputImage = imageAllBands;

var filtered, original;
if(inputVersion === 1) {
  filtered = frequencyFilter(inputImage);
  original = inputImage;
}
else {
  filtered = frequencyFilter(classification);
  original = classification;
}

filtered = inputImage
  .select(bandNames)
  .where(inputImage.gte(1), filtered);




// Setting up the unique area to apply, if declared
if(applyArea) {
  var applyImage = applyArea
    .map(function(item) { return item.set('id', 1) })
    .reduceToImage(['id'], ee.Reducer.first())
    .clipToBoundsAndScale({
      geometry: apply_area.geometry(),
      scale: 30
    });
    
  var noApplyImage = ee.Image(0)
    .where(applyImage.unmask().eq(1), 1)
    .eq(0)
    .selfMask();
    
  var noAppliedArea = original.updateMask(noApplyImage);
  filtered = filtered.blend(noAppliedArea);
}



// Remap by geometries
if(remap && remap.length > 0) {
  var bands = filtered.bandNames();

  var remaped = bands.map(function(band) {
    var year_band =  ee.Number(ee.String(band).slice(-4))
    
    var selected = filtered.select([band]);
    // return remapWithPolygons(selected, remap).rename([band]);
    return remapWithPolygons(selected, remap, year_band).rename([band]);
  });
  
  filtered = ee.ImageCollection(remaped)
    .toBands()
    .rename(bands);
}



/**
 * Visualizations
 */
Map.setOptions('SATELLITE');

var vis = {
  'bands': ['classification_' + year],
  'min': 0,
  'max': 75,
  'palette': palette,
  'format': 'png'
};


            
var rgbvariables = ['swir1_median', 'nir_median', 'red_median']

var mosaics = mosaics
                    .filterMetadata("country","equals","COLOMBIA")

  Map.addLayer(
    mosaics
      .filterMetadata('year', 'equals', year)
      .mosaic()
      .updateMask(regionsRaster), 
      {bands: ['swir1_median', 'nir_median', 'red_median'],
        gain: [0.08, 0.06, 0.2]},
    'Mosaico-' + year, false
  );


Map.addLayer(
  original.unmask(27).updateMask(regionsRaster),
  vis,
  'Clas Original ' + year,
  false
);

Map.addLayer(
  filtered,
  vis,
  'Clas Filtrada ' + year
);

Map.addLayer(
  regionsLayer.style({
      "color": "ffffff",
      "fillColor": "ff000000"
  }),
  {},
  'EXPORT REGION'
);




/**
 * Export images to asset
 */
var outputAsset = path + '/' + outputCollection + '/';
var imageName = fileName + '-' + outputVersion;

filtered = filtered.select(bandNames)
  .set({
    code_region: regionId,
    pais: country,
    version: outputVersion,
    descripcion: 'filtro de frecuencias',
    cover: cover
  });
  
print('INPUT: ' + fullRegion, classification);
print('OUTPUT: ' + imageName, filtered);

Export.image.toAsset({
  image: filtered,
  description: imageName,
  assetId:  outputAsset + imageName,
  pyramidingPolicy: { '.default': 'mode' },
  region: regionsLayer.geometry().bounds(),
  scale: 30,
  maxPixels: 1e13
});
















/**
 * Functions
 */
 
function FirstYearContinuityClass (year, previousImage2) {
  var currentImage = FirstYear_Select.select(ee.Number(year).subtract(t0));
  previousImage2 = ee.Image(previousImage2);

  var num = ee.Number(year).subtract(t0);
  currentImage = currentImage.where(previousImage2.select(num).eq(0), 0);
  
  return ee.Image(previousImage2).addBands(currentImage);
}


function LastYearContinuityClass (year, previousImage2) {
  var currentImage = LastYear_Select_rev.select(ee.Number(year).subtract(t0));
  previousImage2 = ee.Image(previousImage2);
  
  var num = ee.Number(year).subtract(t0);
  currentImage = currentImage.where(previousImage2.select(num).eq(0), 0);
  
  return ee.Image(previousImage2).addBands(currentImage);
}


/**
 * 
 * remapWithPolygons
 * @image
 * @polygons
 */
function remapWithPolygons(image, polygons, year) {
  year = ee.Number.parse(year)
  
  if(polygons.length > 0) {
    polygons.forEach(function( polygon ) {
      
      var excluded = polygon.map(function(layer){
        var area = image.clip( layer );
        
      var years = ee.String(layer.get('years'))
                      .split(',')
                      .map(function(item) { return ee.Number.parse(item) });
                      
        var from = ee.String(layer.get('from'))
          .split(',')
          .map(function(item) { return ee.Number.parse(item) });
          
        var to = ee.String(layer.get('to'))
          .split(',')
          .map(function(item){ return ee.Number.parse(item) });
          
            area = ee.Algorithms.If(years.contains(year),
                area.remap(from, to)
                .clipToBoundsAndScale({
                  geometry: layer.geometry(),
                  scale: 30
                }),
                area)
        return area
        // return area.remap(from, to)
        //   .clipToBoundsAndScale({
        //     geometry: layer.geometry(),
        //     scale: 30
        //   });
      });
        
      excluded = ee.ImageCollection(excluded).mosaic()
      image = excluded.unmask(image).rename('classification');
      image = image.mask(image.neq(0));
    });
  }
  else image = image;

  return image;
  
}

function getMosaic(paths,mosaicCollections, SelRegion) {
  // Importar datos de altitud
      var altitude = ee.Image('JAXA/ALOS/AW3D30_V1_1')
    .select('AVE')
    .rename('altitude');
      
  var slope = ee.Terrain.slope(altitude).int8()
    .rename('slope');
  
  var region_mosaics = ee.FeatureCollection(paths.regiones_mosaicos)
  
  print(mosaicCollections)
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
