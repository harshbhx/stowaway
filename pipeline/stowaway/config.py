"""Every number the model uses, in one place.

These values are frozen by docs/PREREG.md. Changing any of them after the
pre-registration commit means the scorecard must say so.
"""
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
DATA = ROOT / "data"
RAW = DATA / "raw"
RESULTS = ROOT / "results"
QUERIES = ROOT / "queries"
WEB_PUBLIC = ROOT / "apps" / "web" / "public" / "graph"

# Source: FirstRecords v4.0, Seebens & Renard Truong, Zenodo record 18759840, CC BY 4.0.
ZENODO_RECORD = "18759840"
# file key -> (name on Zenodo, md5 published by Zenodo)
SOURCE_FILES = {
    "records": ("FirstRecords_dataset_public_v4.0.csv", "cbba8f2c2c518519674fd4f0540809d4"),
    "locations": ("FirstRecords_location_table_public_v4.0.csv", "cb69dd1ad613cbfe24db316b89f5884a"),
    "taxonomy": ("FirstRecords_taxonomy_table_public_v4.0.csv", "d3e21741364b33fabb3cef3b249543bd"),
}
NATURAL_EARTH = ("https://raw.githubusercontent.com/nvkelso/natural-earth-vector/master/geojson/"
                 "{name}.geojson")
DOI = "10.5281/zenodo.18759840"
LICENCE = "CC BY 4.0"
CITATION = ("Seebens, H. & Renard Truong, T. (2026). FirstRecords: A global dataset of first records "
            "of non-native species (v4.0). Zenodo. https://doi.org/10.5281/zenodo.18759840")

# Cleaning
DROP_STATUS = {"absent"}
DROP_CONFIDENCE = {"low confidence"}

# Taxon groups used for group-specific routes
GROUPS = {"Vascular plants": "plants", "Insects": "insects"}
OTHER_GROUP = "other"
GROUP_ORDER = ["plants", "insects", "other"]

# Capsules: the graph as known at the end of each year. Reveal and the test use the next WINDOW years.
CAPSULES = [1980, 1990, 2000, 2010]
TODAY = 2023          # last year with any record in the public file
WINDOW = 10
TUNE_YEARS = [1980]   # settings may be tuned here only
TEST_YEARS = [1990, 2000]
PARTIAL_YEARS = [2010]  # reported, not part of the pass rule: post-2010 records are thin
ROUTES_LEARNED_UNTIL = 2010  # "Today" uses routes learned from the last full decade

# Route model
SHRINK = 20.0          # pseudo-count pulling small routes towards the average
OLD_WEIGHT = 0.3       # weight of a source where the species has been for 20+ years
RECENT_YEARS = 20
ROUTES_PER_TARGET = 40  # keep the 40 strongest incoming routes per place, group and capsule
Q_CAP = 0.999
TIEBREAK = 1e-6        # + TIEBREAK x places-with-the-species: where no kept route reaches, fall back to spread

# "Possibly native here" flag (applied to every method alike)
NATIVE_MIN_REGIONS = 5
NATIVE_MIN_AGE = 50

# Evaluation
EVAL_PLACES = 30       # the 30 places with the most first records up to T (known at T, no peeking)
MIN_ARRIVALS = 5       # skip a place with fewer arrivals than this in the window
TOP_K = (20, 100)
PASS_VS_SIZE = 1.5
PASS_VS_NEIGHBOUR = 1.25

# GBIF counts occurrence records by ISO country code. Where FirstRecords lists a country's islands or
# territories as separate places under the same code, the counts are attached to the country itself only.
COUNTRY_PROPER = {
    "GB": "United Kingdom", "US": "United States of America", "AU": "Australia", "ES": "Spain", "GR": "Greece",
    "IT": "Italy", "NZ": "New Zealand", "PT": "Portugal", "EC": "Ecuador", "FR": "France", "MU": "Mauritius",
    "TZ": "Tanzania", "YE": "Yemen",
}
GBIF_MIN_RECORDS = 10   # fewer is treated as noise: misidentifications, captive animals, herbarium strays
