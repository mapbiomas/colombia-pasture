/**
 * ==============================================================================
 * MAPBIOMAS COLOMBIA - COLLECTION 3 - CROSS-CUTTING: PASTURE
 * STEP 04: GAP-FILL FILTER
 * ==============================================================================
 * @version       1.0
 * @update        December 2026
 * @attribution   MapBiomas Colombia (Fundacion Gaia Amazonas)
 * @description   Fills the masked pixels of the classification time series with the
 *                nearest valid year (cycle 2).
 * @inputs        - Classification image (clasificacion-ciclo2/ or clasificacion-ciclo2-ft/)
 *                - Region vector (RegClass_pastos_2025_ciclo2)
 *                - Mosaic ImageCollections (mosaics_col)
 * @outputs       - Earth Engine Asset: filtered classification image
 *                  saved to PASTOS/clasificacion-ciclo2-ft/
 * ==============================================================================
 */

var param = {
  regionId:  30112,   // Región de mosaico 303,304
  country: 'COLOMBIA',
  inputCollection: 'clasificacion-ciclo2',  // Sólo 'clasificacion-ciclo2' 'clasificacion-ciclo2-ft'
  year: 2024,                           // Año de visualización
  inputVersion: '1',                      // Versión de entrada
  outputVersion: '23'                     // Versión de salida
};

// params
var regionId = param.regionId;
var mosaicRegion = param.mosaicRegion;
var country = param.country;
var cover = param.cover;
var year = param.year;
var inputCollection = param.inputCollection;
var inputVersion = param.inputVersion;
var outputVersion = param.outputVersion;



/**
 * Imports
 */
var years      = [
    1985, 1986, 1987, 1988, 1989, 
    1990, 1991, 1992, 1993, 1994, 
    1995, 1996, 1997, 1998, 1999, 
    2000, 2001, 2002, 2003, 2004, 
    2005, 2006, 2007, 2008, 2009, 
    2010, 2011, 2012, 2013, 2014, 
    2015, 2016, 2017, 2018, 2019, 
    2020, 2021, 2022, 2023, 2024,
    2025
];

var paths =require('users/kahuertas/mapbiomas-colombia:mapbiomas-colombia/collection-3/modules/CollectionDirectories.js').paths;
var palette = require('users/raisgmb01/projects-mapbiomas:mapbiomas-colombia/collection-5/modules/Palettes.js').get('ColombiaCol1');

// colors
// var palette = require('users/mapbiomas/modules:Palettes.js').get('classification2');
// palette[1] = palette[6];

// regions
var regionsLayer = ee.FeatureCollection('projects/mapbiomas-colombia/assets/DATOS_AUXILIARES/VECTORES/PASTOS/RegClass_pastos_2025_ciclo2')
  .filter(
    ee.Filter.eq('id_regionc', regionId)
  )
  .map(function(item) { return item.set('version', 1) });

var regionsRaster = regionsLayer
  .reduceToImage(['version'], ee.Reducer.first());
  
// Map.addLayer(regionsRaster)

var bandNames = years
  .map(function(year) { return 'classification_' + year });

// input collection
var fullRegion = 'COLOMBIA-PASTOS-CICLO-2-'+ regionId+ '-' + inputVersion ;

if(inputCollection=='clasificacion-ciclo2-ft'){
  
  fullRegion = 'PASTOS-'+ country+'-'+regionId+ '-' + inputVersion ;
  
}
//clasificacion-ciclo2-ft/PASTOS-COLOMBIA-30112-24


var inputDir = 'projects/mapbiomas-colombia/assets/LULC/COLECCION3/TRANSVERSALES/PASTOS/' + inputCollection;
var classification = ee.Image(inputDir+'/'+fullRegion);

print('clasificacion', classification)

print(classification.bandNames())

var bn = 
classification.bandNames().getInfo().length === 41;


print("bandNames",bandNames)
  
// classification = classification.select(bn, bandNames);


// mosaics
//// SE CARGAN LOS MOSAICOS 
var paths_col3 = require('users/raisgmb01/projects-mapbiomas:mapbiomas-colombia/collection-7/modules/CollectionDirectories.js').paths;

var mosaicCollections = paths_col3.mosaics_col.map(function(path){
return ee.ImageCollection(path)
})
var mosaicCollections = mosaicCollections[0]
                      .merge(mosaicCollections[1])
                      .merge(mosaicCollections[2])
                      .merge(mosaicCollections[3])
                      .filter(ee.Filter.eq('country','COLOMBIA'))

var mosaics = getMosaic(paths_col3, mosaicCollections, regionsLayer)
                        .select(['swir1_median', 'nir_median', 'red_median']);


/**
 * functions: applyGapFill
 */
var applyGapFill = function (image) {

  // apply the gap fill form t0 until tn
  var imageFilledt0tn = bandNames.slice(1)
    .iterate(
      function (bandName, previousImage) {

          var currentImage = image.select(ee.String(bandName));

          previousImage = ee.Image(previousImage);

          currentImage = currentImage.unmask(
              previousImage.select([0]));

          return currentImage.addBands(previousImage);

      }, ee.Image(image.select([bandNames.get(0)]))
    );

  imageFilledt0tn = ee.Image(imageFilledt0tn);

  // apply the gap fill form tn until t0
  var bandNamesReversed = bandNames.reverse();

  var imageFilledtnt0 = bandNamesReversed.slice(1)
    .iterate(
      function (bandName, previousImage) {

          var currentImage = imageFilledt0tn.select(ee.String(bandName));

          previousImage = ee.Image(previousImage);

          currentImage = currentImage.unmask(
              previousImage.select(previousImage.bandNames().length().subtract(1)));

          return previousImage.addBands(currentImage);

      }, ee.Image(imageFilledt0tn.select([bandNamesReversed.get(0)]))
    );

  imageFilledtnt0 = ee.Image(imageFilledtnt0).select(bandNames);

  return imageFilledtnt0;
};

var image = classification;





/**
 * Setup masked bands to original image
 */
var bandnameReg = image.bandNames();
var bands = bandnameReg.getInfo();
var classif = ee.Image(0);

var bandNames = ee.List(bandNames);


if(bands[0] === 'constant') bands = bands.slice(1);

bands.forEach(
  function (bandName) {
    var year = parseInt(bandName.split('_')[1], 10);
    var nodata = ee.Image(27);
    
    var mosaic =  mosaics
      .filterMetadata('year', 'equals', year);
    var mosaicBand = mosaic
      .select('swir1_median')
      .mosaic()
      .updateMask(regionsRaster);
    
    // Map.addLayer(mosaicBand,{},"mosaico"+year,false)
    nodata = nodata.updateMask(mosaicBand);

    var newImage = ee.Image(0)
      .updateMask(regionsRaster)
      .where(nodata.eq(27), 27)
      .where(
        image.select(bandName).eq(15), 15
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

// apply the gap fill
var imageFilled = applyGapFill(imageAllBands);






/**
 * visualizations
 */
Map.setOptions('SATELLITE');

var vis = {
  'bands': ['classification_' + year],
  'min': 0,
  'max': 75,
  'palette': palette,
  'format': 'png'
};

if(mosaics.size().getInfo() !== 0) {
  Map.addLayer(
    mosaics
      .filterMetadata('year', 'equals', year)
      .mosaic()
      .updateMask(regionsRaster), 
      {
        'bands': ['swir1_median', 'nir_median', 'red_median'],
        'gain': [0.08, 0.06, 0.08],
        'gamma': 0.65
      },
    'MOSAIC ' + year, false
  );
}

Map.addLayer(
  imageAllBands,
  vis,
  'ORIGINAL ' + year,
  false
);

Map.addLayer(
  imageFilled,
  vis,
  'GAP FILL ' + year,
  false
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
  
fullRegion = 'PASTOS-'+ country+'-'+regionId+ '-' + inputVersion ;  
  
var outputAsset = 'projects/mapbiomas-colombia/assets/LULC/COLECCION3/TRANSVERSALES/PASTOS/clasificacion-ciclo2-ft/';
var imageName = 'PASTOS-'+ country+'-'+regionId+ '-' + outputVersion;

imageFilled = imageFilled.select(bandNames)
  .set({
    code_region: regionId,
    pais: country,
    version: outputVersion.toString(),
    descripcion: 'gapfill',
    cover: cover
  });
  
print('INPUT: ' + fullRegion, classification);
print('OUTPUT: ' + imageName, imageFilled);

Export.image.toAsset({
  image: imageFilled,
  description: imageName,
  assetId:  outputAsset + imageName,
  pyramidingPolicy: { '.default': 'mode' },
  region: regionsLayer.geometry().bounds(),
  scale: 30,
  maxPixels: 1e13
});


var Titulo = ui.Label('Pastos CICLO 2 - ID 15 - GapFill - Región '+regionId, {
    stretch: 'horizontal',
    textAlign: 'center',
    fontWeight: 'bold',
    fontSize: '10 px'});
    
Map.add(Titulo);


function getMosaic(paths_col3, mosaicCollections, SelRegion) {
  // Importar datos de altitud
      var altitude = ee.Image('JAXA/ALOS/AW3D30_V1_1')
    .select('AVE')
    .rename('altitude');
      
  var slope = ee.Terrain.slope(altitude).int8()
    .rename('slope');
  
  var region_mosaics = ee.FeatureCollection(paths_col3.regiones_mosaicos)
  
  
  var mosaics_filtered = mosaicCollections
                              .filterBounds(SelRegion)
                              .map(function(img){
                                return img.clip(region_mosaics.filter(ee.Filter.eq('id_region',img.get('region_code'))))
                                        .clip(SelRegion)
                                        .addBands([altitude])
                              })
                              
  return mosaics_filtered
  };