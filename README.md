# FlightScope

[![Lihat Notebook Kaggle](https://img.shields.io/badge/Lihat%20Notebook%20Kaggle-152844?style=for-the-badge&logo=kaggle&logoColor=40C4FF)](https://www.kaggle.com/code/rasyasamrid/nyc-flight-delays-an-xgboost-sensitivity-check)

[**Explore the globe**](https://flightscope-five.vercel.app/) · [Training pipeline](prepare.py) · [Saved model and scores](web/model.json) · [GitHub Notebook](analysis-check.ipynb) · [CI](https://github.com/rrasa/flightscope/actions/workflows/check-results.yml)

**How much evidence is there that the model can distinguish delays of at least 15 minutes?**

The model achieved ROC AUC 0.696 on 67,270 test flights departing New York. The test set covers the final days of each month in 2013. This does not measure performance in a future year.

<details>
<summary>Verify the published numbers</summary>

From the repository root, run `python verify_results.py` (Python 3.10+). This audit checks published artifacts and stored scores. It does not refit models or independently validate the upstream data.

</details>

Start with **CGK → HND** in the route explorer. Follow the simulated flight from Jakarta to Tokyo, then switch to **Radar** and check the observation time. The globe combines historical routes with a separate feed of aircraft positions.

## How well can we estimate delays?

The delay models use 2013 departures from New York City. The exported results cover **208,543 training flights** and **67,270 held-out flights**.

| Question | XGBoost evaluation | Interpretation |
| --- | --- | --- |
| Will the flight arrive at least 15 minutes late? | ROC AUC **0.696** | The model ranked a randomly chosen delayed flight above a randomly chosen non-delayed one about 70% of the time. |
| How many minutes late will it arrive? | Mean absolute error **20.317 minutes** | Predictions missed by about 20 minutes on average. Early arrivals count as zero delay. |

The split holds out the last days of each month from March through December. Training includes later months than some test flights, and weather comes from the scheduled hour. These scores describe a retrospective experiment. A future deployment would need a chronological test with only information available at prediction time.

## Run locally

With Node.js 22 or newer, run the following commands from the repository root.

```sh
npm ci
npm run build
npm test
```

The build bundles React, Three.js and local assets into `web/`. The test loads the routes into a temporary PGlite database with PostGIS and checks route counts and the Jakarta–Tokyo distance.

```sh
python -m pip install -r requirements.txt
python -m uvicorn api:app
```

The dashboard is at `/` and the API documentation is at `/docs`. With no database it uses archived JSON. To enable database-backed route lookup, set DATABASE_URL to a dedicated PostgreSQL database with PostGIS, run python api.py once, then start uvicorn. Import replaces the flightscope.schedule data. The Vercel deployment uses the precomputed files and a cached OpenSky proxy, so it needs no Python server or database credentials.

## Data and assumptions

- OpenFlights routes, airlines and airports from https://openflights.org/data (ODbL). The derived network.json is offered under the same license. The historic route list is not a current airline timetable. Only directed nonstop airport pairs with coordinates are kept. Some airline labels describe codeshares.
- Radar uses https://opensky-network.org/api/states/all. It filters airborne callsigns to known airline prefixes and recent position reports. Coverage is partial. Map markers are thinned in dense areas. The observation time is authoritative. Refresh is cached for three minutes per instance. On failure a timestamped snapshot remains available. This is not a navigation service.
- Simulation uses great-circle arcs, an illustrative climb/cruise/descent profile and approximate time zones. Time is compressed. No aircraft is tracked by the simulated path.
- nycflights13 supplies 2013 New York departures. Arrivals are only those originating in the NYC sample. The load index compares hourly totals to the busiest hour at each airport. On time is below 15 minutes late, absent departure times proxy cancellations.
- Run python prepare.py then python radar.py on Linux to rebuild the snapshots. npm run build packages changes. The two XGBoost models predict probability of arrival delay of 15+ minutes and mean nonnegative delay. January–February estimate historical route rates. Days 1–23 of March–December train the model and later days in those months are held out. This is not a prospective evaluation. Weather observations come from the scheduled hour. For unseen routes the 20% history value is an illustrative assumption. Do not interpret extrapolations as operational forecasts.
- Earth texture from three-globe example imagery, Natural Earth boundaries via world-atlas. Airline logos via images.kiwi.com belong to the respective owners.
