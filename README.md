# 🇨🇴 MapBiomas Colombia – Pasture

Developed by ***MapBiomas Colombia***.

## 📖 About

This repository contains the scripts to classify and filter pasture areas (Classes 15 and 27) across the Colombian territory as part of the **MapBiomas Colombia Collections 3 and 4** cross-cutting themes.

We highly recommend reading the [Algorithm Theoretical Basis Document (ATBD)](https://colombia.mapbiomas.org/descargas/documentos-descriptivos-del-metodo-atbd/). The fundamental information about the classification methodology is there.

## 📂 Collections and Codes

### Collection 3

```
collection-03/
├── STEP-01/
│   ├── referenceAreas.js              # Stable pixels and reference areas
│   └── vis-mosaics.js                 # Mosaics visualization
├── STEP-02/
│   ├── areasPixeles.js                # Area calculation per class
│   └── getSamples.js                  # Training sample generation
├── STEP-03/
│   ├── rf-classification.js           # Random Forest classification
│   └── vis-results.js                 # Classification results visualization
└── STEP-04/
    ├── remapFilter.js                 # Remap filter
    ├── joinFilter.js                  # Join filter
    ├── gapFillFilter.js               # Gap fill filter
    ├── temporalFilter.js              # Temporal filter
    ├── frequencyFilter-class15.js     # Frequency filter (Class 15)
    ├── frequencyFilter-class27.js     # Frequency filter (Class 27)
    ├── spatialFilter.js               # Spatial filter
    └── vis-filterResults.js           # Filter results visualization
```

### Collection 4

```
collection-04/
├── STEP-01/
│   ├── referenceAreas.js              # Stable pixels and reference areas
│   └── vis-mosaics.js                 # Mosaics visualization
├── STEP-02/
│   ├── areasPixeles.js                # Area calculation per class
│   └── getSamples.js                  # Training sample generation
├── STEP-03/
│   ├── rf-classification.js           # Random Forest classification
│   └── vis-results.js                 # Classification results visualization
└── STEP-04/
    ├── remapFilter.js                 # Remap filter
    ├── joinFilter.js                  # Join filter
    ├── gapFillFilter.js               # Gap fill filter
    ├── temporalFilter.js              # Temporal filter
    ├── frequencyFilter-class15.js     # Frequency filter (Class 15)
    ├── frequencyFilter-class27.js     # Frequency filter (Class 27)
    ├── spatialFilter.js               # Spatial filter
    └── vis-filterResults.js           # Filter results visualization
```

## 📬 Contact

**MapBiomas Colombia** | [mapbiomas.org](https://mapbiomas.org) | [colombia.mapbiomas.org](https://colombia.mapbiomas.org)

---

*Last update: December 2026*
