WITH net AS (SELECT $1::jsonb AS data)
INSERT INTO flightscope.airport
SELECT key, value->>0, ST_SetSRID(ST_MakePoint((value->>2)::float,(value->>1)::float),4326),value->>4,value->>5
FROM net,jsonb_each(data->'ports')
ON CONFLICT (code) DO UPDATE SET location=excluded.location,city=excluded.city,tz=excluded.tz,country=excluded.country;
WITH net AS (SELECT $1::jsonb AS data)
INSERT INTO flightscope.route
SELECT value->>0,value->>1,(value - 0) - 0 FROM net,jsonb_array_elements(data->'routes')
ON CONFLICT(origin,destination) DO UPDATE SET carriers=excluded.carriers;
