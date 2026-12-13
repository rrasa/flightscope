# FlightScope

Interactive historical route explorer, flight simulator, OpenSky radar snapshots and 2013 NYC analytics. Independent portfolio project by Muhammad Rasya Samrid Pratama.

## Run

Use Node 22+, npm ci, npm run build and npm test. The build bundles React, Three.js and local assets into web/. The test initializes an ephemeral PGlite instance with PostGIS, imports all routes, checks counts, and checks Jakarta–Tokyo distance.

For the local service install requirements.txt and run uvicorn api:app. The dashboard is at / and API docs at /docs. With no database it uses archived JSON. To enable database-backed route lookup, set DATABASE_URL to a dedicated PostgreSQL database with PostGIS, run python api.py once, then start uvicorn. Import replaces the flightscope.schedule data. The Vercel deployment uses the precomputed files and a cached OpenSky proxy, so it needs no Python server or database credentials.

## Data and assumptions

- OpenFlights routes, airlines and airports from https://openflights.org/data (ODbL). The derived network.json is offered under the same license. The historic route list is not a current airline timetable. Only directed nonstop airport pairs with coordinates are kept. Some airline labels describe codeshares.
- Radar uses https://opensky-network.org/api/states/all. It filters airborne callsigns to known airline prefixes and recent position reports. Coverage is partial. Map markers are thinned in dense areas. The observation time is authoritative. Refresh is cached for three minutes per instance. On failure a timestamped snapshot remains available. This is not a navigation service.
- Simulation uses great-circle arcs, an illustrative climb/cruise/descent profile and approximate time zones. Time is compressed. No aircraft is tracked by the simulated path.
- nycflights13 supplies 2013 New York departures. Arrivals are only those originating in the NYC sample. The load index compares hourly totals to the busiest hour at each airport. On time is below 15 minutes late, absent departure times proxy cancellations.
- Run python prepare.py then python radar.py on Linux to rebuild the snapshots. npm run build packages changes. The two XGBoost models predict probability of arrival delay of 15+ minutes and mean nonnegative delay. January–February estimate historical route rates. Days 1–23 of March–December train the model and later days in those months are held out. This is not a prospective evaluation. Weather observations come from the scheduled hour. For unseen routes the 20% history value is an illustrative assumption. Do not interpret extrapolations as operational forecasts.
- Earth texture from three-globe example imagery, Natural Earth boundaries via world-atlas. Airline logos via images.kiwi.com belong to the respective owners.
