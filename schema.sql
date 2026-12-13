CREATE EXTENSION IF NOT EXISTS postgis;
CREATE SCHEMA IF NOT EXISTS flightscope;
CREATE TABLE IF NOT EXISTS flightscope.airport (
 code text PRIMARY KEY, city text NOT NULL, location geometry(Point,4326) NOT NULL,
 tz text, country text);
CREATE INDEX IF NOT EXISTS fs_geo ON flightscope.airport USING gist(location);
CREATE TABLE IF NOT EXISTS flightscope.route (
 origin text REFERENCES flightscope.airport, destination text REFERENCES flightscope.airport,
 carriers jsonb NOT NULL, PRIMARY KEY(origin,destination));
CREATE INDEX IF NOT EXISTS fs_dest ON flightscope.route(destination);
CREATE TABLE IF NOT EXISTS flightscope.schedule (
 origin text,dest text,carrier text,month int,day int,departure int,arrival int,
 delay int, cancelled boolean,air_time int);
CREATE INDEX IF NOT EXISTS fs_hour ON flightscope.schedule(origin,departure);
CREATE INDEX IF NOT EXISTS fs_corridor ON flightscope.schedule(origin,dest,carrier);
CREATE OR REPLACE VIEW flightscope.performance AS
 SELECT origin,dest,carrier,count(*) volume,round(100*avg((delay<15)::int),1) otp,
 round(100*avg(cancelled::int),1) cancelled_pct,avg(air_time) mean_air_time
 FROM flightscope.schedule GROUP BY origin,dest,carrier;
