BEGIN;
CREATE TEMP TABLE sample (LIKE decision INCLUDING INDEXES);
INSERT INTO sample(seq,dive,version,actor,key,command,snapshot,"at")
SELECT (i-1)*20+v, 'sample-'||i, v, 'pilot', 'key-'||v, '{}','{}','synthetic'
FROM generate_series(1,5000) i CROSS JOIN generate_series(1,20) v;
ANALYZE sample;
EXPLAIN (ANALYZE, BUFFERS) SELECT snapshot FROM sample WHERE dive='sample-2500' AND version=7;
ROLLBACK;

