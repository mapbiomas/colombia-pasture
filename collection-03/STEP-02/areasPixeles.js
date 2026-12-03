/**
 * ==============================================================================
 * MAPBIOMAS COLOMBIA - COLLECTION 3 - CROSS-CUTTING: PASTURE
 * STEP 02: CLASS AREAS FOR SAMPLING
 * ==============================================================================
 * @version       1.0
 * @update        December 2026
 * @attribution   MapBiomas Colombia (Fundacion Gaia Amazonas)
 * @description   Calculates the area per class (Classes 15 and 27) used to size the
 *                training sample draw of the next script.
 * @inputs        - Region vector (RegClass_pastos_2025_ciclo2)
 *                - Pasture integration image (Integracionpastos-)
 *                - Step 1 stable pixels (muestras-estables-ciclo2/)
 * @outputs       - Earth Engine Asset: FeatureCollection of class areas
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
  regionId: 30112,
  clases:[15,27],
  referenceYear: '',
  Estable:true, // true si utiliza la clase estable, false para utilizar un año de referencia
  versionInputME:1, // Versión de entrada de muestras estables 
  driveFolder: 'RAISG-EXPORT-C7',
  ciclo: 'ciclo-2'
};

/**
 * ----------------------------------------------------------------------------------------------
 * INICIALIZACIÓN DE LA APLICACIÓN
 * Self invoked expresion que ejecuta el paso 2 del ciclo 2 de la metodología
 * ----------------------------------------------------------------------------------------------
 */
 
var CampoPais = 'Pais';
(function init(param) {
  
  var assets = {
    
    basePath: 'projects/mapbiomas-colombia/assets/LULC/COLECCION3/TRANSVERSALES/PASTOS/STEP_02/',
    regions: 'projects/mapbiomas-colombia/assets/DATOS_AUXILIARES/VECTORES/PASTOS/RegClass_pastos_2025_ciclo2',
    referenceImage: 'projects/mapbiomas-colombia/assets/LULC/COLECCION3/TRANSVERSALES/PASTOS/Integracionpastos-'+param.versionInputME,
    stablePixels: 'projects/mapbiomas-colombia/assets/LULC/COLECCION3/TRANSVERSALES/PASTOS/STEP_02/muestras-estables-ciclo2/'
    
  };
  
  var version = getVersion(param.ciclo);
  
  var region = getRegion(assets.regions, param.regionId);
  var rasterMask = region.rasterMask;
  
  var country = param.pais;
      
  var baseName = country + '-PASTOS-CICLO-2-' + param.regionId + '-' + 
        param.versionInputME.toString();
  
  var classes = ee.List(param.clases).getInfo();
  
  var reference;
  if(param.Estable)
    reference = ee.Image(assets.stablePixels + 'ME-' + baseName);
  else{
    reference = ee.Image(assets.referenceImage)
      .select('classification_' + param.referenceYear.toString())
      .updateMask(rasterMask);
    reference = reference.remap(originalClasses,newClasses)
  }
  Map.addLayer(region.vector,{},'region.vector')
  var areas = getAreas(reference, classes, region.vector);
  
  print('Capa de áreas por clase', areas);

  // Mortrar capa de referencia en el mapa
  Map.addLayer(reference, {
    min: 0,
    max: 50,
    palette: palette
  });
  

  // Exportar estadísticas a Google Drive
  var tableName = 'ACR-' + country + '-PASTOS-CICLO-2-' + param.regionId + '-' + 
    version.outputVCalcArea.toString();

  exportFeatures(
    areas, 
    tableName, 
    assets.basePath +  tableName,
    param.driveFolder
  );

})(param);



 var palette = require('users/raisgmb01/projects-mapbiomas:mapbiomas-colombia/collection-5/modules/Palettes.js').get('ColombiaCol1');

/**
 * FUNCIONALIDADES
 * A continuación se definen las funcionalidades que se usan en la aplicación.
 * Estas features se inyectan en la función init() que las ejecuta y genera los
 * resultados.
 * ----------------------------------------------------------------------------------------------
 */
 
/**
 * Funcion para asignar una versión por ciclo
 * 
 */
function getVersion(cicle) { 
  var version = {
    'ciclo-1': {
      // Ciclo I
      inputVPixelesEstables: 1,
      outputVCalcArea: 1,
    },
    'ciclo-2': {
      // Ciclo II
      inputVPixelesEstables: 2,
      outputVCalcArea: 2
    }
  };
  
  return version[cicle];
}




/**
 * Función para calcular áreas (en Km2) por clase, con base en la imágen
 * de pixeles estables.
 */
function getAreas(image, classes, region){
  
  var reducer = {
      reducer: ee.Reducer.sum(),
      geometry: region.geometry(), 
      scale: 30,
      maxPixels: 1e13
  };
  
  var propFilter = ee.Filter.neq('item', 'OBJECTID');
  
  classes.forEach( function( classId, i ) {
      var imageArea = ee.Image.pixelArea()
        //.divide(1e6)
        .divide(1e4)
        .mask(image.eq(classId))
        .reduceRegion(reducer);
        
        // print(imageArea)
      
      var area = ee.Number(imageArea.get('area')).round();
// var area = ee.Number(rasterMask.get('area')).round();          
      region = region.map(function(item){
        var props = item.propertyNames();
        var selectProperties = props.filter(propFilter);
        
        return item
          .select(selectProperties)
          .set('ID' + classId.toString(), area);
      });
      
      return region;
  });
  
  return region;
  
}




/**
 * las región de clasificación o una grilla millonésima contenida en ella
 */
function getRegion(regionPath, regionId){
  
 var region = ee.FeatureCollection(regionPath)
          .filter(ee.Filter.eq("id_regionc", parseInt(regionId)));
  
  var setVersion = function(item) { return item.set('version', 1) };
  var regionMask = region
    .map(setVersion)
    .reduceToImage(['version'], ee.Reducer.first());
    
  return {
    vector: region,
    rasterMask: regionMask
  };

}


/**
 * Función para exportar las áreas calculadas como assets de GEE
 */
function exportFeatures(features, tableName, tableId, driveFolder) {
  
  Export.table.toAsset({
    collection: features, 
    description: tableName,
    assetId: tableId,
  });
  
  var featuresTable = ee.FeatureCollection([
    ee.Feature(null, features.first().toDictionary())
  ]);
  
  if(driveFolder !== '' && driveFolder) {
    // Export.table.toDrive({
    //   collection: featuresTable, 
    //   description: tableName + '-DRIVE',
    //   folder: driveFolder,
    //   fileFormat: 'CSV',
    // });
  }
}

var Titulo = ui.Label('Ciclo 2 Paso 1.2 Cálculo de áreas', 
	{
    stretch: 'horizontal',
    textAlign: 'center',
    fontWeight: 'bold',
    fontSize: '5 px'});
    
Map.add(Titulo);

