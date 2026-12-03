/**
 * ==============================================================================
 * MAPBIOMAS COLOMBIA - COLLECTION 3 - CROSS-CUTTING: PASTURE
 * STEP 04: REMAP FILTER
 * ==============================================================================
 * @version       1.0
 * @update        December 2026
 * @attribution   MapBiomas Colombia (Fundacion Gaia Amazonas)
 * @description   Remaps pasture pixels (Class 15) to Class 27 inside reference polygons,
 *                for specific periods. Run before the other filters.
 * @inputs        - Classification image (clasificacion-ciclo2/ or clasificacion-ciclo2-ft/)
 *                - Region vector (RegClass_pastos_2025_ciclo2)
 *                - Reference polygons (sinchi_pastos_*)
 *                - Collection 2 integration image
 *                - Mosaic ImageCollections (mosaics_col)
 * @outputs       - Earth Engine Asset: filtered classification image
 *                  saved to PASTOS/clasificacion-ciclo2-ft/
 * ==============================================================================
 */

/// ACA SE PUEDEN CARGAR CAPAS ADICIONALES
/// PARA HACER REMAP A 27
var regionId = 30146


var regionesclass = 'projects/mapbiomas-colombia/assets/DATOS_AUXILIARES/VECTORES/PASTOS/RegClass_pastos_2025_ciclo2'
var regioes = ee.FeatureCollection(regionesclass)
                .filter(ee.Filter.eq("id_regionc",regionId));

var corine = ee.FeatureCollection("projects/ee-nome-projeto-c/assets/sinchi_pastos_30103")
                .filterBounds(regioes) 
var herb = corine.filter(ee.Filter.eq('codigo',314))
herb = herb.map(function(fea){
          return fea.set('periodo','1985,2025').set('remap','15,27').set('value',1)
        })
        
        

        
        
// var arb = ee.FeatureCollection("projects/ee-nome-projeto-c/assets/corine_30465");
// var objectids = [350150, 350220,352129,352120,352167];  
// arb = arb.filter(ee.Filter.inList('OBJECTID', objectids));
// arb = arb.map(function(fea){
//   return fea.set('periodo', '1985,2025').set('remap', '15,27);
// });





var param = {
    regionId: regionId,  //Region de Clasificacion
    pais: 'COLOMBIA', 
    year: [1996, 1997, 1998, 1999, 2022, 2023, 2024 ],  // Solo visualizacion
    version_input:24, // 
    version_output:25,// 
    remapGeometry: [ From_15_to_27_85_25_
    //palmaCorine
    ],
    clasesGnral :{
      12:[1985,2025], /// clase remap : fecha inicio, fecha fin 
      13:[2020,2025],
      6:[2020,2025],
      29:[2020,2025],
      68:[2020,2025],
      11:[2020,2025],
      23:[2020,2025],
      33:[2020,2025],
      // 25:[2020,2025],
    },
    inputCollection: 'clasificacion-ciclo2-ft', // clasificacion-ciclo2-ft
};


var paths = require('users/kahuertas/mapbiomas-colombia:mapbiomas-colombia/collection-3/modules/CollectionDirectories.js').paths;
var integrate_col2 = 'projects/mapbiomas-public/assets/colombia/collection2/mapbiomas_colombia_collection2_integration_v1'
integrate_col2  = ee.Image(integrate_col2).clip(regioes)

var years_duplicate = [2024,2025]     

years_duplicate.forEach(function(year) {
  var newBandName = 'classification_' + year;
  var duplicateBand = integrate_col2.select(['classification_2023']).rename(newBandName);
  integrate_col2 = integrate_col2.addBands(duplicateBand);
});  

var fileName = 'COLOMBIA-PASTOS-CICLO-2-'+ regionId  ;
if(param.inputCollection=='clasificacion-ciclo2-ft'){
  fileName = 'PASTOS-'+ param.pais+'-'+regionId ;
}
var path = 'projects/mapbiomas-colombia/assets/LULC/COLECCION3/TRANSVERSALES/PASTOS';

var classification = ee.Image(path + '/' + param.inputCollection + '/' + fileName + '-' + param.version_input);
print('imagen input',classification)


//clasificacion-ciclo2-ft/PASTOS-COLOMBIA-30112-24


// var inputDir = 'projects/mapbiomas-colombia/assets/LULC/COLECCION3/TRANSVERSALES/PASTOS/' + inputCollection;
// var classification = ee.Image(inputDir+'/'+fullRegion);

print('clasificacion', classification)







//// SE CARGAN LOS MOSAICOS 
var mosaicCollections = paths.mosaics_col.map(function(path){
  return ee.ImageCollection(path)
})
var mosaicCollections = mosaicCollections[0]
                        .merge(mosaicCollections[1])
                        .merge(mosaicCollections[2])
                        .merge(mosaicCollections[3])
                        .filter(ee.Filter.eq('country','COLOMBIA'))
print(param.regionId)                        
var mosaics = getMosaic(param.regionId) 

// Obtiene la version de salida en base al ciclo
  // var version = getVersion(param.ciclo);
  var version_input = param.version_input;
  var version_output = param.version_output;
  var prefixo_out = 'PASTOS-'+param.pais+ '-' + param.regionId + '-' 


////*************************************************************
// Do not Change from these lines
////*************************************************************



var palette = require('users/raisgmb01/projects-mapbiomas:mapbiomas-colombia/collection-5/modules/Palettes.js').get('ColombiaCol1');
var vis = {
    'min': 0,
    'max': 75,
    'palette': palette//palettes.get('classification2')
};
               
var setVersion = function(item) { return item.set('version', 1) };
var regionRaster = regioes
                      .map(setVersion)
                      .reduceToImage(['version'], ee.Reducer.first());

  
var mosaicRegion = param.regionId.toString().slice(0, 3);
var mosaic = mosaics
            .select(['swir1_median', 'nir_median', 'red_median','swir2_median','blue_median']);
var image_FE = classification

print('image_FE',image_FE);

//-----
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
    2025];

// get band names list 
var bandNames = ee.List(
    years.map(
        function (year) {
            return 'classification_' + String(year);
        }
    )
);

// generate a histogram dictionary of [bandNames, image.bandNames()]
var bandsOccurrence = ee.Dictionary(
    bandNames.cat(image_FE.bandNames()).reduce(ee.Reducer.frequencyHistogram())
);

// print(bandsOccurrence);

// insert a masked band 
var bandsDictionary = bandsOccurrence.map(
    function (key, value) {
        return ee.Image(
            ee.Algorithms.If(
                ee.Number(value).eq(2),
                image_FE.select([key]).byte(),
                ee.Image().rename([key]).byte().updateMask(image_FE.select(0))
            )
        );
    }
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

image_FE = imageAllBands

var filtered = image_FE;
var temp1,temp2,prop,cont;
var atrib = [];
filtered = ee.Image([])
// obtenermos los atributos de todas las geometrias definidas en Geometry
param.remapGeometry.forEach(function(geo){
  temp1 = geo.getInfo().features[0].properties
  temp2 = temp1.periodo.split(',')
  temp1 = temp1.remap.split(',')
  atrib[atrib.length] = {
    from:parseInt(temp1[0]),
    to:parseInt(temp1[1]),
    FIni:temp2[0],
    FFin:temp2[1],
  }
})

print(atrib)
var geom_remaps = param.remapGeometry
// aplicamos el remap a todas las bandas de la clasificación 
years.forEach(function(y){
  temp1 = image_FE.select('classification_'+y)
  cont=0;
  
  geom_remaps.forEach(function(geo){
    prop = atrib[cont]
    if ((prop.FIni<=y) && (y<=prop.FFin)){
      
    geo = geo.map(function(fea){
      return fea.set('value',1)})
      
    var geo_raster = geo
    .reduceToImage(['value'], ee.Reducer.first())
    .clipToBoundsAndScale({
      geometry: geo.geometry(),
      scale: 30
    });
    
    geo_raster = geo_raster.where(temp1.eq(prop.from),prop.from)
                            .eq(prop.from).selfMask().multiply(prop.from)

      temp2 = geo_raster//temp1.clip(geo).selfMask();
      temp1 = temp1.where(temp2.eq(prop.from),prop.to)
    }
    cont = cont+1;
  })
  //print(y)
  filtered = filtered.addBands(temp1)
})


print('filtered',filtered)

/// nuevo para remapear con respecto a 
/// clases del general a 27
print('clases remap',param.clasesGnral)
var keys = Object.keys(param.clasesGnral);

function generateYearRange(start, end) {
  var years = [];
  for (var year = start; year <= end; year++) {
    years.push('classification_'+year);
  }
  return years;
}

keys.forEach(function(k){
  var years_remap = generateYearRange(param.clasesGnral[k][0],param.clasesGnral[k][1])
  var integration_remap = integrate_col2.select(years_remap)
  
  var filtered2_remap = filtered.select(years_remap)
  
  var filtered_remaped = filtered2_remap.where(integration_remap.eq(ee.Number.parse(k)).and(filtered2_remap.eq(15)), 27);
  filtered = filtered.addBands(filtered_remaped, years_remap, true);
})



filtered =filtered.select(bandNames)
                    .updateMask(regionRaster);

//----


for (var yearI=0;yearI<param.year.length;yearI++) {

var vis = {
    'bands': 'classification_'+param.year[yearI],
    'min': 0,
    'max': 75,
    'palette': palette//.get('classification2')
};


Map.addLayer(mosaic.filterMetadata('year', 'equals', param.year[yearI])
                   .mosaic()
                   .updateMask(regionRaster), {
      'bands': ['swir1_median', 'nir_median', 'red_median'],
      'gain': [0.08, 0.06, 0.08],
      'gamma': 0.65
  }, 'mosaic Green - '+param.year[yearI], false);

Map.addLayer(mosaic.filterMetadata('year', 'equals', param.year[yearI])
                   .mosaic()
                   .updateMask(regionRaster), {
      'bands': [ 'swir2_median', 'swir1_median', 'red_median'],
      'gain': [0.1, 0.06, 0.1],
      //'gamma': 0.65
  }, 'Mosaic Beta - '+param.year[yearI], false);


Map.addLayer(mosaic.filterMetadata('year', 'equals', param.year[yearI])
                   .mosaic()
                   .updateMask(regionRaster), {
      'bands': [ 'nir_median', 'swir1_median', 'red_median'],
      'gain': [0.05, 0.04, 0.08],
      'gamma': 0.45
  }, 'Mosaic Gamma ɣ - '+param.year[yearI], false);
  
  
Map.addLayer(mosaic.filterMetadata('year', 'equals', param.year[yearI])
                   .mosaic()
                   .updateMask(regionRaster), {
      'bands': [ 'swir2_median', 'nir_median', 'blue_median'],
      'gain': [0.05, 0.04, 0.08],
      //'gamma': 0.45
  }, 'Mosaic Phi φ - '+param.year[yearI], false);


Map.addLayer(mosaic.filterMetadata('year', 'equals', param.year[yearI])
                   .mosaic()
                   .updateMask(regionRaster), {
      'bands': [ 'nir_median','swir1_median', 'red_median'],
      'gain': [0.06, 0.08, 0.2],
      //'gamma': 0.65
  }, 'Mosaic Red - '+param.year[yearI], false);  
  
// var class_col2_check = integrate_col2.select()
var changeYear = param.year[yearI]==2024 ? 2023 :  param.year[yearI]
var vis_col2 = vis
vis_col2.bands = 'classification_'+changeYear

var vis_pasto = {
  'bands': 'classification_'+param.year[yearI],
  'palette':['5d2e5e']
}
Map.addLayer(integrate_col2, vis_col2, 'col2 map ' +param.year[yearI],false)
Map.addLayer(image_FE.eq(15).selfMask(), vis_pasto, 'original'+param.year[yearI],false);

Map.addLayer(filtered.eq(15).selfMask(), vis_pasto, 'filtered'+param.year[yearI],false);
}

filtered = filtered
          .set('code_region', param.regionId)
          .set('pais', param.pais)
          .set('version', version_output.toString())
          .set('descripcion', 'filtro temporal')
          .set('paso', 'P07');
          
print(filtered)

var dirout = 'projects/mapbiomas-colombia/assets/LULC/COLECCION3/TRANSVERSALES/PASTOS/clasificacion-ciclo2-ft'
          
// EXPORTS 
  Export.image.toAsset({
      'image': filtered,
      'description': prefixo_out+version_output,
      'assetId': dirout+'/' +prefixo_out+version_output,
      'pyramidingPolicy': {
          '.default': 'mode'
      },
      'region': regioes.geometry().bounds(),
      'scale': 30,
      'maxPixels': 1e13
  });
  

function getMosaic(regionId){
  
  var region_mosaics = ee.FeatureCollection(paths.regiones_mosaicos)
  
  var mosaics_filtered = mosaicCollections
                              .filterBounds(regioes)
                              .map(function(img){
                                return img.clip(region_mosaics.filter(ee.Filter.eq('id_region',img.get('region_code'))))
                                        .clip(regioes)
                              })
                              //.filter(ee.Filter.eq('region_code', Number(mosaicRegion)))
                              
  return mosaics_filtered
}