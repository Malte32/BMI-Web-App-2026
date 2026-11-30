import http from 'node:http';
import pg from 'pg';
const pool = new pg.Pool({ host: 'db', user: process.env.BMI_DB_USER, password: process.env.BMI_DB_PASSWORD, database: process.env.BMI_DB_NAME });
await pool.query(`CREATE TABLE IF NOT EXISTS app_settings (id integer PRIMARY KEY CHECK (id = 1), data jsonb NOT NULL);
CREATE TABLE IF NOT EXISTS bmi_entries (id serial PRIMARY KEY, name varchar(100), weight_kg numeric(6,2) NOT NULL, height_cm numeric(6,2) NOT NULL, bmi numeric(5,2) NOT NULL, category varchar(50) NOT NULL, created_at timestamptz NOT NULL DEFAULT now());`);
const fields = ['username', 'email', 'wishBmi', 'height', 'age', 'gender', 'theme'];
async function settings(client = pool) {
  return (await client.query('SELECT data FROM app_settings WHERE id = 1')).rows[0]?.data || {};
}
async function body(req) {
  let text = '';
  for await (const chunk of req) {
    text += chunk;
    if (Buffer.byteLength(text) > 16384) throw new Error('Anfrage zu groß.');
  }
  const data = JSON.parse(text);
  if (!data || typeof data !== 'object' || Array.isArray(data)) throw new Error('Ungültige Daten.');
  return data;
}
function validateSettings(data) {
  const result = Object.fromEntries(fields.map(key => [key, String(data[key] ?? '').trim()]));
  if (Object.values(result).some(value => value.length > 254)) throw new Error('Eingabe zu lang.');
  for (const [key, min, max] of [['height',50,260],['age',1,120],['wishBmi',10,60]]) {
    if (result[key] !== '' && (!Number.isFinite(Number(result[key])) || Number(result[key]) < min || Number(result[key]) > max)) throw new Error(`Ungültiger Wert: ${key}`);
  }
  if (result.username && result.username.length < 3) throw new Error('Benutzername zu kurz.');
  if (result.email && !/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(result.email)) throw new Error('Ungültige E-Mail-Adresse.');
  if (!['','female','male','diverse'].includes(result.gender) || !['light','dark'].includes(result.theme)) throw new Error('Ungültige Einstellung.');
  return result;
}
http.createServer(async (req, res) => {
  const send = (status, data) => { res.writeHead(status, {'Content-Type':'application/json; charset=utf-8', 'Cache-Control':'no-store'}); res.end(JSON.stringify(data)); };
  try {
    const path = new URL(req.url, 'http://localhost').pathname;
    if (path === '/api/health' && req.method === 'GET') { await pool.query('SELECT 1'); return send(200, {ok:true}); }
    if (path === '/api/settings' && req.method === 'GET') return send(200, await settings());
    if (path === '/api/settings' && req.method === 'PUT') {
      let data;
      try { data = validateSettings(await body(req)); } catch (error) { return send(400, {error:error.message}); }
      await pool.query('INSERT INTO app_settings(id,data) VALUES(1,$1) ON CONFLICT(id) DO UPDATE SET data=EXCLUDED.data',[data]);
      return send(200, data);
    }
    if (path === '/api/bmi' && req.method === 'GET') return send(200, (await pool.query(`SELECT id, name, height_cm::float8 AS "heightCm", weight_kg::float8 AS "weightKg", bmi::float8 AS bmi, category, created_at AS "createdAt" FROM bmi_entries ORDER BY created_at, id`)).rows);
    if (path === '/api/weights' && req.method === 'POST') {
      let weight;
      try { weight = (await body(req)).weight; if (typeof weight !== 'number' || !Number.isFinite(weight) || weight <= 0) throw new Error('Ungültiges Gewicht.'); } catch(error) {return send(400, {error:error.message});}
      const profile = await settings();
      const height = Number(profile.height);
      if (!Number.isFinite(height) || height < 50 || height > 260) return send(400, {error:'Bitte zuerst die Größe in den Einstellungen speichern.'});
      if (weight > 9999) return send(400, {error:'Gewicht zu groß.'});
      const bmi = weight / ((height / 100) ** 2);
      if (bmi >= 1000) return send(400, {error:'BMI außerhalb des speicherbaren Bereichs.'});
      const entry = {...profile, name:profile.username || '', heightCm:height || null, weightKg:weight, bmi,
        category:bmi === null ? '–' : bmi < 18.5 ? 'Untergewicht' : bmi < 25 ? 'Normalgewicht' : bmi < 30 ? 'Übergewicht' : 'Adipositas', createdAt:new Date().toISOString()};
      const saved = await pool.query('INSERT INTO bmi_entries(name,weight_kg,height_cm,bmi,category) VALUES($1,$2,$3,$4,$5) RETURNING id', [entry.name.slice(0,100),weight,height,bmi,entry.category]);
      entry.id = saved.rows[0].id;
      return send(201, entry);
    }
    if (path === '/api/password') return send(501, {error:'Keine Benutzeranmeldung eingerichtet.'});
    send(404, {error:'Endpunkt nicht gefunden.'});
  } catch (error) { console.error(error); send(500, {error:'Datenbank-Anfrage fehlgeschlagen.'}); }
}).listen(3000, '0.0.0.0');
