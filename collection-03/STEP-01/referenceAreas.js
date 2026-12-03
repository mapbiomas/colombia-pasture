/**
 * ==============================================================================
 * MAPBIOMAS COLOMBIA - COLLECTION 3 - CROSS-CUTTING: PASTURE
 * STEP 01: REFERENCE AREAS
 * ==============================================================================
 * @version       1.0
 * @update        December 2026
 * @attribution   MapBiomas Colombia (Fundacion Gaia Amazonas)
 * @description   Calculates the stable pasture pixels (Class 15) of the integration
 *                image and exports them as the reference mask used to draw training
 *                samples. Supports exclusion polygons.
 * @inputs        - Region vector (RegClass_pastos_2025_ciclo2)
 *                - Collection 6 integration image
 *                - Pasture integration image (Integracionpastos-)
 *                - Exclusion polygons (Code Editor imports)
 * @outputs       - Earth Engine Asset: stable pixels image
 *                  saved to PASTOS/STEP_02/muestras-estables-ciclo2/
 * ==============================================================================
 */

/** 
 * PARAMETROS DE USUARIO:
 * Ajuste los parámetros a continuacón para generar la imagen de pixeles estables correspondiente
 * ----------------------------------------------------------------------------------------------
 */
 
 var param = {
  pais:'COLOMBIA',
  regionId: 30112,
  cantPixeleEstables:41,
  yearsPreview: [1985,2021,2022],
  versioinput: 1, 
  versionoutput: 1, // versión de salida de pixeles estables 
  exclusion : {
    years: [],
    classes: [],
    polygons: [Exc15],
    shape: '',
  },
  driveFolder: 'DRIVE-EXPORT-C7',
};


var regions =  'projects/mapbiomas-colombia/assets/DATOS_AUXILIARES/VECTORES/PASTOS/RegClass_pastos_2025_ciclo2'
var collection6 ='projects/mapbiomas-public/assets/amazon/lulc/collection6/mapbiomas_collection60_integration_v1'
var integracion_pastos = 'projects/mapbiomas-colombia/assets/LULC/COLECCION3/TRANSVERSALES/PASTOS/Integracionpastos-'+param.versioinput
var palette = require('users/mapbiomas/modules:Palettes.js').get('classification9');
palette[27]='#bbbbb7'


regions = ee.FeatureCollection(regions)
              .filter(ee.Filter.eq('id_regionc',param.regionId))

integracion_pastos = ee.Image(integracion_pastos).eq(15)
                        .clip(regions)

var acumulado = integracion_pastos.reduce(ee.Reducer.sum())
var pixeles_estables = acumulado.eq(param.cantPixeleEstables).selfMask()

var polygons = param.exclusion.polygons;
var stablePixels = remapWithPolygons(pixeles_estables, polygons);
stablePixels = stablePixels
                    .multiply(15)
                    .unmask()
                    .clip(regions)
                    
stablePixels = stablePixels.where(stablePixels.eq(0),27)              
                    
Map.addLayer(acumulado,{min:0,max:41,palette:['#ffffff','#edde8e','#dcbe20','#b39700']},'acumulado pastos')
// Map.addLayer(pixeles_estables,{palette:['#ff9300']},'pixeles estables')
Map.addLayer(stablePixels,{min:0,max:69,palette:palette},'stablePixels')


Map.addLayer(regions.style({fillColor:'00000000',color:'red'}),{},'region '+param.regionId)

print('integracion_pastos', integracion_pastos)


var countryRegion = param.pais +'-PASTOS-CICLO-2-'+param.regionId
var imageName = 'ME-'+ countryRegion + '-' + param.versionoutput;
var assetId = 'projects/mapbiomas-colombia/assets/LULC/COLECCION3/TRANSVERSALES/PASTOS/STEP_02/muestras-estables-ciclo2/' + imageName;
  
  
Export.image.toAsset({
  image: stablePixels.toInt8(),
  description: imageName,
  assetId: assetId,
  scale: 30,
  pyramidingPolicy: {
    '.default': 'mode'
  },
  maxPixels: 1e13,
  region: regions.geometry().bounds()
});



/**
 * Función para remapear, de manera interactiva, zonas delimitadas por polígonos
 * Estos polígonos se dibujan con las herramientas de dibujo de GEE
 * y se definen como ee.FeatureCollection()
 */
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
        
        return area.remap(from, to)
      });
        
      excluded = ee.ImageCollection( excluded ).mosaic();
      stablePixels = excluded.unmask( stablePixels ).rename('reference');
      //stablePixels = stablePixels.mask( stablePixels.neq(27) );
    });
  } else stablePixels = stablePixels;
  
  return stablePixels.selfMask();
}