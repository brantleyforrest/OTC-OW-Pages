// Shared reference constants, units and model coefficients. Values preserved from the original catalog.
export const shared = {
  "TIME": {
    "DAY_S": 86400,
    "HOUR_S": 3600,
    "TROPICAL_YEAR_DAYS": 365.2422,
    "JULIAN_YEAR_DAYS": 365.25,
    "JD_UNIX_EPOCH": 2440587.5,
    "JD_J2000": 2451545,
    "DAYS_PER_CENTURY": 36525
  },
  "GRAVITY_FIELD": {
    "J3": -2.5327e-06,
    "J4": -1.6196e-06,
    "C22": 1.57446e-06,
    "S22": -9.038038e-07
  },
  "THIRD_BODY": {
    "muSun": 132712440018,
    "muMoon": 4902.800066,
    "AU": 149597870.7
  },
  "RADIATION": {
    "solarConstant": 1361,
    "c": 299792458
  },
  "ATMOSPHERE": {
    "DENSITY": [
      [
        0,
        1.225,
        7.249
      ],
      [
        25,
        0.03899,
        6.349
      ],
      [
        30,
        0.01774,
        6.682
      ],
      [
        40,
        0.003972,
        7.554
      ],
      [
        50,
        0.001057,
        8.382
      ],
      [
        60,
        0.0003206,
        7.714
      ],
      [
        70,
        8.77e-05,
        6.549
      ],
      [
        80,
        1.905e-05,
        5.799
      ],
      [
        90,
        3.396e-06,
        5.382
      ],
      [
        100,
        5.297e-07,
        5.877
      ],
      [
        110,
        9.661e-08,
        7.263
      ],
      [
        120,
        2.438e-08,
        9.473
      ],
      [
        130,
        8.484e-09,
        12.636
      ],
      [
        140,
        3.845e-09,
        16.149
      ],
      [
        150,
        2.07e-09,
        22.523
      ],
      [
        180,
        5.464e-10,
        29.74
      ],
      [
        200,
        2.789e-10,
        37.105
      ],
      [
        250,
        7.248e-11,
        45.546
      ],
      [
        300,
        2.418e-11,
        53.628
      ],
      [
        350,
        9.518e-12,
        53.298
      ],
      [
        400,
        3.725e-12,
        58.515
      ],
      [
        450,
        1.585e-12,
        60.828
      ],
      [
        500,
        6.967e-13,
        63.822
      ],
      [
        600,
        1.454e-13,
        71.835
      ],
      [
        700,
        3.614e-14,
        88.667
      ],
      [
        800,
        1.17e-14,
        124.64
      ],
      [
        900,
        5.245e-15,
        181.05
      ],
      [
        1000,
        3.019e-15,
        268
      ]
    ],
    "SOLAR": {
      "min": 0.4,
      "mean": 1,
      "max": 2.5
    },
    "AREA": {
      "feathered": 0.004,
      "nominal": 0.01,
      "windmill": 0.03
    }
  },
  "SUN_SERIES": {
    "L": [
      280.46,
      0.9856474
    ],
    "g": [
      357.528,
      0.9856003
    ],
    "lon": [
      1.915,
      0.02
    ],
    "eps": [
      23.439,
      -4e-07
    ],
    "R": [
      1.00014,
      -0.01671,
      -0.00014
    ]
  },
  "MOON_SERIES": {
    "lonBase": [
      218.32,
      481267.881
    ],
    "lonSin": [
      [
        6.29,
        135,
        477198.87
      ],
      [
        -1.27,
        259.3,
        -413335.36
      ],
      [
        0.66,
        235.7,
        890534.22
      ],
      [
        0.21,
        269.9,
        954397.74
      ],
      [
        -0.19,
        357.5,
        35999.05
      ],
      [
        -0.11,
        186.5,
        966404.03
      ]
    ],
    "latSin": [
      [
        5.13,
        93.3,
        483202.02
      ],
      [
        0.28,
        228.2,
        960400.89
      ],
      [
        -0.28,
        318.3,
        6003.15
      ],
      [
        -0.17,
        217.6,
        -407332.21
      ]
    ],
    "parallaxBase": 0.9508,
    "parallaxCos": [
      [
        0.0518,
        135,
        477198.87
      ],
      [
        0.0095,
        259.3,
        -413335.36
      ],
      [
        0.0078,
        235.7,
        890534.22
      ],
      [
        0.0028,
        269.9,
        954397.74
      ]
    ],
    "cosEps": 0.9175,
    "sinEps": 0.3978,
    "parallaxRadius": 6378.14
  },
  "GMST": [
    280.46061837,
    360.98564736629,
    0.000387933,
    -2.5833118057349522e-08
  ],
  "LESSON": {
    "rGeo": 42164,
    "nGeo": 7.29212e-05,
    "muMoon": 4902.8,
    "dMoon": 384400,
    "muSun": 132712440018,
    "dSun": 149597870,
    "pSun": 4.54e-06,
    "cd": 2.2,
    "cr": 1.3,
    "geoTiltPeriodYears": 53,
    "ssoRateDegPerDay": 0.9856,
    "criticalInc": [
      63.4349,
      116.5651
    ],
    "stableLon": [
      75,
      -105
    ],
    "unstableLon": [
      -15,
      165
    ],
    "moonPeakAccelGeo": 8.68e-06,
    "eastWestDvPerYear": 1.715,
    "earthDegPerHour": 15,
    "rendezvousExample": {
      "mu": 398600.44,
      "re": 6378
    },
    "obliquityDeg": 23.44,
    "geoTiltMaxDeg": 15,
    "northSouthDv": {
      "moon": 36.9,
      "sun": 14.5,
      "total": 51.4
    },
    "areaSrp": {
      "dense": 0.01,
      "arrays": 0.04,
      "foil": 5
    }
  },
  "LIMITS": {
    "minSafeAltitude": 100,
    "reentryAltitude": 100,
    "decayCapYears": 200,
    "cowellMaxSteps": 1000000
  },
  "ORBIT_PRESETS": {
    "geo": {
      "key": "geo",
      "label": "GEO",
      "a": 42164,
      "i": 0,
      "raan": 0,
      "ecef": true
    },
    "gps": {
      "key": "gps",
      "label": "MEO",
      "a": 26562,
      "i": 55,
      "raan": 30,
      "ecef": false
    },
    "leo": {
      "key": "leo",
      "label": "LEO",
      "a": 7000,
      "i": 51.6,
      "raan": 30,
      "ecef": false
    }
  }
};

// Solar pressure [N/m²] at one AU: irradiance divided by speed of light.
shared.RADIATION.P_SUN = shared.RADIATION.solarConstant / shared.RADIATION.c;
